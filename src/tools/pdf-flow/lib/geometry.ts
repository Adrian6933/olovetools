import type { Size, Turn } from '../types';

/** a b c d e f: x' = ax + cy + e, y' = bx + dy + f. */
export type Matrix = [number, number, number, number, number, number];
export const mul = (o: Matrix, i: Matrix): Matrix => [o[0] * i[0] + o[2] * i[1], o[1] * i[0] + o[3] * i[1], o[0] * i[2] + o[2] * i[3], o[1] * i[2] + o[3] * i[3], o[0] * i[4] + o[2] * i[5] + o[4], o[1] * i[4] + o[3] * i[5] + o[5]];
export const invert = ([a, b, c, d, e, f]: Matrix): Matrix => { const k = a * d - b * c; return [d / k, -b / k, -c / k, a / k, (c * f - d * e) / k, (b * e - a * f) / k]; };
export const apply = (m: Matrix, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

export const turned = (by: number): Turn => ((((Math.round(by / 90) * 90) % 360) + 360) % 360) as Turn;
export const seen = ({ w, h }: Size, turn: Turn): Size => (turn % 180 ? { w: h, h: w } : { w, h });
/** From the page as it is turned on screen to the page as it came. */
export const toBase = ({ w, h }: Size, turn: Turn): Matrix => (turn === 90 ? [0, -1, 1, 0, 0, h] : turn === 180 ? [-1, 0, 0, -1, w, h] : turn === 270 ? [0, 1, -1, 0, w, 0] : [1, 0, 0, 1, 0, 0]);
/** Where a mark sits on the page as it came: its own corner is 0,0 and it reads upright once the page is turned. */
export const placed = (x: number, y: number, turn: Turn): Matrix => (turn === 90 ? [0, -1, 1, 0, x, y] : turn === 180 ? [-1, 0, 0, -1, x, y] : turn === 270 ? [0, 1, -1, 0, x, y] : [1, 0, 0, 1, x, y]);
/** From the page as seen, measured down from the top left corner, to the space a PDF draws in. */
export function toPaper(box: { x: number; y: number; width: number; height: number }, turn: Turn): Matrix {
  const x0 = box.x, y0 = box.y, x1 = x0 + box.width, y1 = y0 + box.height;
  return turn === 90 ? [0, 1, 1, 0, x0, y0] : turn === 180 ? [-1, 0, 0, 1, x1, y0] : turn === 270 ? [0, -1, -1, 0, x1, y1] : [1, 0, 0, -1, x0, y1];
}

export const LEADING = 1.25, ASCENT = 0.95;
/** The strokes of a tick and a cross inside a square of side 1. */
export const SIGNS: Record<'tick' | 'cross', number[][]> = { tick: [[0.12, 0.55, 0.4, 0.82, 0.9, 0.2]], cross: [[0.18, 0.18, 0.82, 0.82], [0.82, 0.18, 0.18, 0.82]] };

export type Step = { to: [number, number] } | { bend: [number, number]; to: [number, number] };
/** Joins the points a finger left with curves through the middle of each pair. */
export function smooth(p: number[]): { start: [number, number]; steps: Step[] } {
  const steps: Step[] = [], n = p.length / 2;
  if (n < 3) { steps.push({ to: n === 2 ? [p[2], p[3]] : [p[0] + 0.01, p[1]] }); return { start: [p[0], p[1]], steps }; }
  for (let i = 1; i < n - 1; i++) { const last = i === n - 2, x = p[i * 2], y = p[i * 2 + 1], nx = p[i * 2 + 2], ny = p[i * 2 + 3]; steps.push({ bend: [x, y], to: last ? [nx, ny] : [(x + nx) / 2, (y + ny) / 2] }); }
  return { start: [p[0], p[1]], steps };
}
const n2 = (v: number) => Math.round(v * 100) / 100;
export const inkPath = (p: number[]): string => { const { start, steps } = smooth(p); return `M${n2(start[0])} ${n2(start[1])}${steps.map(s => ('bend' in s ? `Q${n2(s.bend[0])} ${n2(s.bend[1])} ${n2(s.to[0])} ${n2(s.to[1])}` : `L${n2(s.to[0])} ${n2(s.to[1])}`)).join('')}`; };
