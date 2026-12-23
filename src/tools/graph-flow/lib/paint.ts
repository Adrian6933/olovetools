import type { Item, Measure, Scene } from '../types';
import { fontStack } from '../../../lib/studioFonts';

let pen: CanvasRenderingContext2D | null = null;
/** Measures with the real typeface. Without a page (server, tests) it goes by the average letter. */
export const measureWith = (font: string): Measure => typeof document === 'undefined' ? (s, size) => s.length * size * 0.54 : (s, size, weight) => { pen ??= document.createElement('canvas').getContext('2d')!; pen.font = `${weight} ${size}px ${fontStack(font)}`; return pen.measureText(s).width; };

export function paint(g: CanvasRenderingContext2D, s: Scene, k: number): void {
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, s.w, s.h); if (s.paper) { g.fillStyle = s.paper; g.fillRect(0, 0, s.w, s.h); } g.lineJoin = 'round'; g.lineCap = 'round';
  for (const i of s.items) {
    g.globalAlpha = i.o ?? 1; if (i.o === 0) continue;
    if (i.k === 'text') { g.font = `${i.weight} ${i.size}px ${fontStack(s.font)}`; g.fillStyle = i.fill; g.textAlign = i.a === 'middle' ? 'center' : i.a; if (i.turn) { g.save(); g.translate(i.x, i.y); g.rotate((i.turn * Math.PI) / 180); g.fillText(i.s, 0, 0); g.restore(); } else g.fillText(i.s, i.x, i.y); }
    else if (i.k === 'dot') { g.beginPath(); g.arc(i.x, i.y, i.r, 0, Math.PI * 2); g.fillStyle = i.fill; g.fill(); if (i.ring) { g.strokeStyle = i.ring; g.lineWidth = i.sw ?? 1; g.stroke(); } }
    else { const p = new Path2D(i.d); if (i.fill) { g.fillStyle = i.fill; g.fill(p); } if (i.stroke) { g.strokeStyle = i.stroke; g.lineWidth = i.sw ?? 1; g.setLineDash(i.dash ?? []); g.stroke(p); g.setLineDash([]); } }
  }
  g.globalAlpha = 1;
}

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const tag = (i: Item, live: boolean): string => {
  const o = (live && i.at ? ` data-at="${i.at.c},${i.at.r}"` : live && i.part ? ` data-part="${i.part}"` : '') + (i.o !== undefined && i.o < 1 ? ` opacity="${Math.round(i.o * 1000) / 1000}"` : ''), n = (v: number) => Math.round(v * 100) / 100;
  if (i.k === 'text') return `<text x="${n(i.x)}" y="${n(i.y)}" font-size="${n(i.size)}"${i.weight !== 400 ? ` font-weight="${i.weight}"` : ''} fill="${i.fill}"${i.a !== 'start' ? ` text-anchor="${i.a}"` : ''}${i.turn ? ` transform="rotate(${i.turn} ${n(i.x)} ${n(i.y)})"` : ''}${o}>${esc(i.s)}</text>`;
  if (i.k === 'dot') return `<circle cx="${n(i.x)}" cy="${n(i.y)}" r="${n(i.r)}" fill="${i.fill}"${i.ring ? ` stroke="${i.ring}" stroke-width="${i.sw ?? 1}"` : ''}${o}/>`;
  return `<path d="${i.d}" fill="${i.fill ?? 'none'}"${i.stroke ? ` stroke="${i.stroke}" stroke-width="${i.sw ?? 1}" stroke-linejoin="round" stroke-linecap="round"${i.dash ? ` stroke-dasharray="${i.dash.join(' ')}"` : ''}` : ''}${o}/>`;
};
/** `name` is what a screen reader says when the drawing is on a page. */
export const toSvg = (s: Scene, { name = '', size = false, live = false }: { name?: string; /** Fixed width and height, for a file. */ size?: boolean; /** Marks say which cell they come from. */ live?: boolean } = {}): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s.w} ${s.h}"${size ? ` width="${s.w}" height="${s.h}"` : ''}${name ? ` role="img" aria-label="${esc(name)}"` : ' aria-hidden="true"'} font-family="${esc(fontStack(s.font)).replace(/&quot;/g, "'")}">${s.paper ? `<rect width="${s.w}" height="${s.h}" fill="${s.paper}"/>` : ''}${s.items.filter(i => i.o !== 0).map(i => tag(i, live)).join('')}</svg>`;
