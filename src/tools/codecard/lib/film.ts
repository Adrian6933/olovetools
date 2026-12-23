import type { Bit, Block, Doc } from '../types';

const ease = (k: number) => k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, clamp = (k: number) => Math.max(0, Math.min(1, k)), mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Pairs the pieces that two versions share, in order, keeping as many letters as it can. */
export function pairs(a: Bit[], b: Bit[]): Array<[number, number]> {
  const out: Array<[number, number]> = [], same = (i: number, j: number) => a[i].s === b[j].s && !a[i].veil === !b[j].veil; let s = 0, ea = a.length, eb = b.length; while (s < ea && s < eb && same(s, s)) { out.push([s, s]); s++; } const tail: Array<[number, number]> = []; while (ea > s && eb > s && same(ea - 1, eb - 1)) tail.unshift([--ea, --eb]);
  const n = ea - s, m = eb - s; if (n && m && n * m < 4e6) { const W = m + 1, T = new Uint32Array((n + 1) * W); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i * W + j] = Math.max(T[(i + 1) * W + j], T[i * W + j + 1], same(s + i, s + j) ? T[(i + 1) * W + j + 1] + a[s + i].s.length * 2 - 1 : 0); for (let i = 0, j = 0; i < n && j < m;) { if (same(s + i, s + j) && T[i * W + j] === T[(i + 1) * W + j + 1] + a[s + i].s.length * 2 - 1) out.push([s + i++, s + j++]); else if (T[(i + 1) * W + j] >= T[i * W + j + 1]) i++; else j++; } }
  return [...out, ...tail];
}
export interface Move { a: Block; b: Block; kept: Array<[number, number]>; gone: number[]; born: number[] }
export function plan(a: Block, b: Block): Move { const kept = pairs(a.bits, b.bits), ka = new Set(kept.map(p => p[0])), kb = new Set(kept.map(p => p[1])); return { a, b, kept, gone: a.bits.map((_, i) => i).filter(i => !ka.has(i)), born: b.bits.map((_, i) => i).filter(i => !kb.has(i)) }; }
/** First what goes away, then what moves, and last what appears. */
export function between(m: Move, k: number): Block {
  const { a, b } = m, out = clamp(1 - k / 0.3), go = ease(clamp((k - 0.2) / 0.55)), into = clamp((k - 0.68) / 0.32), lines = (n: Block['nums'], o: number) => n.map(x => ({ ...x, o }));
  const bits = [...m.gone.map(i => ({ ...a.bits[i], o: out })), ...m.kept.map(([i, j]) => { const p = a.bits[i], q = b.bits[j]; return { ...(k < 0.5 ? p : q), x: mix(p.x, q.x, go), y: mix(p.y, q.y, go) }; }), ...m.born.map(i => ({ ...b.bits[i], o: into }))].filter(x => x.o !== 0), more = b.nums.length >= a.nums.length ? b : a, less = more === b ? a : b;
  return { w: mix(a.w, b.w, go), h: mix(a.h, b.h, go), bits, bands: [...a.bands.map(x => ({ ...x, o: out })), ...b.bands.map(x => ({ ...x, o: into }))].filter(x => x.o > 0), nums: [...lines(less.nums, 1), ...lines(more.nums.slice(less.nums.length), more === b ? into : out)], dim: k < 0.5 ? a.dim && out > 0 : b.dim && into > 0 };
}

/** The code as it is being typed: `k` goes from nothing to all of it. */
export function typed(b: Block, k: number, wink = false): Block {
  const total = b.bits.reduce((n, x) => n + [...x.s].length, 0); let left = Math.round(total * clamp(k)); const bits: Bit[] = []; let caret = { x: 0, y: b.nums[0]?.y ?? 0 };
  for (const x of b.bits) { if (left <= 0) break; const c = [...x.s], n = Math.min(c.length, left), w = (x.w * n) / c.length; bits.push(n === c.length ? x : { ...x, s: c.slice(0, n).join(''), w }); caret = { x: x.x + w + 1, y: x.y }; left -= n; } return { ...b, bits, bands: k >= 1 ? b.bands : [], dim: k >= 1 && b.dim, ...(!wink && { caret }) };
}

export interface Film { total: number; at: (sec: number) => Block }
export const MOVE = 1.1;
/** One step is typed. With several, each one turns into the next. */
export function film(d: Doc, blocks: Block[]): Film {
  if (blocks.length < 2) { const b = blocks[0], n = b.bits.reduce((s, x) => s + x.s.length, 0), write = Math.max(1.5, Math.min(14, n / 28)), stay = Math.max(1, d.hold); return { total: write + stay, at: s => typed(b, s / write, s > write && Math.floor((s - write) * 2) % 2 === 1) }; }
  const moves = blocks.slice(1).map((b, i) => plan(blocks[i], b)), each = d.hold + MOVE; return { total: moves.length * each + d.hold + 0.6, at: s => { const i = Math.floor(s / each); if (i >= moves.length) return blocks[blocks.length - 1]; const q = s - i * each; return q < d.hold ? blocks[i] : between(moves[i], (q - d.hold) / MOVE); } };
}
