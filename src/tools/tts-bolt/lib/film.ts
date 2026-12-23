import type { Piece, Sound } from '../types';
import { fontStack, loadFont } from '../../../lib/studioFonts';
import { wordsOf } from './script';

export const SHAPES = { tall: [1080, 1920], square: [1080, 1080], wide: [1920, 1080] } as const;
export type Shape = keyof typeof SHAPES;
export const SKIES: Array<[string, string, string]> = [['#0f0c29', '#302b63', '#24243e'], ['#ff512f', '#dd2476', '#7b1fa2'], ['#134e5e', '#2c9c84', '#71b280'], ['#111111', '#2b2b31', '#111111'], ['#1a2a6c', '#3b5bdb', '#22b8cf'], ['#f7f3ea', '#ffe3c2', '#ffd1dc']];
export interface Look { shape: Shape; sky: number; photo: ImageBitmap | null; accent: string; /** Words shown at a time. */ few: number }
export interface Line { from: number; to: number; words: Array<{ text: string; at: number }> }

/** The words of the script in small groups, each with its moment in the film. */
export function linesOf(list: Array<{ piece: Piece; sound: Sound; raw: string }>, few: number): Line[] {
  const out: Line[] = []; let start = 0;
  for (const { piece, sound, raw } of list) {
    const w = wordsOf(piece, sound.marks); let group: Line | null = null;
    w.forEach((x, i) => { const next = w[i + 1], after = raw.slice(x.to, next ? next.from : x.to + 2), tail = /^[^\s\p{L}\p{N}]*/u.exec(after)?.[0] ?? '', before = i ? '' : /[¿¡"“«(]*$/u.exec(raw.slice(0, x.from))?.[0] ?? '', lead = i ? /[¿¡"“«(]*$/u.exec(raw.slice(w[i - 1].to, x.from))?.[0] ?? '' : before, text = lead + raw.slice(x.from, x.to) + tail.replace(/[¿¡"“«(]+$/u, ''), at = start + x.at / 1000; if (!group) { group = { from: at, to: 0, words: [] }; out.push(group); } group.words.push({ text, at }); group.to = start + x.end / 1000; if (group.words.length >= few || /[.!?…。！？,;:]$/.test(text) || group.words.reduce((a, q) => a + q.text.length, 0) > 20 + few) group = null; });
    start += sound.buffer.duration + piece.rest;
  }
  out.forEach((l, i) => { const next = out[i + 1]; l.to = next ? Math.min(next.from, l.to + 0.5) : l.to + 0.6; }); return out;
}
const light = (hex: string) => { const n = parseInt(hex.slice(1), 16); return (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) > 170; };
export const getFonts = (sample: string) => loadFont('Inter', 800, sample);

export function drawFilm(c: CanvasRenderingContext2D, l: Look, lines: Line[], time: number, total: number): void {
  const { width: w, height: h } = c.canvas, u = Math.min(w, h) / 1080, sky = SKIES[l.sky] ?? SKIES[0], dark = l.photo ? true : !light(sky[1]);
  if (l.photo) { const k = Math.max(w / l.photo.width, h / l.photo.height) * (1.04 + 0.08 * (time / Math.max(1, total))), pw = l.photo.width * k, ph = l.photo.height * k; c.drawImage(l.photo, (w - pw) / 2, (h - ph) / 2, pw, ph); c.fillStyle = 'rgba(0,0,0,.42)'; c.fillRect(0, 0, w, h); }
  else { const g = c.createLinearGradient(0, 0, w, h); sky.forEach((x, i) => g.addColorStop(i / 2, x)); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 3; i++) { const x = w * (0.5 + 0.42 * Math.sin(time * 0.22 + i * 2.1)), y = h * (0.5 + 0.4 * Math.cos(time * 0.17 + i * 1.7)), r = Math.max(w, h) * 0.45, o = c.createRadialGradient(x, y, 0, x, y, r); o.addColorStop(0, `${sky[i]}cc`); o.addColorStop(1, `${sky[i]}00`); c.fillStyle = o; c.fillRect(0, 0, w, h); } }
  c.fillStyle = dark ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.14)'; c.fillRect(0, h - 10 * u, w, 10 * u); c.fillStyle = l.accent; c.fillRect(0, h - 10 * u, (w * time) / Math.max(0.1, total), 10 * u);
  const line = lines.find(x => time >= x.from && time < x.to); if (!line) return; const pop = Math.min(1, (time - line.from) / 0.14), size = (l.shape === 'wide' ? 104 : 112) * u, max = w * 0.84; c.save(); c.translate(w / 2, h / 2); const k = 0.9 + 0.1 * (1 - (1 - pop) ** 3); c.scale(k, k); c.globalAlpha = 0.3 + 0.7 * pop; c.textBaseline = 'middle'; c.textAlign = 'left';
  let px = size; const font = () => { c.font = `800 ${px}px ${fontStack('Inter')}`; }; font(); const widest = Math.max(...line.words.map(x => c.measureText(x.text).width)); if (widest > max) { px *= max / widest; font(); } const space = c.measureText(' ').width * 1.45, rows: Array<{ w: number; words: Array<{ text: string; x: number; w: number; i: number }> }> = [{ w: 0, words: [] }];
  const cjk = line.words.every(x => /[\u3040-\u30ff\u4e00-\u9fff]/.test(x.text)), sp = cjk ? 0 : space; line.words.forEach((x, i) => { const m = c.measureText(x.text).width; let r = rows[rows.length - 1]; if (r.words.length && r.w + sp + m > max) { r = { w: 0, words: [] }; rows.push(r); } const at = r.words.length ? r.w + sp : 0; r.words.push({ text: x.text, x: at, w: m, i }); r.w = at + m; }); let on = 0; line.words.forEach((x, i) => { if (time >= x.at) on = i; });
  const lh = px * 1.28; rows.forEach((r, n) => { const y = (n - (rows.length - 1) / 2) * lh, x0 = -r.w / 2; for (const q of r.words) { const hot = q.i === on; if (hot) { c.fillStyle = l.accent; c.beginPath(); c.roundRect(x0 + q.x - px * 0.13, y - px * 0.6, q.w + px * 0.26, px * 1.18, px * 0.24); c.fill(); } c.fillStyle = hot ? (light(l.accent) ? '#111' : '#fff') : dark ? '#fff' : '#15151a'; if (dark && !hot) { c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = px * 0.18; } c.fillText(q.text, x0 + q.x, y); c.shadowBlur = 0; } }); c.restore();
}
