import type { Board, Pt, Shape } from '../types';
import { isFree, isGeo } from '../types';

export type Symmetry = 'off' | 'x' | 'xy' | 'r6' | 'r8';
type Move = (p: Pt) => Pt;

function moves(mode: Symmetry, { w, h }: Board): Move[] {
  const mx: Move = p => ({ ...p, x: w - p.x });
  const my: Move = p => ({ ...p, y: h - p.y });
  if (mode === 'off') return [];
  if (mode === 'x') return [mx];
  if (mode === 'xy') return [mx, my, p => mx(my(p))];
  const n = mode === 'r6' ? 6 : 8;
  return Array.from({ length: n - 1 }, (_, i) => {
    const a = ((i + 1) * 2 * Math.PI) / n, c = Math.cos(a), s = Math.sin(a);
    return p => ({ ...p, x: w / 2 + (p.x - w / 2) * c - (p.y - h / 2) * s, y: h / 2 + (p.x - w / 2) * s + (p.y - h / 2) * c });
  });
}

/** The shape plus its reflections. Boxes cannot be rotated, so they only follow the mirror modes. */
export function mirrored(shape: Shape, mode: Symmetry, board: Board, uid: () => string): Shape[] {
  const radial = mode === 'r6' || mode === 'r8';
  if (isFree(shape)) return [shape, ...moves(mode, board).map(m => ({ ...shape, id: uid(), points: shape.points.map(m) }))];
  if (isGeo(shape) && (!radial || shape.type === 'line' || shape.type === 'arrow')) return [shape, ...moves(mode, board).map(m => ({ ...shape, id: uid(), a: m(shape.a), b: m(shape.b) }))];
  return [shape];
}
