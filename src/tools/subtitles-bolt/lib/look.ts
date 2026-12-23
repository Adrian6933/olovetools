import { fontStack } from '../../../lib/studioFonts';

export interface Look { font: string; /** Height of a line, in % of the picture. */ size: number; color: string; back: 'outline' | 'box' | 'none'; place: 'bottom' | 'middle' | 'top' }
export const LOOK: Look = { font: 'Inter', size: 6, color: '#ffffff', back: 'outline', place: 'bottom' };
interface Run { text: string; bold: boolean; italic: boolean }
const runs = (line: string): Run[] => { let bold = false, italic = false; return line.replace(/\{[^}]*\}/g, '').split(/(<[^>]+>)/).flatMap(x => { const m = /^<(\/?)(\w+)/.exec(x); if (!m) return x ? [{ text: x.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'), bold, italic }] : []; if (m[2] === 'b') bold = !m[1]; if (m[2] === 'i') italic = !m[1]; return []; }); };
const dark = (hex: string) => { const n = parseInt(hex.slice(1), 16); return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255) < 110; };

/** Writes the lines on the picture. The preview and the finished video use this same function. */
export function drawLines(c: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, w: number, h: number, lines: string[], l: Look): void {
  if (!lines.some(x => x.trim())) return; const tall = h > w * 1.2, px = (l.size / 100) * (tall ? h * 0.62 : h), max = w * 0.9, set = (r: Pick<Run, 'bold' | 'italic'>) => { c.font = `${r.italic ? 'italic ' : ''}${r.bold ? 800 : 600} ${px}px ${fontStack(l.font)}`; };
  // A line that does not fit goes on to the next one, word by word.
  const rows: Array<{ w: number; bits: Array<Run & { w: number }> }> = []; for (const line of lines) { let row = { w: 0, bits: [] as Array<Run & { w: number }> }; rows.push(row); for (const r of runs(line)) { set(r); for (const word of (r.text.match(/\s*\S+|\s+$/g) ?? [])) { const m = c.measureText(word).width; if (row.bits.length && row.w + m > max) { row = { w: 0, bits: [] }; rows.push(row); } const text = row.bits.length ? word : word.trimStart(), size = text === word ? m : c.measureText(text).width; row.bits.push({ ...r, text, w: size }); row.w += size; } } }
  const lh = px * 1.28, total = rows.length * lh, top = l.place === 'top' ? h * 0.06 : l.place === 'middle' ? (h - total) / 2 : h * (tall ? 0.8 : 0.93) - total, ink = dark(l.color) ? '#ffffff' : '#000000'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  if (l.back === 'box') { c.fillStyle = `${ink}b8`; rows.forEach((r, i) => { if (!r.w) return; c.beginPath(); c.roundRect((w - r.w) / 2 - px * 0.32, top + i * lh - (i ? 0.5 : 0), r.w + px * 0.64, lh + 0.5, px * 0.16); c.fill(); }); }
  rows.forEach((r, i) => { let x = (w - r.w) / 2; const y = top + (i + 0.52) * lh; for (const b of r.bits) { set(b); if (l.back === 'outline') { c.strokeStyle = `${ink}e6`; c.lineWidth = px * 0.17; c.strokeText(b.text, x, y); } else if (l.back === 'none') { c.shadowColor = `${ink}cc`; c.shadowBlur = px * 0.16; c.shadowOffsetY = px * 0.05; } c.fillStyle = l.color; c.fillText(b.text, x, y); c.shadowColor = 'transparent'; x += b.w; } });
}
