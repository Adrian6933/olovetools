import type { Band, Bit, Block, CodeFont, Doc, Mark, Num, Scene, Step, Style } from '../types';
import { SHAPES } from '../types';
import { inkOf, themeOf } from './themes';
import type { Piece } from './prism';

/** How far each letter goes above and below the line, over its size. The browser sets the text of the box with these same numbers. */
export const RISE: Record<CodeFont, [number, number]> = { 'JetBrains Mono': [1.02, 0.3], 'Fira Code': [0.935, 0.265], 'Source Code Pro': [0.984, 0.273], 'IBM Plex Mono': [1.025, 0.275] };
/** The four typefaces are 0.6 wide in every letter. */
export const CELL = 0.6;
export type Measure = (s: string, font: string, weight?: number) => number;
const plain = /^[\x20-\x7e\u00a0-\u024f]*$/, wide = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60]|\p{Extended_Pictographic}/u;
/** The same on the server and on the page, until there is a real one. */
export const roughly: Measure = s => { let n = 0; for (const c of s) n += wide.test(c) ? 1 : CELL; return n; };
export const lineOf = (s: Style): number => Math.round(s.size * s.leading);
export const baseline = (s: Style): number => { const [a, d] = RISE[s.font]; return (lineOf(s) - (a + d) * s.size) / 2 + a * s.size; };

/** Sets the code in lines: where each piece goes, breaking the lines that go past the limit. */
export function setCode(st: Step, lines: Piece[][], o: { style: Style; wrap: number; first: number; measure?: Measure }): Block {
  const { style, wrap, measure = roughly } = o, th = themeOf(style.theme), size = style.size, lh = lineOf(style), base = baseline(style), limit = wrap ? wrap * CELL * size + 0.01 : Infinity, adv = (s: string) => (plain.test(s) ? s.length * CELL : measure(s, style.font)) * size;
  const bits: Bit[] = [], bands: Band[] = [], nums: Num[] = []; let y = 0, w = 0, at = 0;
  lines.forEach((line, i) => {
    const top = y, kind = st.marks[i]; let x = 0;
    const put = (s: string, p: Piece, veil: boolean) => {
      let rest = s; while (rest) {
        let part = rest; if (x + adv(rest) > limit) { const chars = [...rest]; let n = 0, q = x; while (n < chars.length && q + adv(chars[n]) <= limit) q += adv(chars[n++]); if (!n && x > 0) { y += lh; x = 0; continue; } part = chars.slice(0, Math.max(1, n)).join(''); }
        const pw = adv(part); if (part.trim()) { const lead = part.length - part.trimStart().length; bits.push({ s: part.trim(), x: x + adv(part.slice(0, lead)), y: y + base, w: adv(part.trim()), ...inkOf(th, p.names), ...(veil && { veil }) }); } x += pw; w = Math.max(w, x); rest = rest.slice(part.length); if (rest) { y += lh; x = 0; }
      }
    };
    for (const p of line) { const from = at, to = at + p.s.length, cuts = [from, ...st.veils.flat().filter(v => v > from && v < to).sort((a, b) => a - b), to]; for (let c = 0; c < cuts.length - 1; c++) put(p.s.slice(cuts[c] - from, cuts[c + 1] - from), p, st.veils.some(([a, b]) => a <= cuts[c] && b >= cuts[c + 1])); at = to; }
    at++; y += lh; nums.push({ y: top + base, n: o.first + i, line: i, h: y - top }); if (kind) bands.push({ y: top, h: y - top, kind });
  });
  return { w: wrap ? Math.min(limit, Math.max(w, 1)) : Math.max(w, 1), h: y, bits, bands, nums, dim: bands.some(b => b.kind === 'focus') };
}

/** Breaks a headline in lines that fit. */
function folded(s: string, max: number, width: (s: string) => number): string[] { const out: string[] = []; for (const par of s.split('\n')) { let line = ''; for (const word of par.split(' ')) { const next = line ? `${line} ${word}` : word; if (line && width(next) > max) { out.push(line); line = word; } else line = next; } out.push(line); } return out; }

