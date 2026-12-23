import type { Layer, Meme, Picture } from '../types';
import { ART } from './stickers';
import { layText, setFont } from './text';

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export interface Sheet { width: number; height: number; top: number }
/** The finished size: the picture plus its bars. */
export function sheetOf(m: Meme): Sheet { const top = Math.round((m.height * m.top) / 100); return { width: m.width, height: m.height + top + Math.round((m.height * m.bottom) / 100), top }; }

const svgs = new Map<string, Promise<HTMLImageElement>>(), ready = new Map<string, HTMLImageElement>();
export function loadSvg(svg: string): Promise<HTMLImageElement> {
  let p = svgs.get(svg); if (!p) { p = new Promise((ok, no) => { const i = new Image(); i.onload = () => { ready.set(svg, i); ok(i); }; i.onerror = () => no(new Error('svg')); i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; }); svgs.set(svg, p); }
  return p;
}
export type Own = Map<string, { image: ImageBitmap; width: number; height: number }>;
/** Everything the stickers of a meme need, loaded before drawing. */
export const loadArt = (m: Meme): Promise<unknown> => Promise.all(m.layers.map(l => (l.kind === 'sticker' && ART[l.art] ? loadSvg(ART[l.art].svg(l.color)) : null)));

export function sizeOf(l: Layer, m: Meme, own: Own, epoch = 0): { w: number; h: number } {
  if (l.kind === 'text') { const a = layText(l, m.width, m.height, epoch); return { w: a.width + a.px * 0.36, h: a.height + a.px * 0.16 }; }
  const w = (l.size / 100) * m.width, a = ART[l.art] ?? own.get(l.art); return { w, h: a ? (w * a.height) / a.width : w };
}
/** Paper, bars and the picture. `scale` turns meme pixels into canvas pixels. */
export function paintBack(g: Ctx, m: Meme, picture: Picture, scale: number): void {
  const s = sheetOf(m); g.save(); g.scale(scale, scale); g.fillStyle = m.paper; g.fillRect(0, 0, s.width, s.height);
  if (picture) { const k = (m.whole ? Math.min : Math.max)(m.width / picture.width, m.height / picture.height), w = picture.width * k, h = picture.height * k; g.beginPath(); g.rect(0, s.top, m.width, m.height); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(picture.image, (m.width - w) / 2, s.top + (m.height - h) / 2, w, h); }
  g.restore();
}
export function paintLayers(g: Ctx, m: Meme, own: Own, scale: number, epoch = 0): void {
  const s = sheetOf(m); g.save(); g.scale(scale, scale);
  for (const l of m.layers) {
    g.save(); g.globalAlpha = l.opacity; g.translate((l.x / 100) * m.width, s.top + (l.y / 100) * m.height); g.rotate((l.turn * Math.PI) / 180);
    if (l.kind === 'sticker') {
      const { w, h } = sizeOf(l, m, own); if (l.flip) g.scale(-1, 1);
      if (l.art.startsWith('emoji:')) { g.font = `${w * 0.82}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(l.art.slice(6), 0, w * 0.05); }
      else { const image = ART[l.art] ? ready.get(ART[l.art].svg(l.color)) : own.get(l.art)?.image; if (image) { g.imageSmoothingQuality = 'high'; g.drawImage(image, -w / 2, -h / 2, w, h); } }
    } else {
      const b = layText(l, m.width, m.height, epoch); setFont(g, l, b.px); g.textBaseline = 'middle'; g.textAlign = l.align; g.lineJoin = 'round';
      const x = l.align === 'left' ? -b.width / 2 : l.align === 'right' ? b.width / 2 : 0, y = (i: number) => -b.height / 2 + b.step * (i + 0.5);
      if (l.back) { g.fillStyle = l.back; const p = b.px * 0.22; b.lines.forEach((row, i) => { if (!row) return; const w = g.measureText(row).width, left = l.align === 'left' ? x : l.align === 'right' ? x - w : -w / 2; g.beginPath(); g.roundRect(left - p, y(i) - b.step / 2 - p * 0.15, w + p * 2, b.step + p * 0.3, p * 0.8); g.fill(); }); }
      if (l.lineWidth > 0) { g.strokeStyle = l.line; g.lineWidth = (b.px * l.lineWidth) / 50; b.lines.forEach((row, i) => g.strokeText(row, x, y(i))); }
      g.fillStyle = l.color; b.lines.forEach((row, i) => g.fillText(row, x, y(i)));
    }
    g.restore();
  }
  g.restore();
}
export function renderToCanvas(canvas: HTMLCanvasElement, m: Meme, picture: Picture, scale: number, own: Own = new Map(), epoch = 0): void {
  const s = sheetOf(m); canvas.width = Math.round(s.width * scale); canvas.height = Math.round(s.height * scale); const g = canvas.getContext('2d')!; paintBack(g, m, picture, scale); paintLayers(g, m, own, scale, epoch);
}
/** The topmost layer under a point of the sheet, in meme pixels. */
export function layerAt(m: Meme, own: Own, x: number, y: number, slack: number, epoch = 0): Layer | undefined {
  const top = sheetOf(m).top; return [...m.layers].reverse().find(l => { const { w, h } = sizeOf(l, m, own, epoch), dx = x - (l.x / 100) * m.width, dy = y - top - (l.y / 100) * m.height, a = (-l.turn * Math.PI) / 180; return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= w / 2 + slack && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= h / 2 + slack; });
}
