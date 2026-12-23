import type { At } from '../../types';
import { onFill } from '../palettes';
import { ease, f, legend, line, spread, ticks, type Pen, type Pt } from './base';

/** The rows of the first column as parts of a whole. From the eighth on they go together, because nobody can tell nine colours apart. */
export function parts(p: Pen, most = 8): { name: string; v: number; at: At; color: string }[] {
  const { table: x, ink, look } = p, c = x.cols[0], all = c.values.map((v, i) => ({ name: x.rows[i], v: Math.max(0, v ?? 0), at: { c: c.id, r: x.ids[i] } as At, slot: i })).filter(q => q.v > 0), big = all.length > most ? new Set([...all].sort((a, b) => b.v - a.v).slice(0, most - 1)) : null, kept = big ? all.filter(q => big.has(q)) : all;
  const out = kept.map((q, i) => ({ name: q.name, v: q.v, at: q.at, color: p.color({ c: -1, r: q.at.r }, i) })); if (big) out.push({ name: p.env.words.other, v: all.filter(q => !big.has(q)).reduce((n, q) => n + q.v, 0), at: { c: c.id, r: -2 }, color: look.focus ? ink.rest : ink.soft }); return out;
}
const slice = (x: number, y: number, r0: number, r1: number, a: number, b: number): string => {
  if (b - a >= Math.PI * 2 - 1e-4) return `M${f(x + r1)} ${f(y)}A${f(r1)} ${f(r1)} 0 1 1 ${f(x - r1)} ${f(y)}A${f(r1)} ${f(r1)} 0 1 1 ${f(x + r1)} ${f(y)}Z${r0 ? `M${f(x + r0)} ${f(y)}A${f(r0)} ${f(r0)} 0 1 0 ${f(x - r0)} ${f(y)}A${f(r0)} ${f(r0)} 0 1 0 ${f(x + r0)} ${f(y)}Z` : ''}`;
  const big = b - a > Math.PI ? 1 : 0, q = (r: number, k: number) => `${f(x + Math.cos(k) * r)} ${f(y + Math.sin(k) * r)}`; return `M${q(r1, a)}A${f(r1)} ${f(r1)} 0 ${big} 1 ${q(r1, b)}L${r0 ? `${q(r0, b)}A${f(r0)} ${f(r0)} 0 ${big} 0 ${q(r0, a)}` : `${f(x)} ${f(y)}`}Z`;
};

export function pie(p: Pen, hole: boolean): void {
  const { s, ink, mini, look } = p, list = parts(p), all = list.reduce((n, q) => n + q.v, 0); if (!all) return; const out = look.values !== false, say = (q: { v: number }) => p.pct(q.v / all);
  // Names go around the pie when there is width for them; if not, in a list above it.
  let b = p.box, room = mini ? 0 : Math.max(...list.map(q => Math.min(p.width(q.name, s, 600), b.w * 0.26))) + 26, R = Math.min(b.h / 2 - (mini ? 0 : s * 0.6), b.w / 2 - room); const around = !mini && look.legend && R > b.h * 0.27 && R > s * 5; if (!around) { legend(p, list); b = p.box; room = 0; R = Math.min(b.h, b.w) / 2; }
  const x = b.x + b.w / 2, y = b.y + b.h / 2, r0 = hole ? R * 0.62 : 0, whole = Math.PI * 2 * ease(p.grow), marks: { q: (typeof list)[number]; m: number }[] = []; let a = -Math.PI / 2;
  for (const q of list) { const z = a + (q.v / all) * whole; p.put({ k: 'path', d: slice(x, y, r0, R, a, z), fill: q.color, ...(list.length > 1 && { stroke: ink.paper, sw: mini ? 1 : 2 }), at: q.at }); const m = (a + z) / 2; marks.push({ q, m }); p.spots.push({ ...q.at, x: x + Math.cos(m) * (R + r0) / 2, y: y + Math.sin(m) * (R + r0) / 2 }); a = z; }
  if (mini) return; const late = ease(p.grow * 3 - 2);
  for (const side of [1, -1]) {
    if (!around) break; const mine = marks.filter(k => (Math.cos(k.m) >= 0 ? 1 : -1) === side), gap = s * (out ? 2.5 : 1.5), to = spread(mine.map(k => y + Math.sin(k.m) * (R + 12)), gap, b.y + s * 0.8, b.y + b.h - s * 1.2); if (!to) continue;
    mine.forEach(({ q, m }, i) => { const ex = x + Math.cos(m) * (R + 5), ey = y + Math.sin(m) * (R + 5), near = Math.min(...(out ? [-1, 0, 1.3] : [-0.8, 0.4]).map(k => Math.abs(to[i] + s * k - y))), tx = x + side * Math.max(Math.abs(Math.cos(m)) * (R + 14), near < R + 8 ? Math.sqrt((R + 8) ** 2 - near ** 2) : 0) + side * 4, tiny = p.cut(q.name, room - 14, s, 600); p.put({ k: 'path', d: `M${f(ex)} ${f(ey)}L${f(tx)} ${f(to[i])}`, stroke: ink.axis, sw: 1, o: late }); p.text(tiny, tx + side * 6, to[i] + s * (out ? -0.1 : 0.35), { a: side > 0 ? 'start' : 'end', weight: 600, fill: ink.text, at: q.at, o: late }); if (out) p.text(say(q), tx + side * 6, to[i] + s * 1.12, { a: side > 0 ? 'start' : 'end', at: q.at, o: late }); });
  }
  if (!around && out) for (const { q, m } of marks) if (q.v / all > 0.06) { const r = hole ? (R + r0) / 2 : R * 0.68; p.text(say(q), x + Math.cos(m) * r, y + Math.sin(m) * r + s * 0.35, { a: 'middle', weight: 700, fill: onFill(q.color), at: q.at, o: late }); }
  if (hole) { const one = look.focus ? list.find(q => `r${q.at.r}` === look.focus) : undefined, big = Math.min(r0 * 0.42, s * 3.4), name = one ? say(one) : p.num(all), k = Math.min(1, (r0 * 1.7) / p.width(name, big, 700)); p.text(name, x, y + big * k * 0.28, { a: 'middle', size: big * k, weight: 700, fill: ink.text }); p.text(p.cut(one ? one.name : p.table.cols[0].name, r0 * 1.4), x, y + big * k * 0.28 + s * 1.5, { a: 'middle' }); }
}

