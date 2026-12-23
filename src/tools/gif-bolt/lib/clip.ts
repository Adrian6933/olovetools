import type { Meme, Picture } from '../../meme-bolt/types';
import { loadArt, paintLayers } from '../../meme-bolt/lib/render';
import { encodeMp4 } from '../../../lib/encode';
import { decodeGif, isGif } from '../../../lib/gifDecode';
import { decodeFile } from '../../../lib/decodeImage';
import { probeMedia, videoFrames, type Cut } from '../../../lib/video';
import { encodeGif } from './encoder';

export interface Still { id: number; image: CanvasImageSource; width: number; height: number; /** How long it stays. 0 follows the common setting. */ ms: number }
export type Clip = { kind: 'video'; file: File; name: string; width: number; height: number; seconds: number } | { kind: 'photos' | 'gif'; name: string; width: number; height: number; stills: Still[] };
export interface Motion { speed: number; order: 'forward' | 'back' | 'both'; fps: number; /** Seconds each photo stays, and seconds it takes to melt into the next. */ hold: number; fade: number; forever: boolean }
export interface View { ratio: number | null; zoom: number; /** -1 to 1: which part shows. */ x: number; y: number; whole: boolean; paper: string; clear: boolean }
export interface Step { a: number; b?: number; mix?: number; ms: number }
export type Quality = 'best' | 'good' | 'light';
export const MOST_FRAMES = 400;
let n = 0;
export const still = (image: CanvasImageSource, width: number, height: number, ms = 0): Still => ({ id: ++n, image, width, height, ms });

const isVideo = (f: File) => f.type.startsWith('video/') || /\.(mp4|m4v|mov|webm|mkv|avi|ogv)$/i.test(f.name);
export async function openClip(files: File[]): Promise<Clip> {
  const first = files[0], name = (first.name || 'gif').replace(/\.[^.]+$/, '');
  if (isVideo(first)) { const i = await probeMedia(first); if (!i.video) throw new Error('no-video'); return { kind: 'video', file: first, name, width: i.width, height: i.height, seconds: i.duration }; }
  const stills = await openStills(files), one = files.length === 1 && stills.length > 1;
  return { kind: one ? 'gif' : 'photos', name, width: stills[0].width, height: stills[0].height, stills };
}
export async function openStills(files: File[]): Promise<Still[]> {
  const out: Still[] = [];
  for (const f of files) {
    const head = new Uint8Array(await f.slice(0, 6).arrayBuffer());
    if (isGif(head)) { const g = decodeGif(new Uint8Array(await f.arrayBuffer())); for (const x of g.frames) { const c = document.createElement('canvas'); c.width = g.width; c.height = g.height; c.getContext('2d')!.putImageData(x.image, 0, 0); out.push(still(c, g.width, g.height, g.frames.length > 1 ? x.delay : 0)); } }
    else { const { bitmap } = await decodeFile(f, 1600); out.push(still(bitmap, bitmap.width, bitmap.height)); }
  }
  if (!out.length) throw new Error('empty'); return out;
}
/** Small frames of a video to play with, at the rate the GIF will have. */
export async function sampleVideo(c: Extract<Clip, { kind: 'video' }>, cut: Cut, m: Motion, live: () => boolean): Promise<Still[] | null> {
  const width = Math.min(480, c.width), job = await videoFrames(c.file, { cut, width, fps: rate(cut, m), speed: m.speed }), out: Still[] = [];
  for (let i = 0; i < job.frames; i++) { await job.draw(i); if (!live()) return null; const s = await createImageBitmap(job.canvas); out.push(still(s, s.width, s.height)); }
  return out;
}
/** Long clips get fewer frames per second, so they never run out of memory. */
export const rate = (cut: Cut, m: Motion): number => Math.min(m.fps, Math.max(1, Math.floor(MOST_FRAMES / Math.max(0.1, (cut.end - cut.start) / m.speed))));

