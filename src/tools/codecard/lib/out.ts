import { encodeGif, encodeMp4 } from '../../../lib/encode';
import type { Block, Doc, Scene } from '../types';
import type { Film } from './film';
import { dress, frameOf, lineOf } from './layout';
import { FILES, measured, paint, scaleFor, toSvg } from './paint';
import { inkOf, themeOf } from './themes';
import type { Piece } from './prism';

export async function toImage(s: Scene, k: number, type: 'image/png' | 'image/jpeg' | 'image/webp', photo: ImageBitmap | null): Promise<Blob> {
  const q = scaleFor(s, k), c = document.createElement('canvas'); c.width = Math.round(s.w * q); c.height = Math.round(s.h * q); paint(c.getContext('2d')!, s, q, photo, type === 'image/jpeg' && s.paper.kind === 'none' ? '#ffffff' : undefined); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('image')), type, 0.94));
}
const asUrl = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => no(r.error); r.readAsDataURL(b); });
/** The typeface goes inside the file, so it looks the same anywhere. */
export async function toVector(s: Scene, name: string, photo: ImageBitmap | null): Promise<Blob> {
  const text = s.items.map(i => i.k === 'text' ? i.s : '').join(''), css = (await Promise.all(FILES[s.font].filter(f => !f.url.includes('-ext') || /[\u0100-\u024f]/.test(text)).map(async f => `@font-face{font-family:"cc ${s.font}";font-weight:${f.weight};src:url(${await asUrl(new Blob([await (await fetch(f.url)).arrayBuffer()], { type: 'font/woff2' }))}) format("woff2");unicode-range:${f.range}}`))).join('');
  let pic: string | undefined; if (s.paper.kind === 'photo' && photo) { const c = document.createElement('canvas'), k = Math.min(1, 2000 / Math.max(photo.width, photo.height)); c.width = photo.width * k; c.height = photo.height * k; c.getContext('2d')!.drawImage(photo, 0, 0, c.width, c.height); pic = c.toDataURL('image/jpeg', 0.88); } return new Blob([toSvg(s, { css, photo: pic, name })], { type: 'image/svg+xml' });
}
export async function toFilm(d: Doc, blocks: Block[], f: Film, kind: 'mp4' | 'gif', photo: ImageBitmap | null, onProgress: (v: number) => void, signal: AbortSignal): Promise<Blob> {
  const fit = frameOf(d, blocks, measured), big = Math.max(fit.w, fit.h), k = kind === 'gif' ? Math.min(1.25, 900 / big) : Math.min(3, 1920 / big), c = document.createElement('canvas'), even = (v: number) => Math.round(v / 2) * 2; c.width = even(fit.w * k); c.height = even(fit.h * k); const g = c.getContext('2d', { willReadFrequently: kind === 'gif' })!, fps = kind === 'gif' ? (f.total > 15 ? 12 : 20) : 60 * f.total > 1800 ? 30 : 60, behind = themeOf(d.style.theme).dark ? '#000000' : '#ffffff';
  const job = { canvas: c, frames: Math.max(2, Math.round(f.total * fps)), fps, onProgress, signal, draw: (i: number) => paint(g, dress(d, f.at(i / fps), { measure: measured, fit }), k, photo, behind) }; return kind === 'gif' ? encodeGif({ ...job, loop: true }) : encodeMp4({ ...job, bitrate: 10_000_000 });
}
const esc = (s: string) => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
/** Text with its colours, for a document or a slide. What is covered stays covered. */
export function toHtml(d: Doc, step: number, lines: Piece[][]): { html: string; text: string } {
  const th = themeOf(d.style.theme), st = d.steps[step]; let at = 0; const hidden = (i: number) => st.veils.some(([a, b]) => i >= a && i < b), mask = (s: string, from: number) => { let q = from; return [...s].map(c => { const r = hidden(q) ? '•' : c; q += c.length; return r; }).join(''); }, rows = lines.map(l => { const r = l.map(p => { const s = mask(p.s, at); at += p.s.length; return { s, ...inkOf(th, p.names) }; }); at++; return r; });
  return { text: rows.map(r => r.map(p => p.s).join('')).join('\n'), html: `<pre style="background:${th.bg};color:${th.fg};font-family:'${d.style.font}',Consolas,Menlo,monospace;font-size:${d.style.size * 0.75}pt;line-height:${lineOf(d.style)}px;padding:12px">${rows.map(r => r.map(p => `<span style="color:${p.fill}${p.bold ? ';font-weight:bold' : ''}${p.italic ? ';font-style:italic' : ''}">${esc(p.s)}</span>`).join('')).join('\n')}</pre>` };
}
