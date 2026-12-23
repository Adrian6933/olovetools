import type { At, Env, Item, Look, Part, Scene, Spot, Table } from '../../types';
import { inksOf, type Inks } from '../palettes';

export interface Box { x: number; y: number; w: number; h: number }
/** Everything a chart needs while it is being drawn. */
export interface Pen {
  look: Look; table: Table; env: Env; ink: Inks; items: Item[]; spots: Spot[]; /** Where the marks go, under the title and the legend. */ box: Box; /** Size of the ordinary text. */ s: number; mini: boolean; grow: number;
  num(v: number): string; /** Short form for axes. */ tick(v: number): string; pct(v: number): string;
  color(at: At, slot: number): string; put(i: Item): void;
  text(s: string, x: number, y: number, o?: Partial<{ size: number; weight: number; fill: string; a: 'start' | 'middle' | 'end'; at: At; part: Part; o: number; turn: number }>): void;
  width(s: string, size?: number, weight?: number): number; cut(s: string, max: number, size?: number, weight?: number): string; wrap(s: string, max: number, size: number, weight: number, lines: number): string[];
}
const r2 = (v: number) => Math.round(v * 100) / 100;
export const f = (v: number): string => String(r2(v));
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
export const ease = (k: number): number => 1 - (1 - clamp(k, 0, 1)) ** 3;

const formats = new Map<string, Intl.NumberFormat>();
const format = (lang: string, o: Intl.NumberFormatOptions) => { const key = lang + JSON.stringify(o); let x = formats.get(key); if (!x) formats.set(key, x = new Intl.NumberFormat(lang, o)); return x; };
const decimals = (v: number) => { const a = Math.abs(v); return a === 0 || a >= 1000 ? 0 : a >= 100 ? 1 : a >= 1 ? 2 : 3; };
export function numberOf(l: Pick<Look, 'unit' | 'front' | 'short' | 'digits'>, lang: string, v: number, short = l.short): string {
  const compact = short && Math.abs(v) >= 1000, d = l.digits, n = format(lang, { useGrouping: true, ...(compact ? { notation: 'compact' as const, maximumFractionDigits: d ?? 1 } : { minimumFractionDigits: d ?? 0, maximumFractionDigits: d ?? decimals(v) }) }).format(v); if (!l.unit) return n;
  return l.front ? (v < 0 ? n.replace(/^[-−]/, m => m + l.unit) : l.unit + n) : n + (/^[%°"'′″‰]/.test(l.unit) ? l.unit : `\u00a0${l.unit}`);
}

/** Clean steps for an axis. Without `zero` the axis may start next to the data. */
export function ticks(lo: number, hi: number, o: { zero: boolean; count?: number; min?: number | null; max?: number | null }): { min: number; max: number; list: number[] } {
  if (o.zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); } if (o.min != null) lo = o.min; if (o.max != null) hi = o.max; if (!(hi > lo)) { hi = lo + (Math.abs(lo) || 1); if (o.zero && lo > 0) lo = 0; }
  const raw = (hi - lo) / Math.max(1, o.count ?? 5), p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= raw * 0.999)!, min = o.min ?? Math.floor(lo / step + 1e-9) * step, max = o.max ?? Math.ceil(hi / step - 1e-9) * step, list: number[] = [];
  for (let i = Math.ceil(min / step - 1e-9); i * step <= max + step * 1e-6; i++) list.push(Number((i * step).toPrecision(12))); return { min, max, list };
}