export function sequence(kind: Clip['kind'], stills: Still[], m: Motion, fps: number): Step[] {
  let out: Step[] = [];
  if (kind === 'video') out = stills.map((_, a) => ({ a, ms: 1000 / fps }));
  else {
    let owed = 0;
    stills.forEach((s, a) => {
      const ms = s.ms ? s.ms / m.speed : (m.hold * 1000) / m.speed; owed += ms; if (owed < 20) return; out.push({ a, ms: owed }); owed = 0;
      const soft = kind === 'photos' && m.fade > 0 && stills.length > 1 && (a < stills.length - 1 || (m.forever && m.order === 'forward')) ? Math.max(1, Math.round((m.fade * 1000) / 70)) : 0;
      for (let i = 1; i <= soft; i++) out.push({ a, b: (a + 1) % stills.length, mix: i / (soft + 1), ms: 70 });
    });
  }
  const turned = [...out].reverse(); return m.order === 'forward' ? out : m.order === 'back' ? turned : [...out, ...turned.slice(1, -1)];
}
export const even = (v: number): number => Math.max(2, Math.round(v / 2) * 2);
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export function paintStill(g: Ctx, p: { image: CanvasImageSource; width: number; height: number }, w: number, h: number, v: View): void {
  const k = (v.whole ? Math.min : Math.max)(w / p.width, h / p.height) * v.zoom, dw = p.width * k, dh = p.height * k; g.imageSmoothingQuality = 'high'; g.drawImage(p.image, ((w - dw) / 2) * (1 - v.x), ((h - dh) / 2) * (1 - v.y), dw, dh);
}
export function paintStep(g: Ctx, s: Step, stills: Still[], w: number, h: number, v: View): void {
  if (v.clear) g.clearRect(0, 0, w, h); else { g.fillStyle = v.paper; g.fillRect(0, 0, w, h); }
  if (stills[s.a]) paintStill(g, stills[s.a], w, h, v); if (s.b !== undefined && stills[s.b]) { g.save(); g.globalAlpha = s.mix ?? 0; if (!v.clear) { g.fillStyle = v.paper; g.fillRect(0, 0, w, h); } paintStill(g, stills[s.b], w, h, v); g.restore(); }
}
export interface Job { clip: Clip; cut: Cut; motion: Motion; view: View; words: Meme; width: number; height: number; quality: Quality; limit: number; onProgress: (f: number) => void; signal: AbortSignal }

interface Frames { rgba: Uint8Array[]; ms: number[] }
/** Every frame of the animation at its final size, captions included. */
async function render(j: Job, width: number, height: number, onProgress: (f: number) => void): Promise<Frames> {
  await loadArt(j.words); const over = new OffscreenCanvas(width, height); paintLayers(over.getContext('2d')!, j.words, new Map(), width / j.words.width);
  const c = j.clip, fps = rate(j.cut, j.motion);
  if (c.kind === 'video') {
    const job = await videoFrames(c.file, { cut: j.cut, width, height, fps, speed: j.motion.speed, paint: (g, frame) => { g.fillStyle = j.view.paper; g.fillRect(0, 0, width, height); paintStill(g, { image: frame, width: c.width, height: c.height }, width, height, j.view); g.drawImage(over, 0, 0); } }), all: Uint8Array[] = [], g = job.canvas.getContext('2d')!;
    for (let i = 0; i < job.frames; i++) { j.signal.throwIfAborted(); await job.draw(i); all.push(new Uint8Array(g.getImageData(0, 0, width, height).data.buffer)); onProgress((i + 1) / job.frames); }
    const steps = sequence('video', all as never, j.motion, fps); return { rgba: steps.map(s => all[s.a]), ms: steps.map(s => s.ms) };
  }
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height; const g = canvas.getContext('2d', { willReadFrequently: true })!, steps = sequence(c.kind, c.stills, j.motion, fps), rgba: Uint8Array[] = [];
  for (let i = 0; i < steps.length; i++) { j.signal.throwIfAborted(); paintStep(g, steps[i], c.stills, width, height, j.view); g.drawImage(over, 0, 0); rgba.push(new Uint8Array(g.getImageData(0, 0, width, height).data.buffer)); if (i % 12 === 11) { onProgress(i / steps.length); await new Promise(r => setTimeout(r)); } }
  return { rgba, ms: steps.map(s => s.ms) };
}
const LOOKS: Record<Quality, { colors: number; ditherStrength: number; tolerance: number }> = { best: { colors: 256, ditherStrength: 0.85, tolerance: 1 }, good: { colors: 160, ditherStrength: 0.6, tolerance: 5 }, light: { colors: 64, ditherStrength: 0.35, tolerance: 11 } };
export interface Made { blob: Blob; width: number; height: number; frames: number; seconds: number; /** Made smaller than asked, to fit the size limit. */ shrunk: boolean }

