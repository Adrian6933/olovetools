import { LOOK, type Doc, type Look } from '../types';
import { squash, unsquash } from '../../../lib/squash';

/** The whole chart inside its address: nothing is kept anywhere else. */
export const pack = (d: Doc): Promise<string> => squash([d.grid, Object.fromEntries(Object.entries(d.look).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(LOOK[k as keyof Look])))]);
export const unpack = async (s: string): Promise<Doc | null> => revive(await unsquash(s));
/** Takes only what a chart can have, whoever wrote it. */
export function revive(v: unknown): Doc | null {
  if (!Array.isArray(v) || !Array.isArray(v[0]) || !v[0].length || !v[0].every(r => Array.isArray(r) && r.every(c => typeof c === 'string'))) return null; const look = { ...LOOK } as Record<string, unknown>, from = (v[1] ?? {}) as Record<string, unknown>;
  const free = new Set(['values', 'digits', 'min', 'max', 'goal', 'focus', 'lines']); for (const [k, q] of Object.entries(from)) if (k in LOOK && (typeof q === typeof LOOK[k as keyof Look] || free.has(k))) look[k] = q; const w = Math.max(...v[0].map((r: string[]) => r.length)); return { grid: v[0].map((r: string[]) => [...r, ...Array<string>(w - r.length).fill('')]), look: look as unknown as Look };
}