export const block = (x: number, y: number, w: number, h: number, r: [number, number, number, number]): string => {
  const most = r[0] && r[2] ? Math.min(w, h) / 2 : r[0] ? Math.min(w / 2, h) : r[3] ? (r[2] ? Math.min(w / 2, h) : Math.min(w, h / 2)) : Math.min(w, h / 2), [a, b, c, d] = r.map(v => Math.max(0, Math.min(v, most)));
  return `M${f(x + a)} ${f(y)}H${f(x + w - b)}${b ? `Q${f(x + w)} ${f(y)} ${f(x + w)} ${f(y + b)}` : ''}V${f(y + h - c)}${c ? `Q${f(x + w)} ${f(y + h)} ${f(x + w - c)} ${f(y + h)}` : ''}H${f(x + d)}${d ? `Q${f(x)} ${f(y + h)} ${f(x)} ${f(y + h - d)}` : ''}V${f(y + a)}${a ? `Q${f(x)} ${f(y)} ${f(x + a)} ${f(y)}` : ''}Z`;
};
export type Pt = [number, number];
/** A line through the points. Smooth ones never go past the data. */
export function line(p: Pt[], smooth: boolean, start = 'M'): string {
  let d = `${start}${f(p[0][0])} ${f(p[0][1])}`; if (!smooth || p.length < 3) { for (const q of p.slice(1)) d += `L${f(q[0])} ${f(q[1])}`; return d; }
  const h = p.slice(1).map((q, i) => (q[0] - p[i][0]) || 1), m = h.map((w, i) => (p[i + 1][1] - p[i][1]) / w), t = p.map((_, i) => i === 0 ? m[0] : i === p.length - 1 ? m[i - 1] : m[i - 1] * m[i] <= 0 ? 0 : 3 * (h[i - 1] + h[i]) / ((2 * h[i] + h[i - 1]) / m[i - 1] + (h[i] + 2 * h[i - 1]) / m[i]));
  for (let i = 0; i < p.length - 1; i++) { const k = h[i] / 3; d += `C${f(p[i][0] + k)} ${f(p[i][1] + t[i] * k)} ${f(p[i + 1][0] - k)} ${f(p[i + 1][1] - t[i + 1] * k)} ${f(p[i + 1][0])} ${f(p[i + 1][1])}`; } return d;
}
/** Keeps the highest and the lowest of each group, so thousands of points draw at once and no peak is lost. */
export function thin(p: Pt[], most: number): Pt[] {
  if (p.length <= most * 2) return p; const out: Pt[] = [], n = p.length / most;
  for (let i = 0; i < most; i++) { let a = p[Math.floor(i * n)], b = a; for (let j = Math.floor(i * n); j < Math.min(p.length, Math.floor((i + 1) * n)); j++) { if (p[j][1] < a[1]) a = p[j]; if (p[j][1] > b[1]) b = p[j]; } out.push(...(a[0] < b[0] ? [a, b] : a === b ? [a] : [b, a])); } return out;
}
/** Moves labels apart just enough not to touch. Null when there is no room. */
export function spread(y: number[], gap: number, lo: number, hi: number): number[] | null {
  if ((y.length - 1) * gap > hi - lo) return null; const o = y.map((_, i) => i).sort((a, b) => y[a] - y[b]), v = o.map(i => clamp(y[i], lo, hi));
  for (let k = 0; k < 40; k++) { let moved = false; for (let i = 1; i < v.length; i++) { const d = gap - (v[i] - v[i - 1]); if (d > 0.01) { v[i - 1] -= d / 2; v[i] += d / 2; moved = true; } } for (let i = 0; i < v.length; i++) v[i] = clamp(v[i], lo + i * gap, hi - (v.length - 1 - i) * gap); if (!moved) break; }
  const out = Array<number>(y.length); o.forEach((i, k) => { out[i] = v[k]; }); return out;
}

