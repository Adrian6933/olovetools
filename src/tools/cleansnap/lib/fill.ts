import type { FillJob, FillReply, Method } from './fill.worker';

export interface Rect { x: number; y: number; w: number; h: number }
/** What changed, so it can be undone without keeping the whole picture. */
export interface Change extends Rect { before: ImageData; after: ImageData }
export interface Ask { method: Method; strength: number; variant: number; onProgress?: (done: number) => void; signal: AbortSignal }

/** The smallest rectangle around what was painted, in overlay pixels. */
export function painted(overlay: HTMLCanvasElement): Rect | null {
  const { width: w, height: h } = overlay, d = overlay.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
const sheet = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d', { willReadFrequently: true })! }; };
const MOST = 6e6;

/** Fills what is painted on `overlay`. Only the surroundings travel to the worker, never the whole photo. */
export async function fill(photo: HTMLCanvasElement, overlay: HTMLCanvasElement, a: Ask): Promise<Change | null> {
  const s = painted(overlay); if (!s) return null;
  const f = photo.width / overlay.width, W = photo.width, H = photo.height, room = a.method === 'erase' ? Math.max(120, Math.max(s.w, s.h) * f * 1.1) : 60;
  const x = Math.max(0, Math.floor(s.x * f - room)), y = Math.max(0, Math.floor(s.y * f - room)), w = Math.min(W, Math.ceil((s.x + s.w) * f + room)) - x, h = Math.min(H, Math.ceil((s.y + s.h) * f + room)) - y;
  const k = Math.min(1, Math.sqrt(MOST / (w * h))), rw = Math.max(8, Math.round(w * k)), rh = Math.max(8, Math.round(h * k));
  const photoCtx = photo.getContext('2d', { willReadFrequently: true })!, before = photoCtx.getImageData(x, y, w, h), small = sheet(rw, rh), m = sheet(rw, rh);
  small.g.drawImage(photo, x, y, w, h, 0, 0, rw, rh); m.g.drawImage(overlay, x / f, y / f, w / f, h / f, 0, 0, rw, rh);
  const alpha = m.g.getImageData(0, 0, rw, rh).data, mask = new Uint8Array(rw * rh); for (let i = 0; i < mask.length; i++) mask[i] = alpha[i * 4 + 3] > 40 ? 1 : 0;
  const pixels = small.g.getImageData(0, 0, rw, rh).data as Uint8ClampedArray<ArrayBuffer>;
  const out = await new Promise<Extract<FillReply, { pixels: unknown }>>((ok, no) => {
    const worker = new Worker(new URL('./fill.worker.ts', import.meta.url), { type: 'module' }), stop = () => { worker.terminate(); no(new DOMException('stopped', 'AbortError')); };
    a.signal.addEventListener('abort', stop, { once: true });
    worker.onmessage = (e: MessageEvent<FillReply>) => { if ('done' in e.data) { a.onProgress?.(e.data.done); return; } a.signal.removeEventListener('abort', stop); worker.terminate(); ok(e.data); };
    worker.onerror = () => { worker.terminate(); no(new Error('fill')); };
    worker.postMessage({ pixels, mask, width: rw, height: rh, method: a.method, grow: Math.max(1, Math.round(2 * k)), strength: a.strength, variant: a.variant } satisfies FillJob, [pixels.buffer, mask.buffer]);
  });
  // Only the filled pixels are written back; at a reduced size they are enlarged first.
  const piece = sheet(rw, rh), d = new ImageData(out.pixels, rw, rh); for (let i = 0; i < out.mask.length; i++) d.data[i * 4 + 3] = out.mask[i] ? 255 : 0; piece.g.putImageData(d, 0, 0);
  photoCtx.imageSmoothingQuality = 'high'; photoCtx.drawImage(piece.c, x, y, w, h);
  return { x, y, w, h, before, after: photoCtx.getImageData(x, y, w, h) };
}
