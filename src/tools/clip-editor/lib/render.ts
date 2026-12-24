import type { Target, WrappedCanvas } from 'mediabunny';
import { film as splice } from '../../../lib/film/film';
import { open, type Opened } from '../../../lib/film/media';
import { SHAPE } from '../../../lib/film/types';
import { encodeSound } from '../../../lib/sound';
import { loadFont } from '../../../lib/studioFonts';
import { mixer, RATE } from './mix';
import { lay, onAt, pieceSounds, sheetOf, total, trackSounds, type Film, type Spot } from './model';
import { paint, type Picture } from './paint';
import type { Shelf } from './shelf';

export interface Tell { onProgress: (fraction: number) => void; signal: AbortSignal }
interface Job extends Tell { film: Film; shelf: Shelf; short: number; fps: number; target: Target; streamed?: boolean }

const WINDOW = 10;
export const rateOf = (w: number, h: number, fps: number): number => Math.round((w * h * fps) / 1920 / 1080 / 60 * 12_000_000 + 2_000_000);
export const smoothest = (f: Film, shelf: Shelf): number => Math.min(60, Math.max(24, ...f.pieces.map(p => (p.kind === 'video' ? shelf[p.src]?.fps ?? 30 : 24)), f.pieces.some(p => p.kind === 'image') ? 30 : 24));

function library(shelf: Shelf) {
  const all = new Map<string, Promise<Opened>>();
  return {
    open: (src: string) => { let o = all.get(src); if (!o) all.set(src, (o = opened(shelf[src].blob))); return o; },
    close: () => all.forEach(o => void o.then(x => x.input.dispose(), () => undefined)),
  };
}
/** Songs have no picture, and the shared reader asks for one. */
async function opened(blob: Blob): Promise<Opened> {
  const { ALL_FORMATS, BlobSource, Input } = await import('mediabunny');
  const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS }), video = await input.getPrimaryVideoTrack(), audio = await input.getPrimaryAudioTrack();
  return { input, video: video!, audio, zero: 0 };
}

/** The pictures of a piece, in order, so the decoder never goes back. */
async function reel(spot: Spot, from: Opened, first: number, fps: number): Promise<{ next: () => Promise<Picture | null>; stop: () => void }> {
  const { CanvasSink } = await import('mediabunny'), { piece, at, end } = spot, begin = await from.video.getFirstTimestamp();
  const it = new CanvasSink(from.video, { poolSize: 1 }).canvasesAtTimestamps((function* () { for (let i = first; i / fps < end; i++) yield Math.max(begin, from.zero + piece.start + (i / fps - at) * piece.speed); })());
  let last: WrappedCanvas | null = null;
  return {
    next: async () => { const { value, done } = await it.next(); if (!done && value) last = value; return last && { image: last.canvas, w: last.canvas.width, h: last.canvas.height }; },
    stop: () => void it.return(undefined),
  };
}

export async function render({ film, shelf, short, fps, target, streamed, onProgress, signal }: Job): Promise<void> {
  const { AudioBufferSource, CanvasSource, Mp4OutputFormat, Output, canEncodeAudio, canEncodeVideo } = await import('mediabunny');
  const size = sheetOf(film.ratio, short), { width, height } = size, spots = lay(film.pieces), end = total(film), frames = Math.max(1, Math.round(end * fps));
  await Promise.all(film.titles.map(x => loadFont(x.font, 800, x.text)));
  const canvas = new OffscreenCanvas(width, height), ctx = canvas.getContext('2d', { alpha: false })!, lib = library(shelf);
  const codec = (await canEncodeVideo('avc', size)) ? 'avc' : (await canEncodeVideo('vp9', size)) ? 'vp9' : 'av1';
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: streamed ? false : 'in-memory' }), target });
  const vOut = new CanvasSource(canvas, { codec, bitrate: rateOf(width, height, fps), keyFrameInterval: 2 });
  output.addVideoTrack(vOut, { frameRate: fps });
  const sounds = [...pieceSounds(spots), ...trackSounds(film)].filter(s => shelf[s.src]?.sound), mix = mixer(sounds, lib.open);
  const aOut = sounds.length ? new AudioBufferSource({ codec: (await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: RATE, bitrate: 192_000 })) ? 'aac' : 'opus', bitrate: 192_000 }) : null;
  if (aOut) output.addAudioTrack(aOut);
  const live = new Map<string, Awaited<ReturnType<typeof reel>>>(), now = new Map<string, Picture | null>();
  try {
    await output.start();
    for (let i = 0; i < frames; i++) {
      signal.throwIfAborted();
      const t = i / fps, on = onAt(spots, t);
      if (aOut && i % (WINDOW * fps) === 0) await aOut.add(await mix(t, Math.min(end, t + WINDOW)));
      for (const s of on) {
        if (s.piece.kind === 'image') continue;
        let r = live.get(s.piece.id);
        if (!r) live.set(s.piece.id, (r = await reel(s, await lib.open(s.piece.src), i, fps)));
        now.set(s.piece.id, await r.next());
      }
      for (const [id, r] of live) if (!on.some(s => s.piece.id === id)) { r.stop(); live.delete(id); now.delete(id); }
      paint(ctx, width, height, film, spots, t, p => { const { image, w, h } = shelf[p.src] ?? {}; return p.kind === 'image' ? (image ? { image, w, h } : null) : now.get(p.id) ?? null; });
      await vOut.add(t, 1 / fps);
      onProgress((i + 1) / frames);
    }
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => undefined);
    throw e;
  } finally {
    live.forEach(r => r.stop());
    lib.close();
  }
}

/** Stretches of one video without encoding it again. */
export async function copy(film: Film, shelf: Shelf, target: Target, streamed: boolean, { onProgress, signal }: Tell): Promise<void> {
  const from = await open(shelf[film.pieces[0].src].blob);
  try { await splice({ parts: film.pieces.map(p => ({ from, start: p.start, end: p.end, shape: SHAPE })), exact: false, target, streamed, onProgress, signal }); } finally { from.input.dispose(); }
}

export async function sound(film: Film, shelf: Shelf, { onProgress, signal }: Tell): Promise<Blob> {
  const lib = library(shelf), end = total(film), sounds = [...pieceSounds(lay(film.pieces)), ...trackSounds(film)].filter(s => shelf[s.src]?.sound), mix = mixer(sounds, lib.open);
  const all = new AudioBuffer({ length: Math.max(1, Math.round(end * RATE)), numberOfChannels: 2, sampleRate: RATE });
  try {
    for (let t = 0; t < end; t += WINDOW) { signal.throwIfAborted(); const b = await mix(t, Math.min(end, t + WINDOW)); for (let c = 0; c < 2; c++) all.copyToChannel(b.getChannelData(c), c, Math.round(t * RATE)); onProgress((t / end) * 0.8); }
    return await encodeSound(all, 'mp3', 192, { title: film.name || undefined });
  } finally { lib.close(); }
}

/** One picture of the finished film. */
export async function snapshot(canvas: HTMLCanvasElement): Promise<Blob> { return new Promise((ok, no) => canvas.toBlob(b => (b ? ok(b) : no(new Error('blob'))), 'image/png')); }