export function makePen(table: Table, look: Look, env: Env): { pen: Pen; scene: Scene } {
  const { w, h, measure, mini = false } = env, ink = inksOf(look), items: Item[] = [], spots: Spot[] = [], s = 14 * look.text, pad = mini ? w * 0.05 : 28, W = (x: string, size = s, weight = 400) => measure(x, size, weight);
  const pen: Pen = {
    look, table, env, ink, items, spots, s, mini, grow: env.grow ?? 1, box: { x: pad, y: pad, w: w - pad * 2, h: h - pad * 2 },
    num: v => numberOf(look, env.lang, v), tick: v => numberOf({ ...look, digits: look.digits && Math.abs(v) < 10 ? look.digits : null }, env.lang, v, look.short || Math.abs(v) >= 1e4), pct: v => format(env.lang, { style: 'percent', maximumFractionDigits: v < 0.1 ? 1 : 0 }).format(v),
    color: (at, slot) => { const key = at.c >= 0 && at.r < 0 ? `c${at.c}` : `r${at.r}`; return look.focus && look.focus !== key ? ink.rest : look.ink[key] ?? ink.list[slot] ?? ink.rest; },
    put: i => { items.push(i); },
    text: (x, px, py, o = {}) => { if (x && !mini) items.push({ k: 'text', s: x, x: px, y: py, size: o.size ?? s, weight: o.weight ?? 400, fill: o.fill ?? ink.soft, a: o.a ?? 'start', ...(o.at && { at: o.at }), ...(o.part && { part: o.part }), ...(o.o !== undefined && { o: o.o }), ...(o.turn && { turn: o.turn }) }); },
    width: W,
    cut: (x, max, size = s, weight = 400) => { if (W(x, size, weight) <= max) return x; let a = 0, b = x.length; while (a < b) { const m = Math.ceil((a + b) / 2); if (W(x.slice(0, m).trimEnd() + '…', size, weight) <= max) a = m; else b = m - 1; } return a ? x.slice(0, a).trimEnd() + '…' : ''; },
    wrap: (x, max, size, weight, lines) => {
      // Scripts without spaces break between any two characters.
      const words = /[\u3040-\u30ff\u3400-\u9fff]/.test(x) ? [...x] : x.split(/(?<=\s)/), out: string[] = []; let now = '';
      for (const q of words) { if (now && W((now + q).trimEnd(), size, weight) > max) { out.push(now.trimEnd()); now = q; } else now += q; } if (now) out.push(now.trimEnd());
      if (out.length > lines) return [...out.slice(0, lines - 1), pen.cut(out.slice(lines - 1).join(' '), max, size, weight)]; return out.map(l => pen.cut(l, max, size, weight));
    },
  };
  if (!mini) {
    const b = pen.box, big = 27 * look.text, mid = 16.5 * look.text, small = 12.5 * look.text; let y = b.y;
    for (const l of look.title ? pen.wrap(look.title, b.w, big, 700, 3) : []) { pen.text(l, b.x, y + big * 0.8, { size: big, weight: 700, fill: ink.text, part: 'title' }); y += big * 1.18; }
    if (look.sub) { y += look.title ? 2 : 0; for (const l of pen.wrap(look.sub, b.w, mid, 400, 3)) { pen.text(l, b.x, y + mid * 0.86, { size: mid, part: 'sub' }); y += mid * 1.35; } }
    if (y > b.y) y += 16; let end = b.y + b.h; if (look.note) { const l = pen.wrap(look.note, b.w, small, 400, 2); end -= l.length * small * 1.35; l.forEach((x, i) => pen.text(x, b.x, end + small * (0.95 + 1.35 * i), { size: small, part: 'note' })); end -= 14; }
    pen.box = { x: b.x, y, w: b.w, h: end - y };
  }
  return { pen, scene: { w, h, paper: look.paper === 'clear' ? null : ink.paper, font: look.font, items, spots } };
}

/** The names of the colours, over the chart. Takes the room it needs from the box. */
export function legend(p: Pen, list: { name: string; at: At; color: string; line?: boolean }[]): void {
  if (p.mini || !p.look.legend || !list.length) return; const { box: b, s } = p, key = s * 0.72, gap = s * 1.3; let x = b.x, y = b.y;
  for (const l of list) {
    const name = p.cut(l.name, b.w - key - 8, s), w = key + 7 + p.width(name); if (x > b.x && x + w > b.x + b.w) { x = b.x; y += s * 1.7; } const top = y + s * 0.62 - key / 2;
    p.put(l.line ? { k: 'path', d: `M${f(x)} ${f(top + key / 2)}h${f(key)}`, stroke: l.color, sw: 3, at: l.at } : { k: 'path', d: block(x, top, key, key, [3, 3, 3, 3]), fill: l.color, at: l.at }); p.text(name, x + key + 7, y + s, { fill: p.ink.text, at: l.at }); x += w + gap;
  }
  const used = y - b.y + s * 1.25 + 14; p.box = { ...b, y: b.y + used, h: b.h - used };
}
