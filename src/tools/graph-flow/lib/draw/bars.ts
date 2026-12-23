import type { At, Col } from '../../types';
import { onFill } from '../palettes';
import { block, clamp, ease, f, legend, line, spread, thin, ticks, type Box, type Pen, type Pt } from './base';

const sum = (cols: Col[], i: number, sign: 1 | -1) => cols.reduce((n, c) => { const v = c.values[i] ?? 0; return v * sign > 0 ? n + v : n; }, 0);
/** Each value as a part of its row, for stacks that always fill the chart. */
const shares = (cols: Col[]): Col[] => cols.map(c => ({ ...c, values: c.values.map((v, i) => { const all = cols.reduce((n, x) => n + Math.abs(x.values[i] ?? 0), 0); return v === null || !all ? null : (v / all) * 100; }) }));
/** The stage of a mark in the entrance: the first ones start earlier. */
const turn = (p: Pen, i: number, n: number) => ease((p.grow * 1.5 - (i / Math.max(1, n)) * 0.5));
const range = (cols: Col[], stacked: boolean, n: number): [number, number] => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < n; i++) if (stacked) { lo = Math.min(lo, sum(cols, i, -1)); hi = Math.max(hi, sum(cols, i, 1)); } else for (const c of cols) { const v = c.values[i]; if (v !== null) { lo = Math.min(lo, v); hi = Math.max(hi, v); } } return lo > hi ? [0, 1] : [lo, hi]; };
const goalIn = (p: Pen, [lo, hi]: [number, number]): [number, number] => p.look.goal === null ? [lo, hi] : [Math.min(lo, p.look.goal), Math.max(hi, p.look.goal)];

/** Horizontal lines with their numbers. Returns the box that is left and the function that places a value. */
function yAxis(p: Pen, lo: number, hi: number, zero: boolean, o: { labels: boolean; pct?: boolean; below: number }): { b: Box; y: (v: number) => number } {
  const { look, s, ink } = p, a = ticks(lo, hi, { zero, min: look.min, max: look.max, count: clamp(p.box.h / (s * 4.2), 3, 6) }), name = (v: number) => o.pct ? p.pct(v / 100) : p.tick(v), wide = o.labels && !p.mini ? Math.max(...a.list.map(v => p.width(name(v), s * 0.92))) + 12 : 0;
  const b = { x: p.box.x + wide, y: p.box.y + (p.mini ? 0 : s * 0.7), w: p.box.w - wide, h: p.box.h - o.below - (p.mini ? 0 : s * 0.7) }, y = (v: number) => b.y + b.h - ((clamp(v, a.min, a.max) - a.min) / (a.max - a.min)) * b.h;
  if (o.labels) for (const v of a.list) { const base = v === 0 || (v === a.min && a.min > 0); if (look.grid && !p.mini || base) p.put({ k: 'path', d: `M${f(b.x)} ${f(y(v))}h${f(b.w)}`, stroke: base && !p.mini ? ink.axis : ink.grid, sw: 1 }); p.text(name(v), b.x - 12, y(v) + s * 0.33, { a: 'end', size: s * 0.92 }); }
  else p.put({ k: 'path', d: `M${f(b.x)} ${f(y(0))}h${f(b.w)}`, stroke: ink.axis, sw: 1 });
  return { b, y };
}
/** Names under the chart: in one line, in two, some of them or tilted, whatever fits. */
function xNames(p: Pen, names: string[], room: number, line: boolean): { below: number; draw: (x: (i: number) => number, y: number) => void } {
  const { s } = p, size = s * 0.95, n = names.length, each = (room / (line ? Math.max(1, n - 1) : n)) * 0.94, w = names.map(x => p.width(x, size)), widest = Math.max(...w); if (p.mini || names.every(x => !x)) return { below: 0, draw: () => undefined };
  const flat = (every: number) => ({ below: s * 1.9, draw: (x: (i: number) => number, y: number) => names.forEach((l, i) => { if (i % every === 0) { const at = x(i), half = w[i] / 2, right = p.env.w - 14; p.text(l, line ? clamp(at, p.box.x + half, Math.max(p.box.x + half, right - half)) : at, y + s * 1.55, { a: 'middle', size, at: { c: -1, r: p.table.ids[i] } }); } }) });
  if (widest <= each) return flat(1); const split = names.map(x => p.wrap(x, each, size, 400, 2)); if (each > s * 3 && split.every(l => l.every(q => !q.endsWith('…')))) return { below: s * 3.1, draw: (x, y) => split.forEach((l, i) => l.forEach((q, k) => p.text(q, x(i), y + s * (1.5 + k * 1.2), { a: 'middle', size, at: { c: -1, r: p.table.ids[i] } }))) };
  if (n > 13 || line) return flat(Math.ceil((widest + s) / (each / 0.94))); const long = Math.min(widest, p.box.h * 0.3 / 0.64, s * 13); return { below: long * 0.64 + s * 1.4, draw: (x, y) => names.forEach((l, i) => p.text(p.cut(l, long, size), x(i) + s * 0.3, y + s * 1.2, { a: 'end', size, turn: -40, at: { c: -1, r: p.table.ids[i] } })) };
}
function goal(p: Pen, b: Box, at: (v: number) => number, flat = false): void {
  const { goal: g, goalName } = p.look; if (g === null || p.mini) return; const q = at(g), name = `${goalName ? `${goalName} ` : ''}${p.num(g)}`, size = p.s * 0.95; p.put({ k: 'path', d: flat ? `M${f(q)} ${f(b.y)}v${f(b.h)}` : `M${f(b.x)} ${f(q)}h${f(b.w)}`, stroke: p.ink.soft, sw: 1.5, dash: [6, 4] });
  const w = p.width(name, size, 600), x = flat ? clamp(q, b.x + w / 2, b.x + b.w - w / 2) : b.x + b.w; p.put({ k: 'path', d: flat ? block(x - w / 2 - 5, b.y - size * 1.5, w + 10, size * 1.5, [4, 4, 4, 4]) : block(x - w - 8, q - size * 1.65, w + 10, size * 1.45, [4, 4, 4, 4]), fill: p.ink.paper, o: 0.85 }); p.text(name, flat ? x : x - 3, flat ? b.y - size * 0.4 : q - size * 0.55, { a: flat ? 'middle' : 'end', size, weight: 600, fill: p.ink.text });
}
const keys = (p: Pen, cols: Col[], lines: Set<number>) => cols.map((c, i) => ({ name: c.name, at: { c: c.id, r: -1 }, color: p.color({ c: c.id, r: -1 }, i), line: lines.has(c.id) }));

