import { LINE, type End, type Item, type Rect, type Spot } from './types';

export type Finder = (id: string) => Item | undefined;
export const newId = (): string => Math.random().toString(36).slice(2, 10);
export const center = (r: Rect): Spot => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
export const holds = (r: Rect, p: Spot, slack = 0): boolean => p.x >= r.x - slack && p.y >= r.y - slack && p.x <= r.x + r.w + slack && p.y <= r.y + r.h + slack;
export const meets = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
export const between = (a: Spot, b: Spot): Rect => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });
export function around(list: Rect[]): Rect {
  if (!list.length) return { x: 0, y: 0, w: 0, h: 0 };
  const x = Math.min(...list.map(r => r.x)), y = Math.min(...list.map(r => r.y));
  return { x, y, w: Math.max(...list.map(r => r.x + r.w)) - x, h: Math.max(...list.map(r => r.y + r.h)) - y };
}
export const grown = (r: Rect, by: number): Rect => ({ x: r.x - by, y: r.y - by, w: r.w + by * 2, h: r.h + by * 2 });

const GAP = 6;
type Dir = [number, number];
export interface Path { d: string; pts: Spot[]; a: Spot; b: Spot; /** Direction the line arrives with at each end. */ da: Dir; db: Dir; mid: Spot }

/** Where the ray from the middle of an item towards `to` leaves its outline. */
function leave(i: Item, to: Spot): Spot {
  const c = center(i), dx = to.x - c.x, dy = to.y - c.y, a = i.w / 2 + GAP, b = i.h / 2 + GAP;
  if (!dx && !dy) return c;
  const k = i.kind === 'oval' ? 1 / Math.hypot(dx / a, dy / b) : i.kind === 'diamond' ? 1 / (Math.abs(dx) / a + Math.abs(dy) / b) : Math.min(a / Math.abs(dx || 1e-9), b / Math.abs(dy || 1e-9));
  return { x: c.x + dx * Math.min(k, 1), y: c.y + dy * Math.min(k, 1) };
}
const n = (v: number) => Math.round(v * 100) / 100;
export const bent = (points: Spot[], radius: number): string => points.map((p, i) => {
  if (!i) return `M${n(p.x)} ${n(p.y)}`;
  const q = points[i + 1], o = points[i - 1];
  if (!q) return `L${n(p.x)} ${n(p.y)}`;
  const la = Math.hypot(p.x - o.x, p.y - o.y), lb = Math.hypot(q.x - p.x, q.y - p.y), r = Math.min(radius, la / 2, lb / 2);
  if (r < 0.5) return `L${n(p.x)} ${n(p.y)}`;
  return `L${n(p.x + ((o.x - p.x) / la) * r)} ${n(p.y + ((o.y - p.y) / la) * r)}Q${n(p.x)} ${n(p.y)} ${n(p.x + ((q.x - p.x) / lb) * r)} ${n(p.y + ((q.y - p.y) / lb) * r)}`;
}).join('');