export function radar(p: Pen): void {
  const { s, ink, mini, look, table: x } = p, n = x.rows.length; if (x.cols.length > 1) legend(p, x.cols.map((c, i) => ({ name: c.name, at: { c: c.id, r: -1 }, color: p.color({ c: c.id, r: -1 }, i) })));
  const b = p.box, side = mini ? 0 : Math.min(b.w * 0.24, Math.max(...x.rows.map(r => p.width(r)))) + 14, R = Math.min(b.h / 2 - (mini ? 0 : s * 2), b.w / 2 - side), cx = b.x + b.w / 2, cy = b.y + b.h / 2 + (mini ? 0 : s * 0.3), sc = ticks(0, Math.max(...x.cols.flatMap(c => c.values.map(v => v ?? 0))), { zero: true, max: look.max, count: 4 }), at = (i: number, v: number): Pt => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2, r = (Math.min(v, sc.max) / sc.max) * R; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }, ring = (v: number) => line(x.rows.map((_, i) => at(i, v)), false) + 'Z';
  for (const v of sc.list) if (v > 0 && (look.grid || v === sc.list.at(-1))) p.put({ k: 'path', d: ring(v), stroke: ink.grid, sw: 1 }); x.rows.forEach((name, i) => { const e = at(i, sc.max), far = 1 + 14 / R, l: Pt = [cx + (e[0] - cx) * far, cy + (e[1] - cy) * far], dx = e[0] - cx, a = Math.abs(dx) < 4 ? 'middle' : dx > 0 ? 'start' : 'end'; p.put({ k: 'path', d: `M${f(cx)} ${f(cy)}L${f(e[0])} ${f(e[1])}`, stroke: ink.grid, sw: 1 }); p.text(p.cut(name, a === 'middle' ? b.w * 0.5 : side - 8), l[0], l[1] + (a === 'middle' ? (e[1] < cy ? -2 : s) : s * 0.35), { a, fill: ink.text, at: { c: -1, r: x.ids[i] } }); });
  if (!mini) for (const v of sc.list.slice(0, -1)) if (v > 0) p.text(p.tick(v), cx + 5, cy - (v / sc.max) * R + s * 0.95, { size: s * 0.78 });
  const k = ease(p.grow); x.cols.forEach((c, j) => { const color = p.color({ c: c.id, r: -1 }, j), pts = c.values.map((v, i) => at(i, (v ?? 0) * k)); p.put({ k: 'path', d: line(pts, false) + 'Z', fill: color, o: 0.13, at: { c: c.id, r: -1 } }); p.put({ k: 'path', d: line(pts, false) + 'Z', stroke: color, sw: 2.4, at: { c: c.id, r: -1 } }); pts.forEach((q, i) => { const here = { c: c.id, r: x.ids[i] }; p.spots.push({ ...here, x: q[0], y: q[1] }); if (!mini) p.put({ k: 'dot', x: q[0], y: q[1], r: 4, fill: color, ring: ink.paper, sw: 2, at: here }); if (!mini && look.values) p.text(p.num(c.values[i] ?? 0), q[0], q[1] - s * 0.7, { a: 'middle', size: s * 0.88, weight: 600, fill: ink.text, at: here }); }); });
}