/** Columns, areas, lines, and columns with lines. */
export function upright(p: Pen, kind: 'column' | 'line' | 'area' | 'combo'): void {
  const { look, table: x, s, ink, mini } = p, n = x.rows.length, full = look.stack === 'full' && (kind === 'column' || kind === 'area') && x.cols.length > 1, stacked = look.stack !== 'none' && kind !== 'line' && x.cols.length > 1, cols = full ? shares(x.cols) : x.cols;
  const asLine = new Set(kind === 'line' || kind === 'area' ? cols.map(c => c.id) : kind === 'combo' ? (look.lines?.filter(i => cols.some(c => c.id === i)) ?? [cols[cols.length - 1].id]) : []), bars = cols.filter(c => !asLine.has(c.id)), lines = cols.filter(c => asLine.has(c.id)), hue = (c: Col) => p.color({ c: c.id, r: -1 }, cols.indexOf(c)), each = look.each && cols.length === 1 && !lines.length && n <= 8;
  let [lo, hi] = goalIn(p, stacked && (kind === 'column' || kind === 'area') ? range(cols, true, n) : ((a, b) => [Math.min(a[0], b[0]), Math.max(a[1], b[1])] as [number, number])(bars.length ? range(bars, stacked, n) : range(lines, false, n), lines.length ? range(lines, false, n) : range(bars, stacked, n))); if (full) [lo, hi] = [lo < 0 ? -100 : 0, 100];
  const zero = !!bars.length || kind === 'area' || look.zero || (lo >= 0 && lo < hi * 0.45), few = n * cols.length <= 14, values = !mini && (look.values ?? (kind === 'column' && few && !stacked)), bare = values && kind === 'column' && !stacked && look.goal === null && look.min === null;
  // Lines carry their name at the end when the ends sit apart; if not, a legend does it.
  const names = !mini && lines.length === cols.length && !stacked && cols.length > 1 && cols.length < 9 && look.legend && n > 1, lastOf = (c: Col) => { let i = n - 1; while (i > 0 && c.values[i] === null) i--; return i; };
  let direct = false; if (names) { const a = ticks(lo, hi, { zero, min: look.min, max: look.max }), room = p.box.h - s * 3, ends = cols.map(c => room * (1 - ((c.values[lastOf(c)] ?? 0) - a.min) / (a.max - a.min))), to = spread(ends, s * 1.35, 0, room); direct = !!to && to.every((v, i) => Math.abs(v - ends[i]) < s * 1.1); }
  if (cols.length > 1 && !direct) legend(p, keys(p, cols, kind === 'combo' ? asLine : new Set())); const right = direct ? Math.min(p.box.w * 0.28, Math.max(...cols.map(c => p.width(c.name, s, 600))) + 14) : lines.length && !bars.length && !mini ? 6 : 0; p.box = { ...p.box, w: p.box.w - right };
  if (values && !stacked) { const up = s * 1.1; p.box = { ...p.box, y: p.box.y + up, h: p.box.h - up }; }
  const guess = p.box.w - (bare ? 0 : p.width(p.tick(hi), s * 0.92) + 12), xn = xNames(p, x.rows, guess, !bars.length), { b, y } = yAxis(p, lo, hi, zero, { labels: !bare, pct: full, below: xn.below }), slot = b.w / n, cx = (i: number) => bars.length ? b.x + slot * (i + 0.5) : n === 1 ? b.x + b.w / 2 : b.x + (b.w * i) / (n - 1), base = y(clamp(0, Math.min(lo, 0), Math.max(hi, 0)));
  if (bars.length) {
    const wide = Math.min(slot * (n > 40 ? 0.86 : 0.7), stacked || bars.length === 1 ? 84 : 72 * bars.length), one = stacked ? wide : wide / bars.length, gap = one > 7 ? 2 : one > 3 ? 1 : 0, r = look.round ? Math.min(6, one / 3) : 0;
    for (let i = 0; i < n; i++) {
      const k = turn(p, i, n); let up = 0, down = 0; const pos = bars.filter(c => (c.values[i] ?? 0) > 0), neg = bars.filter(c => (c.values[i] ?? 0) < 0);
      bars.forEach((c, j) => {
        const v = c.values[i]; if (v === null || !v) return; const at: At = { c: c.id, r: x.ids[i] }, from = stacked ? (v > 0 ? up : down) : 0, to = from + v * k; if (stacked) { if (v > 0) up = to; else down = to; }
        const y0 = stacked && from ? y(from) : base, y1 = y(to), left = cx(i) - wide / 2 + (stacked ? 0 : one * j) + (stacked ? 0 : gap / 2), w = one - (stacked ? 0 : gap), top = Math.min(y0, y1), h = Math.max(0.5, Math.abs(y1 - y0) - (stacked && from ? gap : 0)), end = !stacked || (v > 0 ? pos.at(-1) === c : neg.at(-1) === c), fill = each ? p.color({ c: -1, r: x.ids[i] }, i) : look.focus?.startsWith('r') ? (look.focus === `r${x.ids[i]}` ? look.ink[`c${c.id}`] ?? ink.list[cols.indexOf(c)] : ink.rest) : (cols.length === 1 && look.ink[`r${x.ids[i]}`]) || hue(c);
        p.put({ k: 'path', d: block(left, v < 0 && stacked && from ? top + gap : top, w, h, end ? (v > 0 ? [r, r, 0, 0] : [0, 0, r, r]) : [0, 0, 0, 0]), fill, at }); p.spots.push({ ...at, x: left + w / 2, y: y1 });
        if (!values) return; const size = s * (one < s * 3 ? 0.86 : 0.95), name = full ? p.pct(v / 100) : p.num(v); if (stacked) { if (h > size * 1.5 && p.width(name, size, 600) < w - 4) p.text(name, left + w / 2, top + h / 2 + size * 0.35, { a: 'middle', size, weight: 600, fill: onFill(fill), at, o: k }); } else if (p.width(name, size, 600) < Math.max(one, slot / bars.length) + 4) p.text(name, left + w / 2, v > 0 ? y1 - size * 0.5 : y1 + size * 1.2, { a: 'middle', size, weight: 600, fill: ink.text, at, o: k });
      });
    }
  }
  const under = Array<number>(n).fill(0), over: (() => void)[] = [];
  lines.forEach(c => {
    const stack = stacked && kind === 'area', color = hue(c), pts: (Pt | null)[] = c.values.map((v, i) => v === null && !stack ? null : [cx(i), y((stack ? under[i] : 0) + (v ?? 0))]), floor: Pt[] = under.map((v, i) => [cx(i), stack ? y(v) : base]); if (stack) c.values.forEach((v, i) => { under[i] += v ?? 0; });
    // The entrance uncovers the line from left to right, cutting the last stretch where it is.
    const upto = p.grow * (n - 1), shown = (q: (Pt | null)[]) => p.grow >= 1 ? q : q.slice(0, Math.floor(upto) + 1).concat((() => { const i = Math.floor(upto), a = q[i], z = q[i + 1], k = upto - i; return a && z ? [[a[0] + (z[0] - a[0]) * k, a[1] + (z[1] - a[1]) * k] as Pt] : []; })());
    const runs: Pt[][] = [[]]; for (const q of shown(pts)) if (q) runs.at(-1)!.push(q); else if (runs.at(-1)!.length) runs.push([]);
    if (kind === 'area') { const low = shown(floor) as Pt[]; for (const run of runs) if (run.length > 1) { const under = stack ? low.slice(0, run.length) : [[run[0][0], base], [run.at(-1)![0], base]] as Pt[]; p.put({ k: 'path', d: `${line(thin(run, 600), look.smooth)}${line(thin(under, 600).reverse(), look.smooth && stack, 'L')}Z`, fill: color, o: stack ? 0.88 : cols.length > 1 ? 0.14 : 0.2, at: { c: c.id, r: -1 }, ...(stack && { stroke: ink.paper, sw: 1.5 }) }); } }
    if (!(kind === 'area' && stack)) over.push(() => { for (const run of runs) if (run.length > 1) p.put({ k: 'path', d: line(thin(run, 600), look.smooth), stroke: color, sw: mini ? 2.2 : n > 400 ? 1.6 : 2.6, at: { c: c.id, r: -1 } }); else if (run.length) p.put({ k: 'dot', x: run[0][0], y: run[0][1], r: 3, fill: color }); });
    over.push(() => { const last = lastOf(c); pts.forEach((q, i) => { if (!q || p.grow < 1 && i > upto) return; const at = { c: c.id, r: x.ids[i] }; p.spots.push({ ...at, x: q[0], y: q[1] }); const mark = !mini && !stack && (look.dots ? n < 80 : i === last && direct); if (mark || kind === 'combo' && !mini && n < 30) p.put({ k: 'dot', x: q[0], y: q[1], r: 4.4, fill: color, ring: ink.paper, sw: 2, at }); if (values && !stack && slot > s * 1.6) { const v = c.values[i]!, prev = c.values[i - 1], next = c.values[i + 1], low = (prev ?? v) > v && (next ?? v) >= v; p.text(p.num(v), q[0], q[1] + (low ? s * 1.35 : -s * 0.75), { a: 'middle', size: s * 0.9, weight: 600, fill: ink.text, at }); } }); });
  });
  over.forEach(d => d()); goal(p, b, y); xn.draw(cx, b.y + b.h);
  if (direct) { const ends = cols.map(c => y(c.values[lastOf(c)] ?? 0)), to = spread(ends, s * 1.35, b.y + s * 0.3, b.y + b.h) ?? ends; cols.forEach((c, i) => p.text(p.cut(c.name, right - 10, s, 600), b.x + b.w + 12, to[i] + s * 0.35, { weight: 600, fill: look.focus && look.focus !== `c${c.id}` ? ink.soft : ink.text, at: { c: c.id, r: -1 }, o: ease(p.grow * 3 - 2) })); cols.forEach((c, i) => { if (p.grow >= 1) p.put({ k: 'path', d: `M${f(b.x + b.w + 5)} ${f(ends[i])}L${f(b.x + b.w + 10)} ${f(to[i])}`, stroke: hue(c), sw: 1.4 }); }); }
}

