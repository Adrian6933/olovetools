import type { Words } from '../types';
import { fontStack } from '../../../lib/studioFonts';

export const FONTS: Array<{ family: string; label: string; weight: number }> = [
  { family: 'Anton', label: 'Meme', weight: 400 }, { family: 'Bricolage Grotesque', label: 'Bricolage', weight: 700 }, { family: 'Inter', label: 'Inter', weight: 700 }, { family: 'Fredoka', label: 'Fredoka', weight: 700 }, { family: 'Caveat', label: 'Caveat', weight: 700 },
  { family: 'Oswald', label: 'Oswald', weight: 600 }, { family: 'Playfair Display', label: 'Playfair', weight: 800 }, { family: 'Unbounded', label: 'Unbounded', weight: 800 }, { family: 'JetBrains Mono', label: 'Mono', weight: 700 },
];
export const weightOf = (family: string): number => FONTS.find(f => f.family === family)?.weight ?? 700;
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
let probe: CanvasRenderingContext2D | null = null;
const measure = () => (probe ??= document.createElement('canvas').getContext('2d')!);
export const setFont = (g: Ctx, l: Words, px: number): void => { g.font = `${weightOf(l.font)} ${px}px ${fontStack(l.font)}`; };

/** Wraps by words; a word that does not fit alone (or a language without spaces) breaks by characters. */
function wrap(g: Ctx, text: string, most: number): { lines: string[]; broken: boolean } {
  const lines: string[] = []; let broken = false;
  for (const p of text.split('\n')) {
    let row = '';
    for (const word of p.split(/(\s+)/)) {
      if (!word) continue; if (g.measureText(row + word.trimEnd()).width <= most) { row += word; continue; }
      if (row.trim()) lines.push(row.trim()); row = '';
      if (!word.trim()) continue; if (g.measureText(word).width <= most) { row = word; continue; }
      if (!/[\u3040-\u30ff\u3400-\u9fff]/.test(word)) broken = true;
      for (const c of word) { if (row && g.measureText(row + c).width > most) { lines.push(row); row = ''; } row += c; }
    }
    lines.push(row.trim());
  }
  return { lines, broken };
}
export interface Laid { lines: string[]; px: number; step: number; width: number; height: number }
const memo = new WeakMap<Words, { key: string; laid: Laid }>();
/** The largest letter that fits its box, without passing the chosen size. */
export function layText(l: Words, W: number, H: number, epoch = 0): Laid {
  const key = `${W}x${H}:${epoch}`, hit = memo.get(l); if (hit?.key === key) return hit.laid;
  const g = measure(), text = l.caps ? l.text.toUpperCase() : l.text, most = (l.w / 100) * W, tall = (l.h / 100) * H; let px = (l.size / 100) * Math.sqrt(W * H), out = { lines: [''], broken: false };
  for (let i = 0; i < 40; i++) { setFont(g, l, px); out = wrap(g, text, most); if ((out.lines.length * px * 1.14 <= tall && !out.broken) || px < 6) break; px *= 0.94; }
  const laid = { lines: out.lines, px, step: px * 1.14, width: Math.max(px, ...out.lines.map(s => g.measureText(s).width)), height: out.lines.length * px * 1.14 };
  memo.set(l, { key, laid }); return laid;
}
