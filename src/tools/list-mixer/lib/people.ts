import { splitText } from './parse';
import { makeRng, shuffleInPlace } from './rng';
import { guess } from './tidy';

export interface Entry { name: string; weight: number }
/** One name per line or separated by commas. "Ana x3" has three chances. */
export function entries(text: string): Entry[] {
  return splitText(text, guess(text)).items.map(x => x.trim()).filter(Boolean).map(x => { const m = /^(.*\S)\s*[x×*]\s*(\d{1,3})$/i.exec(x); return m && +m[2] > 0 ? { name: m[1], weight: +m[2] } : { name: x, weight: 1 }; });
}
export const mixed = <T,>(list: T[]): T[] => { const at = list.map((_, i) => String(i)); shuffleInPlace(at, makeRng('')); return at.map(i => list[+i]); };
/** Index of the winner, fair to the weights. */
export function pick(list: Entry[]): number { let n = makeRng('').int(list.reduce((s, e) => s + e.weight, 0)); for (let i = 0; i < list.length; i++) { n -= list[i].weight; if (n < 0) return i; } return list.length - 1; }
/** Teams whose sizes differ by one at most. */
export function teams(names: string[], count: number): string[][] { const n = Math.max(1, Math.min(count, names.length)), out: string[][] = Array.from({ length: n }, () => []); mixed(names).forEach((x, i) => out[i % n].push(x)); return out; }
/** Everyone gives to the next one in a shuffled circle, so nobody gets themselves. */
export function gifts(names: string[]): Array<[from: string, to: string]> { const ring = mixed(names), by = new Map(ring.map((x, i) => [x, ring[(i + 1) % ring.length]])); return names.map(x => [x, by.get(x)!]); }
export interface Compared { onlyA: string[]; both: string[]; onlyB: string[] }
export function compare(a: string, b: string, strict: boolean): Compared {
  const read = (s: string) => splitText(s, guess(s)).items.map(x => x.trim()).filter(Boolean), key = (x: string) => (strict ? x : x.toLowerCase().normalize('NFKC').replace(/\s+/g, ' ')), once = (l: string[]) => [...new Map(l.map(x => [key(x), x] as const).reverse()).entries()].reverse(), A = once(read(a)), B = once(read(b)), inA = new Set(A.map(x => x[0])), inB = new Set(B.map(x => x[0]));
  return { onlyA: A.filter(x => !inB.has(x[0])).map(x => x[1]), both: A.filter(x => inB.has(x[0])).map(x => x[1]), onlyB: B.filter(x => !inA.has(x[0])).map(x => x[1]) };
}
