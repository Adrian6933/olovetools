import { LAYOUTS, isKey } from './layouts';
import { labelFor } from './layoutMap';
import type { LayoutKind, PhysicalKey } from '../types';
export type Size = 'full' | 'tkl' | 'laptop';
export interface Placed extends PhysicalKey { x: number; y: number }
export interface Board { keys: Placed[]; width: number; height: number }
const FN_GAP = 0.3, BLOCK_GAP = 0.4;
/** Where every key goes, measured in key widths. */
export function board(layout: LayoutKind, size: Size): Board {
  const keys: Placed[] = []; let left = 0, width = 0, height = 0;
  for (const b of LAYOUTS[layout]) { if ((b.id === 'numpad' && size !== 'full') || (b.id === 'nav' && size === 'laptop')) continue; let w = 0; b.rows.forEach((row, i) => { const y = i ? i + FN_GAP : 0; let x = left; for (const k of row) { if (!isKey(k)) { x += k.spacer; continue; } keys.push({ ...k, x, y }); x += k.w; } w = Math.max(w, x - left); height = Math.max(height, y + 1); }); width = left + w; left = width + BLOCK_GAP; }
  if (size === 'laptop') { const right = width, y = height; ([['ArrowLeft', '←'], ['ArrowUp', '↑'], ['ArrowDown', '↓'], ['ArrowRight', '→']] as const).forEach(([code, fallback], i) => keys.push({ code, fallback, w: 1, x: right - 4 + i, y })); height = y + 1; }
  return { keys, width, height };
}
const MAC: Record<string, string> = { MetaLeft: '⌘', MetaRight: '⌘', AltLeft: '⌥', AltRight: '⌥', ControlLeft: '⌃', ControlRight: '⌃' };
export const nameOf = (k: { code: string; fallback: string }, labels: Record<string, string>, mac: boolean): string => (mac && MAC[k.code]) || (k.code.startsWith('Meta') ? 'Win' : labelFor(k.code, labels, k.fallback));