/** Horizontal bars, the kind for long names and rankings. */
export function sideways(p: Pen): void {
  const { look, table: x, s, ink, mini } = p, full = look.stack === 'full' && x.cols.length > 1, stacked = look.stack !== 'none' && x.cols.length > 1, cols = full ? shares(x.cols) : x.cols, n = x.rows.length, each = look.each && cols.length === 1 && n <= 8; if (cols.length > 1) legend(p, keys(p, cols, new Set()));
  let [lo, hi] = goalIn(p, range(cols, stacked, n)); if (full) [lo, hi] = [lo < 0 ? -100 : 0, 100]; const values = !mini && (look.values ?? (!stacked && n * cols.length <= 40)), size = Math.min(s, (p.box.h / n) * 0.62), names = x.rows.some(Boolean) && !mini, side = names ? Math.min(p.box.w * 0.36, Math.max(...x.rows.map(r => p.width(r, size))) + 12) : 0, bare = values && !stacked || mini, foot = bare ? 0 : s * 1.8, a = ticks(lo, hi, { zero: true, min: look.min, max: look.max, count: clamp(p.box.w / (s * 7), 3, 6) });
  const label = (v: number) => full ? p.pct(v / 100) : p.num(v), over = values && !stacked ? Math.max(...cols.flatMap(c => c.values.map(v => v === null ? 0 : p.width(label(v), size, 600)))) + 10 : 0, tail = lo < 0 ? over : 0, head = look.goal !== null && !mini ? s * 1.7 : 0, b = { x: p.box.x + side + tail, y: p.box.y + head, w: p.box.w - side - over - tail, h: p.box.h - foot - head }, X = (v: number) => b.x + ((clamp(v, bare ? Math.min(lo, 0) : a.min, bare ? Math.max(hi, 0) : a.max) - (bare ? Math.min(lo, 0) : a.min)) / ((bare ? Math.max(hi, 0) : a.max) - (bare ? Math.min(lo, 0) : a.min) || 1)) * b.w;
  if (!bare) for (const v of a.list) { if (look.grid || v === 0) p.put({ k: 'path', d: `M${f(X(v))} ${f(b.y)}v${f(b.h)}`, stroke: v === 0 ? ink.axis : ink.grid, sw: 1 }); p.text(full ? p.pct(v / 100) : p.tick(v), X(v), b.y + b.h + s * 1.4, { a: 'middle', size: s * 0.92 }); }
  const slot = b.h / n, tall = Math.min(slot * (n > 40 ? 0.86 : 0.72), stacked || cols.length === 1 ? 46 : 34 * cols.length), one = stacked ? tall : tall / cols.length, gap = one > 7 ? 2 : one > 3 ? 1 : 0, r = look.round ? Math.min(6, one / 3) : 0;
  for (let i = 0; i < n; i++) {
    const cy = b.y + slot * (i + 0.5), k = turn(p, i, n); let up = 0, down = 0; if (names && (slot > size * 0.9 || i % Math.ceil(size / slot) === 0)) { const l = slot > size * 2.6 ? p.wrap(x.rows[i], side - 12, size, 400, 2) : [p.cut(x.rows[i], side - 12, size)]; l.forEach((q, j) => p.text(q, p.box.x, cy + size * (0.35 + (j - (l.length - 1) / 2) * 1.2), { size, fill: ink.text, at: { c: -1, r: x.ids[i] } })); }
    const pos = cols.filter(c => (c.values[i] ?? 0) > 0), neg = cols.filter(c => (c.values[i] ?? 0) < 0);
    cols.forEach((c, j) => {
      const v = c.values[i]; if (v === null || !v) return; const at = { c: c.id, r: x.ids[i] }, from = stacked ? (v > 0 ? up : down) : 0, to = from + v * k; if (stacked) { if (v > 0) up = to; else down = to; } const x0 = X(from), x1 = X(to), left = Math.min(x0, x1) + (stacked && from && v > 0 ? gap : 0), w = Math.max(0.5, Math.abs(x1 - x0) - (stacked && from ? gap : 0)), top = cy - tall / 2 + (stacked ? 0 : one * j + gap / 2), h = one - (stacked ? 0 : gap), end = !stacked || (v > 0 ? pos.at(-1) === c : neg.at(-1) === c);
      const fill = each ? p.color({ c: -1, r: x.ids[i] }, i) : look.focus?.startsWith('r') ? (look.focus === `r${x.ids[i]}` ? look.ink[`c${c.id}`] ?? ink.list[j] : ink.rest) : (cols.length === 1 && look.ink[`r${x.ids[i]}`]) || p.color({ c: c.id, r: -1 }, j); p.put({ k: 'path', d: block(left, top, w, h, end ? (v > 0 ? [0, r, r, 0] : [r, 0, 0, r]) : [0, 0, 0, 0]), fill, at }); p.spots.push({ ...at, x: x1, y: top + h / 2 });
      if (!values) return; const z = Math.min(size, one * 0.95), name = label(v); if (z < 6) return; if (stacked) { if (p.width(name, z, 600) < w - 8) p.text(name, left + w / 2, top + h / 2 + z * 0.35, { a: 'middle', size: z, weight: 600, fill: onFill(fill), at, o: k }); } else p.text(name, x1 + (v > 0 ? 7 : -7), top + h / 2 + z * 0.35, { a: v > 0 ? 'start' : 'end', size: z, weight: 600, fill: ink.text, at, o: k });
    });
  }
  if (lo < 0 || mini) p.put({ k: 'path', d: `M${f(X(0))} ${f(b.y)}v${f(b.h)}`, stroke: ink.axis, sw: 1 }); goal(p, b, X, true);
}

