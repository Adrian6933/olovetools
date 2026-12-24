import { decodeFile } from '../../../lib/decodeImage';
import { encodeGif, encodeMp4 } from '../../../lib/encode';

export interface Pic { id: number; file: File }
let next = 1;
export const pics = (files: File[]): Pic[] => files.map(file => ({ id: next++, file }));
export type Order = 'name' | 'date' | 'given';
export const sorted = (p: Pic[], o: Order): Pic[] => o === 'given' ? p : [...p].sort((a, b) => o === 'date' ? a.file.lastModified - b.file.lastModified || a.file.name.localeCompare(b.file.name, undefined, { numeric: true }) : a.file.name.localeCompare(b.file.name, undefined, { numeric: true }));
/** A shrunk copy, quick to draw. Rare formats go through the slower reader. */
export async function bitmap(f: File, side: number): Promise<ImageBitmap> { const raw = await createImageBitmap(f).catch(async () => (await decodeFile(f)).bitmap); const k = Math.min(1, side / Math.max(raw.width, raw.height)); if (k === 1) return raw; const out = await createImageBitmap(raw, { resizeWidth: Math.max(1, Math.round(raw.width * k)), resizeHeight: Math.max(1, Math.round(raw.height * k)), resizeQuality: 'high' }); raw.close(); return out; }
/** The image fills the frame, and what is left over is black. */
export const put = (c: CanvasRenderingContext2D, b: ImageBitmap, fill: boolean) => { const { width: w, height: h } = c.canvas, k = fill ? Math.max(w / b.width, h / b.height) : Math.min(w / b.width, h / b.height); c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.imageSmoothingQuality = 'high'; c.drawImage(b, (w - b.width * k) / 2, (h - b.height * k) / 2, b.width * k, b.height * k); };
export async function makeFilm(list: Pic[], o: { perSecond: number; side: number; fill: boolean; gif: boolean; bounce: boolean; onProgress: (p: number) => void; signal: AbortSignal }): Promise<Blob> {
  const seq = o.bounce && list.length > 2 ? [...list, ...list.slice(1, -1).reverse()] : list, first = await bitmap(list[0].file, o.side), even = (n: number) => Math.max(2, Math.round(n / 2) * 2), canvas = Object.assign(document.createElement('canvas'), { width: even(first.width), height: even(first.height) }), c = canvas.getContext('2d', { willReadFrequently: o.gif })!; first.close();
  // Players are not happy below a few images per second: each photo is held for as many as needed.
  const hold = o.gif ? 1 : Math.max(1, Math.ceil(12 / o.perSecond)), fps = o.perSecond * hold, draw = async (i: number) => { if (i % hold) return; const b = await bitmap(seq[Math.floor(i / hold)].file, o.side); put(c, b, o.fill); b.close(); }, job = { canvas, frames: seq.length * hold, fps, draw, onProgress: o.onProgress, signal: o.signal };
  return o.gif ? encodeGif({ ...job, delays: Array(seq.length).fill(1000 / o.perSecond) }) : encodeMp4(job);
}
