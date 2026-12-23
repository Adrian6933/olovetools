import type { Meme, Picture } from '../types';
import { encodeGif, encodeMp4 } from '../../../lib/encode';
import { decodeGif } from '../../../lib/gifDecode';
import { convertVideo, probeMedia, type Cut } from '../../../lib/video';
import { loadArt, paintBack, paintLayers, renderToCanvas, sheetOf, type Own } from './render';

/** A picture that moves. `now(ms)` gives what to show at that moment. */
export interface Moving { kind: 'gif' | 'video'; width: number; height: number; seconds: number; now: () => Picture; close: () => void; file: File; frames?: Array<{ image: HTMLCanvasElement; delay: number }>; video?: HTMLVideoElement; cut: Cut }

export async function openGif(file: File): Promise<Moving | null> {
  const g = decodeGif(new Uint8Array(await file.arrayBuffer())); if (g.frames.length < 2) return null;
  const frames = g.frames.map(f => { const c = document.createElement('canvas'); c.width = g.width; c.height = g.height; c.getContext('2d')!.putImageData(f.image, 0, 0); return { image: c, delay: f.delay }; });
  return { kind: 'gif', file, width: g.width, height: g.height, seconds: g.duration / 1000, frames, cut: { start: 0, end: g.duration / 1000 }, close: () => undefined, now: () => { let ms = performance.now() % g.duration, i = 0; while (i < frames.length - 1 && ms >= frames[i].delay) ms -= frames[i++].delay; return { image: frames[i].image, width: g.width, height: g.height }; } };
}
export async function openVideo(file: File): Promise<Moving> {
  const info = await probeMedia(file), video = document.createElement('video'), url = URL.createObjectURL(file); video.src = url; video.muted = video.loop = video.playsInline = true;
  await new Promise<void>((ok, no) => { video.onloadeddata = () => ok(); video.onerror = () => no(new Error('video')); });
  void video.play().catch(() => undefined); const m: Moving = { kind: 'video', file, width: info.width, height: info.height, seconds: info.duration, video, cut: { start: 0, end: info.duration }, close: () => { video.pause(); video.removeAttribute('src'); URL.revokeObjectURL(url); }, now: () => { if (video.currentTime < m.cut.start - 0.05 || video.currentTime > m.cut.end) video.currentTime = m.cut.start; return { image: video, width: info.width, height: info.height }; } };
  return m;
}
const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
export async function exportStill(m: Meme, picture: Picture, own: Own, mime: string, scale: number): Promise<Blob> {
  await loadArt(m); const c = document.createElement('canvas'); renderToCanvas(c, m, picture, scale, own); return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('encode'))), mime, 0.93));
}
export async function exportMoving(m: Meme, v: Moving, own: Own, format: 'gif' | 'mp4', onProgress: (f: number) => void, signal: AbortSignal): Promise<Blob> {
  await loadArt(m); const s = sheetOf(m), scale = Math.min(1, (format === 'gif' ? 640 : 1920) / Math.max(s.width, s.height)), width = even(s.width * scale), height = even(s.height * scale), over = new OffscreenCanvas(width, height); paintLayers(over.getContext('2d')!, m, own, scale);
  const draw = (g: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, p: Picture) => { paintBack(g, m, p, scale); g.drawImage(over, 0, 0); };
  if (v.kind === 'video' && format === 'mp4') return convertVideo(v.file, { format: 'mp4', cut: v.cut, sheet: { width, height, draw: (g, f) => draw(g, { image: f, width: f.width, height: f.height }) }, onProgress, signal });
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height; const g = canvas.getContext('2d', { willReadFrequently: true })!;
  if (v.frames) {
    const f = v.frames; if (format === 'gif') return encodeGif({ canvas, frames: f.length, fps: 10, delays: f.map(x => x.delay), draw: i => draw(g, { image: f[i].image, width: v.width, height: v.height }), onProgress, signal });
    const ends: number[] = []; let sum = 0; for (const x of f) ends.push((sum += x.delay)); const fps = 25, frames = Math.max(1, Math.round((sum / 1000) * fps));
    return encodeMp4({ canvas, fps, frames, draw: i => draw(g, { image: f[Math.max(0, ends.findIndex(e => e > (i * 1000) / fps))].image, width: v.width, height: v.height }), onProgress, signal });
  }
  const { Input, BlobSource, ALL_FORMATS, CanvasSink } = await import('mediabunny'), input = new Input({ source: new BlobSource(v.file), formats: ALL_FORMATS }), track = (await input.getPrimaryVideoTrack())!, sink = new CanvasSink(track, { width: Math.min(v.width, even(m.width * scale * 1.5)), poolSize: 1 });
  const fps = 12, frames = Math.max(1, Math.min(fps * 15, Math.round((v.cut.end - v.cut.start) * fps))), it = sink.canvasesAtTimestamps(Array.from({ length: frames }, (_, i) => v.cut.start + i / fps))[Symbol.asyncIterator]();
  let last: Picture = null; return encodeGif({ canvas, frames, fps, draw: async () => { const n = await it.next(); if (!n.done && n.value) last = { image: n.value.canvas, width: n.value.canvas.width, height: n.value.canvas.height }; draw(g, last); }, onProgress, signal });
}
