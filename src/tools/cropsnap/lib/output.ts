import type { OutputFormat } from '../types';
import { angleOf, pixelsOf, type Frame, type Size } from './frame';
import { encode, encodeToTargetBytes, renderCrop, withDpi } from './render';

export type Shape = 'rect' | 'round' | 'circle' | 'heart' | 'hexagon' | 'star';
export interface Output { width: number; height: number; /** Add borders instead of cutting. */ pad: boolean; padBlur: boolean; padColor: string; margin: number; shape: Shape; format: OutputFormat; quality: number; maxKb: number; dpi: number; cols: number; rows: number }
export const DEFAULT_OUTPUT: Output = { width: 0, height: 0, pad: false, padBlur: true, padColor: '#ffffff', margin: 0, shape: 'rect', format: 'image/jpeg', quality: 92, maxKb: 0, dpi: 0, cols: 1, rows: 1 };
export const EXT: Record<OutputFormat, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

export function shapePath(shape: Shape, w: number, h: number): Path2D {
  const p = new Path2D(), poly = (pts: number[][]) => { pts.forEach(([x, y], i) => (i ? p.lineTo(x * w, y * h) : p.moveTo(x * w, y * h))); p.closePath(); };
  if (shape === 'rect') p.rect(0, 0, w, h);
  if (shape === 'round') p.roundRect(0, 0, w, h, Math.min(w, h) * 0.14);
  if (shape === 'circle') p.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  if (shape === 'hexagon') poly([[0.5, 0], [1, 0.25], [1, 0.75], [0.5, 1], [0, 0.75], [0, 0.25]]);
  if (shape === 'star') poly(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.21 : 0.52, a = (i * Math.PI) / 5 - Math.PI / 2; return [0.5 + r * Math.cos(a), 0.53 + r * Math.sin(a)]; }));
  if (shape === 'heart') { p.moveTo(w * 0.5, h * 0.97); p.bezierCurveTo(-w * 0.28, h * 0.45, w * 0.12, -h * 0.17, w * 0.5, h * 0.2); p.bezierCurveTo(w * 0.88, -h * 0.17, w * 1.28, h * 0.45, w * 0.5, h * 0.97); p.closePath(); }
  return p;
}
export const sizeOf = (f: Frame, s: Size, o: Output): Size => { const p = pixelsOf(f, s); return o.width && o.height ? { width: o.width, height: o.height } : p; };

/** The finished picture at any size, so the preview and the download are the same drawing. */
export function compose(source: CanvasImageSource & Partial<Size>, s: Size, f: Frame, o: Output, limit = Infinity): HTMLCanvasElement {
  const full = sizeOf(f, s, o), k = Math.min(1, limit / Math.max(full.width, full.height)), outWidth = Math.max(1, Math.round(full.width * k)), outHeight = Math.max(1, Math.round(full.height * k));
  const base = { source, sourceWidth: s.width, sourceHeight: s.height, rotation: angleOf(f), flipX: f.flipX, flipY: f.flipY, crop: f.rect }, matte = o.format === 'image/jpeg' ? o.padColor : undefined;
  let out: HTMLCanvasElement;
  if (o.pad) {
    out = document.createElement('canvas'); out.width = outWidth; out.height = outHeight;
    const g = out.getContext('2d')!; g.imageSmoothingQuality = 'high';
    if (o.padBlur) { // grown back from a thumbnail: a wide blur that every browser can do
      const tiny = renderCrop({ ...base, outWidth: Math.max(8, Math.round(outWidth / 60)), outHeight: Math.max(8, Math.round(outHeight / 60)), fit: 'cover' }), mid = document.createElement('canvas');
      mid.width = Math.max(16, Math.round(outWidth / 12)); mid.height = Math.max(16, Math.round(outHeight / 12)); const mg = mid.getContext('2d')!; mg.imageSmoothingQuality = 'high'; mg.drawImage(tiny, 0, 0, mid.width, mid.height);
      g.drawImage(mid, 0, 0, outWidth, outHeight); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, outWidth, outHeight);
    } else { g.fillStyle = o.padColor; g.fillRect(0, 0, outWidth, outHeight); }
    const p = pixelsOf(f, s), m = 1 - o.margin / 50, z = Math.min((outWidth * m) / p.width, (outHeight * m) / p.height), w = Math.max(1, Math.round(p.width * z)), h = Math.max(1, Math.round(p.height * z));
    g.drawImage(renderCrop({ ...base, outWidth: w, outHeight: h, fit: 'cover' }), Math.round((outWidth - w) / 2), Math.round((outHeight - h) / 2));
  } else out = renderCrop({ ...base, outWidth, outHeight, fit: 'cover', background: matte });
  if (o.shape !== 'rect') {
    const g = out.getContext('2d')!;
    g.globalCompositeOperation = 'destination-in'; g.fill(shapePath(o.shape, out.width, out.height));
    if (matte) { g.globalCompositeOperation = 'destination-over'; g.fillStyle = matte; g.fillRect(0, 0, out.width, out.height); }
    g.globalCompositeOperation = 'source-over';
  }
  return out;
}

export async function produce(source: CanvasImageSource & Partial<Size>, s: Size, f: Frame, o: Output, name: string): Promise<{ files: Array<{ name: string; blob: Blob }>; missed: boolean }> {
  const whole = compose(source, s, f, o), files: Array<{ name: string; blob: Blob }> = [];
  let missed = false;
  const write = async (c: HTMLCanvasElement, n: string) => {
    let blob: Blob;
    if (o.maxKb) { const r = await encodeToTargetBytes(c, o.format, o.maxKb * 1024); blob = r.blob; missed ||= r.missed; } else blob = await encode(c, o.format, o.quality / 100);
    files.push({ name: `${n}.${EXT[o.format]}`, blob: o.dpi ? await withDpi(blob, o.format, o.dpi) : blob });
  };
  if (o.cols * o.rows < 2) await write(whole, name);
  else for (let y = 0; y < o.rows; y++) for (let x = 0; x < o.cols; x++) {
    const x0 = Math.round((x * whole.width) / o.cols), y0 = Math.round((y * whole.height) / o.rows), c = document.createElement('canvas');
    c.width = Math.round(((x + 1) * whole.width) / o.cols) - x0; c.height = Math.round(((y + 1) * whole.height) / o.rows) - y0;
    c.getContext('2d')!.drawImage(whole, -x0, -y0); await write(c, `${name}-${y * o.cols + x + 1}`);
  }
  return { files, missed };
}
