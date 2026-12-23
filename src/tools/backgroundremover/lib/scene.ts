import { blurMask, composite, despill, expandMask, maskBounds } from './mask';

export interface Rect { x: number; y: number; width: number; height: number }
export type Backdrop = { kind: 'none' } | { kind: 'color'; value: string } | { kind: 'gradient'; value: [string, string] } | { kind: 'blur' } | { kind: 'image'; value: ImageBitmap };
export type Frame = 'original' | 'trim' | '1:1' | '4:5' | '9:16' | '16:9' | '35:45';
export interface Scene { back: Backdrop; frame: Frame; scale: number; dx: number; dy: number; shadow: number; outline: number; outlineColor: string; soft: number; edge: number }
export const PLAIN: Scene = { back: { kind: 'none' }, frame: 'original', scale: 100, dx: 0, dy: 0, shadow: 0, outline: 0, outlineColor: '#ffffff', soft: 0, edge: 0 };
export interface Source { width: number; height: number; pixels: Uint8ClampedArray; canvas: HTMLCanvasElement }

const MAX = 6000;
export function canvasOf(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] { const c = document.createElement('canvas'); c.width = width; c.height = height; return [c, c.getContext('2d', { willReadFrequently: true })!]; }
export async function openSource(file: Blob, size?: { width: number; height: number }): Promise<Source> {
  const b = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, MAX / Math.max(b.width, b.height)), width = size?.width ?? Math.round(b.width * k), height = size?.height ?? Math.round(b.height * k);
  const [canvas, g] = canvasOf(width, height);
  g.drawImage(b, 0, 0, width, height); b.close();
  return { width, height, canvas, pixels: g.getImageData(0, 0, width, height).data };
}

/** Full cutout at source size, with the edge adjustments and the colour spill of the old background removed. */
export interface Cut { canvas: HTMLCanvasElement; bounds: Rect; /** Same shape without half-transparent specks, for the outline. */ hard?: HTMLCanvasElement }
export function cutout(src: Source, mask: Uint8ClampedArray, soft: number, edge: number): Cut {
  const m = soft || edge ? new Uint8ClampedArray(mask) : mask, size = { width: src.width, height: src.height }, unit = Math.max(1, Math.min(src.width, src.height) / 1000);
  if (edge) expandMask(m, size, Math.round(edge * unit) || Math.sign(edge));
  if (soft) blurMask(m, size, Math.max(1, Math.round(soft * unit)));
  const [canvas, g] = canvasOf(src.width, src.height), img = g.createImageData(src.width, src.height);
  composite(src.pixels, m, img.data); despill(img.data, m, size, 0.6); g.putImageData(img, 0, 0);
  return { canvas, bounds: (maskBounds(m, size) as Rect | null) ?? { x: 0, y: 0, ...size } };
}

export interface Placed { width: number; height: number; x: number; y: number; k: number }
/** Where the source lands in the final picture. */
export function place(src: { width: number; height: number }, b: Rect, s: Scene): Placed {
  let width = src.width, height = src.height, x = 0, y = 0;
  if (s.frame !== 'original') {
    const pad = s.frame === 'trim' ? 0.02 : 0.09, bw = b.width * (1 + pad * 2), bh = b.height * (1 + pad * 2);
    width = bw; height = bh;
    if (s.frame !== 'trim') { const [a, c] = s.frame.split(':').map(Number); if (bw / bh < a / c) width = (bh * a) / c; else height = (bw * c) / a; }
    x = (width - b.width) / 2 - b.x; y = (height - b.height) / 2 - b.y;
    if (s.frame === '35:45' && b.y + b.height >= src.height - 4) y = height - (b.y + b.height); // shoulders cut by the photo sit on the lower edge
  }
  const k = s.scale / 100, cx = width / 2, cy = height / 2;
  return { width: Math.round(width), height: Math.round(height), k, x: cx + (x - cx) * k + (s.dx * width) / 100, y: cy + (y - cy) * k + (s.dy * height) / 100 };
}

export function drawScene(canvas: HTMLCanvasElement, src: Source, cut: Cut, s: Scene, solid = false): void {
  const p = place(src, cut.bounds, s), g = canvas.getContext('2d')!, { width: W, height: H } = p;
  canvas.width = W; canvas.height = H; g.imageSmoothingQuality = 'high';
  const cover = (img: CanvasImageSource, w: number, h: number) => { const k = Math.max(W / w, H / h); g.drawImage(img, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k); };
  if (s.back.kind === 'none' && solid) { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); }
  if (s.back.kind === 'color') { g.fillStyle = s.back.value; g.fillRect(0, 0, W, H); }
  if (s.back.kind === 'gradient') { const l = g.createLinearGradient(0, 0, W * 0.4, H); l.addColorStop(0, s.back.value[0]); l.addColorStop(1, s.back.value[1]); g.fillStyle = l; g.fillRect(0, 0, W, H); }
  if (s.back.kind === 'image') cover(s.back.value, s.back.value.width, s.back.value.height);
  if (s.back.kind === 'blur') { // shrinking twice and growing back is a wide blur every browser can do
    const [a, ag] = canvasOf(Math.max(8, Math.round(src.width / 16)), Math.max(8, Math.round(src.height / 16))), [tiny, tg] = canvasOf(Math.max(6, Math.round(src.width / 90)), Math.max(6, Math.round(src.height / 90)));
    ag.imageSmoothingQuality = tg.imageSmoothingQuality = 'high'; ag.drawImage(src.canvas, 0, 0, a.width, a.height); tg.drawImage(a, 0, 0, tiny.width, tiny.height); ag.drawImage(tiny, 0, 0, a.width, a.height); cover(a, a.width, a.height);
  }
  const w = src.width * p.k, h = src.height * p.k, unit = Math.max(cut.bounds.width, cut.bounds.height) * p.k;
  if (s.outline) {
    const hard = (cut.hard ??= hardShape(cut.canvas)), [o, og] = canvasOf(W, H), r = (unit * s.outline) / 1000;
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; og.drawImage(hard, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, w, h); }
    og.globalCompositeOperation = 'source-in'; og.fillStyle = s.outlineColor; og.fillRect(0, 0, W, H);
    if (s.shadow) { g.save(); shade(g, unit, s.shadow); g.drawImage(o, 0, 0); g.restore(); } else g.drawImage(o, 0, 0);
  }
  g.save();
  if (s.shadow && !s.outline) shade(g, unit, s.shadow);
  g.drawImage(cut.canvas, p.x, p.y, w, h);
  g.restore();
}
const shade = (g: CanvasRenderingContext2D, unit: number, n: number) => { g.shadowColor = `rgba(0,0,0,${0.2 + n / 250})`; g.shadowBlur = (unit * n) / 1200; g.shadowOffsetY = (unit * n) / 3000; };
function hardShape(c: HTMLCanvasElement): HTMLCanvasElement {
  const [o, g] = canvasOf(c.width, c.height), img = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = Math.max(0, Math.min(255, (img.data[i] - 110) * 6));
  g.putImageData(img, 0, 0);
  return o;
}