/** The way an arrow goes, following the items it is stuck to. */
export function route(arrow: Item, find: Finder): Path {
  const from: End = arrow.from ?? { x: arrow.x, y: arrow.y }, to: End = arrow.to ?? { x: arrow.x + arrow.w, y: arrow.y + arrow.h };
  const A = from.on ? find(from.on) : undefined, B = to.on ? find(to.on) : undefined, ca = A ? center(A) : from, cb = B ? center(B) : to;
  if (arrow.route === 'straight' || (!A && !B && arrow.route !== 'elbow')) {
    const a = A ? leave(A, cb) : { x: from.x, y: from.y }, b = B ? leave(B, ca) : { x: to.x, y: to.y }, l = Math.hypot(b.x - a.x, b.y - a.y) || 1, v: Dir = [(b.x - a.x) / l, (b.y - a.y) / l];
    return { d: `M${n(a.x)} ${n(a.y)}L${n(b.x)} ${n(b.y)}`, pts: [a, b], a, b, da: [-v[0], -v[1]], db: v, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  }
  const dx = cb.x - ca.x, dy = cb.y - ca.y, wide = Math.abs(dx) - ((A?.w ?? 0) + (B?.w ?? 0)) / 2 >= Math.abs(dy) - ((A?.h ?? 0) + (B?.h ?? 0)) / 2, sx = Math.sign(dx) || 1, sy = Math.sign(dy) || 1;
  const door = (c: Spot, i: Item | undefined, way: 1 | -1): Spot => !i ? { x: c.x, y: c.y } : wide ? { x: c.x + way * sx * (i.w / 2 + GAP), y: c.y } : { x: c.x, y: c.y + way * sy * (i.h / 2 + GAP) };
  const a = door(ca, A, 1), b = door(cb, B, -1), out: Dir = wide ? [sx, 0] : [0, sy], da: Dir = [-out[0], -out[1]];
  if (arrow.route === 'elbow') {
    // A decision goes out by its side and comes into the next step from above or below.
    if (A?.kind === 'diamond' && B && Math.abs(dx) > (A.w + B.w) / 2 && Math.abs(dy) > B.h / 2 + 24) {
      const s = { x: ca.x + sx * (A.w / 2 + GAP), y: ca.y }, e = { x: cb.x, y: cb.y - sy * (B.h / 2 + GAP) }, turn = { x: e.x, y: s.y };
      return { d: bent([s, turn, e], 14), pts: [s, turn, e], a: s, b: e, da: [-sx, 0], db: [0, sy], mid: { x: (s.x + turn.x) / 2, y: s.y } };
    }
    const m = wide ? (a.x + b.x) / 2 : (a.y + b.y) / 2, pts = wide ? [a, { x: m, y: a.y }, { x: m, y: b.y }, b] : [a, { x: a.x, y: m }, { x: b.x, y: m }, b];
    return { d: bent(pts, 14), pts, a, b, da, db: out, mid: { x: (pts[1].x + pts[2].x) / 2, y: (pts[1].y + pts[2].y) / 2 } };
  }
  const k = Math.min(180, Math.max(24, Math.hypot(b.x - a.x, b.y - a.y) * 0.45)), c = { x: a.x + out[0] * k, y: a.y + out[1] * k }, e = { x: b.x - out[0] * k, y: b.y - out[1] * k };
  const at = (t: number): Spot => { const u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return { x: w[0] * a.x + w[1] * c.x + w[2] * e.x + w[3] * b.x, y: w[0] * a.y + w[1] * c.y + w[2] * e.y + w[3] * b.y }; };
  return { d: `M${n(a.x)} ${n(a.y)}C${n(c.x)} ${n(c.y)} ${n(e.x)} ${n(e.y)} ${n(b.x)} ${n(b.y)}`, pts: Array.from({ length: 21 }, (_, i) => at(i / 20)), a, b, da, db: out, mid: at(0.5) };
}

/** The rectangle an item takes up, arrows included. */
export const boxOf = (i: Item, find: Finder): Rect => { if (i.kind !== 'arrow') return i; const p = route(i, find).pts; return around(p.map(q => ({ ...q, w: 0, h: 0 }))); };

function toSegment(p: Spot, a: Spot, b: Spot): number {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0;
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}
const nearLine = (p: Spot, pts: Spot[], slack: number) => pts.length === 1 ? Math.hypot(p.x - pts[0].x, p.y - pts[0].y) <= slack : pts.some((q, i) => i > 0 && toSegment(p, pts[i - 1], q) <= slack);
export const penSpots = (i: Item): Spot[] => { const out: Spot[] = []; for (let k = 0; k + 2 < (i.pts?.length ?? 0); k += 3) out.push({ x: i.x + i.pts![k], y: i.y + i.pts![k + 1] }); return out; };

/** Touched for good, or only through an empty inside. */
export function touch(i: Item, p: Spot, slack: number, find: Finder): 'yes' | 'inside' | 'no' {
  if (i.kind === 'arrow') return nearLine(p, route(i, find).pts, slack + LINE[i.size]) ? 'yes' : 'no';
  if (!holds(i, p, slack)) return 'no';
  if (i.kind === 'pen') return nearLine(p, penSpots(i), slack + LINE[i.size] * (i.marker ? 4 : 1)) ? 'yes' : 'no';
  if (i.kind === 'frame') return holds({ x: i.x, y: i.y - 30, w: i.w, h: 30 }, p) || !holds(grown(i, -slack), p) ? 'yes' : 'no';
  if (i.kind === 'oval' || i.kind === 'diamond') {
    const c = center(i), u = Math.abs(p.x - c.x) / (i.w / 2 + slack), v = Math.abs(p.y - c.y) / (i.h / 2 + slack);
    if ((i.kind === 'oval' ? u * u + v * v : u + v) > 1) return 'no';
  }
  return i.fill === 'none' && !i.text && holds(grown(i, -slack * 1.5), p) ? 'inside' : 'yes';
}

/** The item under a point. An empty shape does not hide what it surrounds. */
export function pick(items: Item[], p: Spot, slack: number, find: Finder): Item | undefined {
  let hollow: Item | undefined;
  for (let k = items.length - 1; k >= 0; k--) {
    const i = items[k], hit = i.kind === 'frame' && holds({ x: i.x, y: i.y - 30, w: i.w, h: 30 }, p) ? 'yes' : touch(i, p, slack, find);
    if (hit === 'inside' && (!hollow || i.w * i.h < hollow.w * hollow.h)) hollow = i;
    if (hit === 'yes') return hollow && hollow.w * hollow.h < i.w * i.h ? hollow : i;
  }
  return hollow;
}
/** What an arrow can stick to. */
export const sticky = (items: Item[], p: Spot, slack: number): Item | undefined => { const all = items.filter(i => i.kind !== 'arrow' && i.kind !== 'pen' && i.kind !== 'frame' && holds(i, p, slack)); return all.reduce<Item | undefined>((best, i) => (!best || i.w * i.h <= best.w * best.h ? i : best), undefined); };

/** Items whose middle is inside a frame travel with it. */
export function withInside(ids: Set<string>, items: Item[], find: Finder): Set<string> {
  const frames = items.filter(i => i.kind === 'frame' && ids.has(i.id));
  if (!frames.length) return ids;
  const out = new Set(ids);
  for (const i of items) if (i.kind !== 'frame' && frames.some(f => holds(f, center(boxOf(i, find))))) out.add(i.id);
  return out;
}

export const moved = (i: Item, dx: number, dy: number): Item => ({ ...i, x: i.x + dx, y: i.y + dy, ...(i.from && { from: i.from.on ? i.from : { x: i.from.x + dx, y: i.from.y + dy } }), ...(i.to && { to: i.to.on ? i.to : { x: i.to.x + dx, y: i.to.y + dy } }) });

/** Stretches an item the way the rectangle around the selection was stretched. */
export function stretched(i: Item, a: Rect, b: Rect): Item {
  const kx = a.w ? b.w / a.w : 1, ky = a.h ? b.h / a.h : 1, X = (v: number) => b.x + (v - a.x) * kx, Y = (v: number) => b.y + (v - a.y) * ky, end = (e?: End) => e && (e.on ? e : { x: X(e.x), y: Y(e.y) });
  return { ...i, x: X(i.x), y: Y(i.y), w: i.w * kx, h: i.h * ky, ...(i.pts && { pts: i.pts.map((v, k) => (k % 3 === 0 ? v * kx : k % 3 === 1 ? v * ky : v)) }), ...(i.from && { from: end(i.from) }), ...(i.to && { to: end(i.to) }), ...(i.kind === 'text' && { px: (i.px ?? 22) * ky }) };
}

export interface Guide { x?: number; y?: number; a: number; b: number }
/** Sticks a moving rectangle to the edges and middles of what is around. */
export function align(r: Rect, others: Rect[], reach: number): { dx: number; dy: number; guides: Guide[] } {
  const best = (mine: number[], theirs: (o: Rect) => number[]) => {
    let d = Infinity, at = 0, who: Rect | null = null;
    for (const o of others) for (const t of theirs(o)) for (const m of mine) if (Math.abs(t - m) < Math.abs(d)) { d = t - m; at = t; who = o; }
    return Math.abs(d) <= reach && who ? { d, at, who } : null;
  };
  const x = best([r.x, r.x + r.w / 2, r.x + r.w], o => [o.x, o.x + o.w / 2, o.x + o.w]), y = best([r.y, r.y + r.h / 2, r.y + r.h], o => [o.y, o.y + o.h / 2, o.y + o.h]), guides: Guide[] = [];
  if (x) guides.push({ x: x.at, a: Math.min(r.y, x.who.y), b: Math.max(r.y + r.h, x.who.y + x.who.h) });
  if (y) guides.push({ y: y.at, a: Math.min(r.x, y.who.x), b: Math.max(r.x + r.w, y.who.x + y.who.w) });
  return { dx: x?.d ?? 0, dy: y?.d ?? 0, guides };
}

/** Rows of similar height in the order they are read. */
export function rows<T extends Rect>(list: T[]): T[][] {
  const out: T[][] = [];
  for (const i of [...list].sort((a, b) => a.y - b.y)) { const row = out.at(-1); if (row && i.y < row[0].y + row[0].h * 0.6) row.push(i); else out.push([i]); }
  return out.map(r => r.sort((a, b) => a.x - b.x));
}
/** Puts loose items in a tidy grid that starts where they started. */
export function tidy(list: Item[], gap = 24): Item[] {
  if (list.length < 2) return list;
  const all = around(list), order = rows(list).flat(), w = Math.max(...list.map(i => i.w)), h = Math.max(...list.map(i => i.h)), cols = Math.max(1, Math.min(list.length, Math.round(all.w > all.h * 3 ? list.length : Math.sqrt((list.length * h) / w * (all.w / Math.max(1, all.h) > 1 ? 1.6 : 1)))));
  return order.map((i, k) => moved(i, all.x + (k % cols) * (w + gap) - i.x, all.y + Math.floor(k / cols) * (h + gap) - i.y));
}