export async function makeGif(j: Job): Promise<Made> {
  let width = j.width, best: Made | null = null;
  for (let go = 0; go < 6; go++) {
    const height = even((width * j.height) / j.width), f = await render(j, width, height, p => j.onProgress(p * 0.5)); let owed = 0;
    const seen = new Set<Uint8Array>(), input = f.rgba.map((x, i) => { owed += f.ms[i] / 10; const cs = Math.max(2, Math.round(owed)); owed -= cs; const own = seen.has(x) ? x.slice() : x; seen.add(x); return { rgba: own, delayCs: cs }; });
    const seconds = input.reduce((s, x) => s + x.delayCs, 0) / 100, r = await encodeGif(input, { width, height, ...LOOKS[j.quality], dither: true, diff: !j.view.clear, keepAlpha: j.view.clear, loop: j.motion.forever ? 0 : -1 }, { signal: j.signal, onProgress: (p, phase) => j.onProgress(phase === 'encode' ? 0.5 + p * 0.5 : 0.5) });
    best = { blob: r.blob, width, height, frames: input.length, seconds, shrunk: go > 0 }; if (!j.limit || r.blob.size <= j.limit || width <= 90) break;
    width = even(Math.max(80, width * Math.min(0.94, Math.sqrt(j.limit / r.blob.size) * 0.96)));
  }
  return best!;
}
/** The same animation as a video, repeated until it lasts three seconds: some networks refuse anything shorter. */
export async function makeMp4(j: Job): Promise<Blob> {
  const f = await render(j, j.width, j.height, p => j.onProgress(p * 0.5)), canvas = document.createElement('canvas'); canvas.width = j.width; canvas.height = j.height; const g = canvas.getContext('2d')!, ends: number[] = []; let sum = 0; for (const x of f.ms) ends.push((sum += x));
  const fps = 30, loops = Math.max(1, Math.ceil(3000 / sum)), frames = Math.max(1, Math.round((sum * loops * fps) / 1000)); let shown = -1;
  return encodeMp4({ canvas, fps, frames, signal: j.signal, onProgress: p => j.onProgress(0.5 + p * 0.5), draw: i => { const at = ((i * 1000) / fps) % sum, k = Math.max(0, ends.findIndex(e => e > at)); if (k !== shown) { g.putImageData(new ImageData(new Uint8ClampedArray(f.rgba[k].buffer as ArrayBuffer), j.width, j.height), 0, 0); shown = k; } } });
}
/** Plays the sequence on a small canvas. */
export function player(steps: Step[], stills: Still[], w: number, h: number, v: View): { now: () => Picture; at: () => number } {
  const c = document.createElement('canvas'), k = Math.min(1, 900 / Math.max(w, h)); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); const g = c.getContext('2d')!, total = steps.reduce((s, x) => s + x.ms, 0) || 1; let drawn = -1;
  const index = () => { let ms = performance.now() % total, i = 0; while (i < steps.length - 1 && ms >= steps[i].ms) ms -= steps[i++].ms; return i; };
  return { at: () => steps[index()]?.a ?? 0, now: () => { const i = index(); if (i !== drawn && steps[i]) { paintStep(g, steps[i], stills, c.width, c.height, v); drawn = i; } return { image: c, width: c.width, height: c.height }; } };
}