const PLUS = '#3fb950', MINUS = '#f85149';
/** Puts the window, the background and the texts around the code. `fit` keeps the same frame for all the steps. */
export function dress(d: Doc, b: Block, o: { measure?: Measure; fit?: { w: number; h: number; card: { w: number; h: number } } } = {}): Scene {
  const s = d.style, th = themeOf(s.theme), measure = o.measure ?? roughly, size = s.size, items: Mark[] = [], inner = Math.round(size * 1.4), bar = s.window === 'none' ? 0 : Math.round(size * (s.window === 'tab' ? 2.5 : 2.75)), signs = b.bands.some(x => x.kind !== 'focus');
  const digits = Math.max(2, String(d.first + b.nums.length - 1).length), gutter = (s.numbers ? digits * CELL * size + size * 1.1 : 0) + (signs ? size * 1.1 : 0), cw = Math.ceil(Math.max(b.w + gutter + inner * 2, bar ? size * 17 : 0)), ch = Math.ceil(b.h + inner * 2 - (bar && s.window !== 'tab' ? size * 0.6 : 0) + bar), codeTop = bar + inner - (bar && s.window !== 'tab' ? size * 0.6 : 0);
  const outer = Math.max(cw, o.fit?.card.w ?? 0, size * 24), hs = Math.round(Math.max(size * 1.75, Math.min(size * 3, outer / 15))), title = d.title.trim() ? folded(d.title.trim(), outer, x => measure(x, 'Inter', 700) * hs) : [], tw = Math.max(0, ...title.map(x => measure(x, 'Inter', 700) * hs)), th2 = title.length ? title.length * hs * 1.2 + size * 1.75 : 0, bs = Math.round(size * 1.05), bh = d.by.trim() ? bs * 1.3 + size * 1.5 : 0;
  let w = Math.max(cw, tw) + s.pad * 2, h = ch + th2 + bh + s.pad * 2; const ratio = SHAPES[d.shape]; if (o.fit) { w = o.fit.w; h = o.fit.h; } else if (ratio) { if (w / h < ratio) w = h * ratio; else h = w / ratio; } w = Math.round(w / 2) * 2; h = Math.round(h / 2) * 2;
  const x0 = (w - cw) / 2, y0 = (h - ch - th2 - bh) / 2 + th2, ink = paperInk(s, th.dark), r = Math.min(s.round, ch / 2);
  title.forEach((x, i) => items.push({ k: 'text', x: w / 2, y: y0 - th2 + hs * (0.95 + i * 1.2), s: x, fill: ink, size: hs, font: 'Inter', weight: 700, a: 'middle', plain: true })); if (bh) items.push({ k: 'text', x: w / 2, y: y0 + ch + size * 1.5 + bs * 0.95, s: d.by.trim(), fill: ink, size: bs, font: 'Inter', weight: 500, a: 'middle', o: 0.8, plain: true });
  if (s.shadow) items.push({ k: 'box', x: x0, y: y0, w: cw, h: ch, r, fill: th.bg, shadow: { y: 6 + 26 * s.shadow, blur: 20 + 60 * s.shadow, a: 0.12 + 0.5 * s.shadow }, o: 1 - s.glass });
  else items.push({ k: 'box', x: x0, y: y0, w: cw, h: ch, r, fill: th.bg, o: 1 - s.glass });
  if (bar && s.window !== 'mac' && s.window !== 'rings') items.push({ k: 'box', x: x0, y: y0, w: cw, h: bar, r, fill: th.bar, top: true, o: 1 - s.glass }); items.push({ k: 'box', x: x0 + 0.5, y: y0 + 0.5, w: cw - 1, h: ch - 1, r: Math.max(0, r - 0.5), stroke: th.dark ? '#ffffff' : '#000000', o: th.dark ? 0.1 : 0.09 });
  const mid = y0 + bar / 2, fs = Math.round(size * 0.84 * 10) / 10, by = mid + fs * 0.36; let box: Scene['bar'] = null; const label = (x: number, a: 'start' | 'middle') => d.name && items.push({ k: 'text', x, y: by, s: d.name, fill: th.fg, size: fs, font: s.font, weight: 400, a, o: 0.62 });
  if (s.window === 'mac' || s.window === 'rings') { const dr = size * 0.375, colors = ['#ff5f57', '#febc2e', '#28c840']; colors.forEach((c, i) => items.push({ k: 'dot', x: x0 + inner * 0.82 + dr + i * size * 1.25, y: mid, r: s.window === 'mac' ? dr : dr - 0.75, ...(s.window === 'mac' ? { fill: c } : { stroke: th.num }) })); label(x0 + cw / 2, 'middle'); const side = inner * 0.82 + size * 3.7; box = { x: x0 + side, y: mid - size, w: cw - side * 2, h: size * 2 }; }
  if (s.window === 'windows') { const q = size * 0.32, sx = (i: number) => x0 + cw - inner * 0.9 - q - i * size * 2.4, n = (v: number) => Math.round(v * 100) / 100; items.push({ k: 'line', d: `M${n(sx(2) - q)} ${n(mid)}H${n(sx(2) + q)}`, stroke: th.num, sw: 1.2 }, { k: 'line', d: `M${n(sx(1) - q)} ${n(mid - q)}H${n(sx(1) + q)}V${n(mid + q)}H${n(sx(1) - q)}Z`, stroke: th.num, sw: 1.2 }, { k: 'line', d: `M${n(sx(0) - q)} ${n(mid - q)}L${n(sx(0) + q)} ${n(mid + q)}M${n(sx(0) + q)} ${n(mid - q)}L${n(sx(0) - q)} ${n(mid + q)}`, stroke: th.num, sw: 1.2 }); label(x0 + inner, 'start'); box = { x: x0 + inner, y: mid - size, w: cw - inner * 2 - size * 6, h: size * 2 }; }
  if (s.window === 'tab') { const wTab = Math.min(cw - inner, Math.max(size * 7, roughly(d.name, s.font) * fs + inner * 2)); items.push({ k: 'box', x: x0, y: y0, w: wTab, h: bar, r, fill: th.bg, top: true, o: 1 - s.glass }, { k: 'line', d: `M${Math.round(x0 + r)} ${Math.round(y0 + 1)}H${Math.round(x0 + wTab - r)}`, stroke: th.accent, sw: 2 }); label(x0 + inner, 'start'); box = { x: x0 + inner, y: mid - size, w: Math.max(size * 8, wTab - inner), h: size * 2 }; }
  const cx = x0 + inner + gutter, cy = y0 + codeTop, lit = (y: number) => !b.dim || b.bands.some(k => k.kind === 'focus' && y >= k.y && y <= k.y + k.h);
  for (const k of b.bands) { const c = k.kind === 'add' ? PLUS : k.kind === 'del' ? MINUS : th.accent; items.push({ k: 'box', x: x0 + 1, y: cy + k.y, w: cw - 2, h: k.h, r: 0, fill: c, o: (th.dark ? 0.14 : 0.13) * (k.o ?? 1) }, { k: 'box', x: x0 + 1, y: cy + k.y, w: 3, h: k.h, r: 0, fill: c, o: k.o ?? 1 }); if (k.kind !== 'focus') items.push({ k: 'text', x: cx - size * 0.85, y: cy + k.y + baseline(s), s: k.kind === 'add' ? '+' : '-', fill: c, size, font: s.font, weight: 700, o: k.o }); }
  if (s.numbers) for (const n of b.nums) items.push({ k: 'text', x: cx - size * (signs ? 2.1 : 1.1), y: cy + n.y, s: String(n.n), fill: th.num, size, font: s.font, weight: 400, a: 'end', o: (n.o ?? 1) * (lit(n.y) ? 1 : 0.45) });
  for (const q of b.bits) { const o2 = (q.o ?? 1) * (lit(q.y) ? 1 : 0.32); if (o2 <= 0.004) continue; if (q.veil) items.push({ k: 'box', x: cx + q.x, y: cy + q.y - size * 0.78, w: q.w, h: size, r: size * 0.28, fill: q.fill, o: 0.38 * o2 }); else items.push({ k: 'text', x: cx + q.x, y: cy + q.y, s: q.s, fill: q.fill, size, font: s.font, weight: q.bold ? 700 : 400, italic: q.italic, o: o2, plain: !s.ligatures }); }
  if (b.caret) items.push({ k: 'box', x: cx + b.caret.x, y: cy + b.caret.y - size * 0.92, w: Math.max(2, size * 0.12), h: size * 1.2, r: 1, fill: th.accent });
  return { w, h, paper: s.paper, items, font: s.font, code: { x: cx, y: cy }, card: { x: x0, y: y0, w: cw, h: ch }, bar: box, gutter };
}

const lum = (c: string) => { const n = parseInt(c.slice(1), 16), f = (v: number) => (v / 255) ** 2.2; return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
/** White for the texts on the background, or black when it is a light one. */
export function paperInk(s: Style, dark: boolean): string { const { kind, colors } = s.paper; if (kind === 'none') return dark ? '#ffffff' : '#111111'; if (kind === 'photo' || !colors.length) return '#ffffff'; const l = colors.reduce((a, c) => a + lum(c), 0) / colors.length; return l < 0.32 ? '#ffffff' : '#111111'; }

/** The frame where every step fits. */
export function frameOf(d: Doc, blocks: Block[], measure?: Measure): { w: number; h: number; card: { w: number; h: number } } {
  const all = blocks.map(b => dress(d, b, { measure })), card = { w: Math.max(...all.map(a => a.card.w)), h: Math.max(...all.map(a => a.card.h)) }; let w = Math.max(...all.map(a => a.w)), h = Math.max(...all.map(a => a.h)); const ratio = SHAPES[d.shape]; if (ratio) { if (w / h < ratio) w = h * ratio; else h = w / ratio; } return { w, h, card };
}