/** Steps that add up: what goes in, what goes out and what is left. */
export function waterfall(p: Pen): void {
  const { look, table: x, s, ink, mini } = p, c = x.cols[0], list = c.values.map((v, i) => ({ name: x.rows[i], v: v ?? 0, id: x.ids[i], end: false })); if (look.total) list.push({ name: p.env.words.total, v: list.reduce((n, l) => n + l.v, 0), id: 0, end: true });
  let run = 0; const steps = list.map(l => { const from = l.end ? 0 : run, to = l.end ? l.v : run + l.v; run = to; return { ...l, from, to }; }), lo = Math.min(0, ...steps.map(q => q.to)), hi = Math.max(0, ...steps.map(q => q.to)), values = !mini && (look.values ?? steps.length <= 16); if (values) p.box = { ...p.box, y: p.box.y + s * 1.1, h: p.box.h - s * 1.1 };
  const n = steps.length, ids = x.ids; x.ids = steps.map(q => q.id); const xn = xNames(p, steps.map(q => q.name), p.box.w * 0.94, false), { b, y } = yAxis(p, lo, hi, true, { labels: !values, below: xn.below }), slot = b.w / n, w = Math.min(slot * 0.7, 84), r = look.round ? Math.min(6, w / 3) : 0, cx = (i: number) => b.x + slot * (i + 0.5);
  steps.forEach((q, i) => {
    const k = turn(p, i, n), to = q.from + (q.to - q.from) * k, top = Math.min(y(q.from), y(to)), h = Math.max(1.5, Math.abs(y(to) - y(q.from))), at = { c: c.id, r: q.end ? -2 : q.id }, key = q.end ? 'total' : q.v >= 0 ? 'up' : 'down', fill = look.ink[`r${q.id}`] && !q.end ? look.ink[`r${q.id}`] : look.focus && look.focus !== `r${q.id}` ? ink.rest : look.ink[key] ?? (q.end ? ink.soft : ink.list[q.v >= 0 ? 0 : 1]);
    p.put({ k: 'path', d: block(cx(i) - w / 2, top, w, h, [r, r, r, r]), fill, at }); p.spots.push({ ...at, x: cx(i), y: y(to) }); if (i < n - 1 && !mini) p.put({ k: 'path', d: `M${f(cx(i) + w / 2 + 2)} ${f(y(q.to))}H${f(cx(i + 1) - w / 2 - 2)}`, stroke: ink.axis, sw: 1, o: k });
    if (values) { const name = !q.end && q.v > 0 ? `+${p.num(q.v)}` : p.num(q.v), size = s * 0.95; if (p.width(name, size, 600) < slot + 4) p.text(name, cx(i), q.v >= 0 ? top - size * 0.5 : top + h + size * 1.2, { a: 'middle', size, weight: 600, fill: ink.text, at, o: k }); }
  });
  xn.draw(cx, b.y + b.h); x.ids = ids;
}
