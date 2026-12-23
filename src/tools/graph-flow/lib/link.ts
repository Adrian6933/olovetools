import { LOOK, type Doc, type Look } from '../types';

const through = async (b: Uint8Array<ArrayBuffer>, s: GenericTransformStream) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(s as ReadableWritablePair<Uint8Array, Uint8Array>)).arrayBuffer());
/** The whole chart inside its address: nothing is kept anywhere else. */
export async function pack(d: Doc): Promise<string> {
  const look = Object.fromEntries(Object.entries(d.look).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(LOOK[k as keyof Look]))), b = await through(new TextEncoder().encode(JSON.stringify([d.grid, look])), new CompressionStream('deflate-raw')); let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export async function unpack(s: string): Promise<Doc | null> { try { const b = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); return revive(JSON.parse(new TextDecoder().decode(await through(b, new DecompressionStream('deflate-raw'))))); } catch { return null; } }
/** Takes only what a chart can have, whoever wrote it. */
export function revive(v: unknown): Doc | null {
  if (!Array.isArray(v) || !Array.isArray(v[0]) || !v[0].length || !v[0].every(r => Array.isArray(r) && r.every(c => typeof c === 'string'))) return null; const look = { ...LOOK } as Record<string, unknown>, from = (v[1] ?? {}) as Record<string, unknown>;
  const free = new Set(['values', 'digits', 'min', 'max', 'goal', 'focus', 'lines']); for (const [k, q] of Object.entries(from)) if (k in LOOK && (typeof q === typeof LOOK[k as keyof Look] || free.has(k))) look[k] = q; const w = Math.max(...v[0].map((r: string[]) => r.length)); return { grid: v[0].map((r: string[]) => [...r, ...Array<string>(w - r.length).fill('')]), look: look as unknown as Look };
}
