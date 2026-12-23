import { PLAIN, SIZE, type Design, type Layer, type Stop } from '../types';

type Deep<T> = { [K in keyof T]?: T[K] extends unknown[] ? T[K] : T[K] extends object ? Deep<T[K]> : T[K] };
const join = <T,>(a: T, b: Deep<T>): T => { const o = { ...a } as Record<string, unknown>; for (const [k, v] of Object.entries(b)) o[k] = v && typeof v === 'object' && !Array.isArray(v) ? join((a as Record<string, unknown>)[k], v as object) : v; return o as T; };
export interface Idea { id: string; name: string; back: Back; design: Design }
export type Back = 'auto' | 'light' | 'dark' | 'color' | 'photo';
const make = (name: string, subject: Design['subject'], back: Back, d: Deep<Design>): Idea => ({ id: name.toLowerCase().replace(/\W+/g, '-'), name, back, design: join({ ...PLAIN, subject, w: SIZE[subject][0], h: SIZE[subject][1] }, d) });
const grad = (angle: number, ...c: string[]): Deep<Design['fill']> => ({ kind: 'gradient', gradient: { angle, stops: c.map((color, i): Stop => ({ color, alpha: 1, at: Math.round((i / (c.length - 1)) * 100) })) } }), sh = (x: number, y: number, blur: number, color: string, alpha: number, inset = false, spread = 0): Layer => ({ x, y, blur, spread, color, alpha, inset }), layers = (...l: Layer[]) => ({ on: true, mode: 'layers' as const, layers: l }), all = (v: number): [number, number, number, number] => [v, v, v, v], none = { on: false };

export const IDEAS: Idea[] = [
  make('Glass', 'card', 'color', { fill: { kind: 'plain', color: '#ffffff', alpha: 0.16 }, glass: { on: true, blur: 20, saturate: 180 }, border: { on: true, width: 1, color: '#ffffff', alpha: 0.35 }, shadow: { light: { height: 28, alpha: 0.22 } }, text: { color: '#ffffff' } }),
  make('Soft card', 'card', 'light', { shadow: { light: { x: 0, y: -1, height: 30, soft: 0.8, alpha: 0.18 } }, corners: { smooth: true, px: all(28) }, move: { hover: true } }),
  make('Aurora button', 'button', 'dark', { fill: grad(120, '#7c3aed', '#db2777', '#f97316'), corners: { px: all(999) }, shadow: { light: { x: 0, y: -1, height: 22, soft: 0.7, color: '#db2777', alpha: 0.75 } }, move: { hover: true, lift: 3 }, text: { color: '#ffffff' } }),
  make('3D button', 'button', 'light', { fill: { color: '#2563eb' }, corners: { px: all(14) }, shadow: layers(sh(0, 6, 0, '#1e40af', 1), sh(0, 12, 20, '#1e3a8a', 0.35), sh(0, 1, 0, '#ffffff', 0.35, true)), move: { hover: true, lift: 2, scale: 1 }, text: { color: '#ffffff', weight: 700 } }),
  make('Neumorphism', 'box', 'light', { w: 200, h: 200, fill: { color: '#e6e9ef' }, corners: { px: all(44) }, shadow: layers(sh(18, 18, 36, '#a9b0bf', 0.75), sh(-18, -18, 36, '#ffffff', 1)) }),
  make('Neon', 'button', 'dark', { fill: { kind: 'plain', color: '#0b1020' }, border: { on: true, width: 2, color: '#22d3ee', alpha: 1 }, corners: { px: all(12) }, shadow: layers(sh(0, 0, 8, '#22d3ee', 0.8), sh(0, 0, 28, '#22d3ee', 0.55), sh(0, 0, 14, '#22d3ee', 0.4, true)), text: { color: '#a5f3fc' } }),
  make('Gradient text', 'text', 'auto', { fill: grad(90, '#6366f1', '#ec4899', '#f59e0b'), shadow: none, text: { size: 56, weight: 800 } }),
  make('Gradient border', 'card', 'dark', { fill: { color: '#101014' }, border: { on: true, width: 2, color: '#a855f7', alpha: 1, to: '#22d3ee' }, corners: { px: all(24) }, shadow: { light: { x: 0, y: -0.4, height: 26, color: '#7c3aed', alpha: 0.5, soft: 0.9 } }, text: { color: '#f5f5f7' } }),
  make('Brutalist', 'card', 'light', { fill: { color: '#fde047' }, border: { on: true, width: 3, color: '#111111', alpha: 1 }, corners: { px: all(0) }, shadow: layers(sh(10, 10, 0, '#111111', 1)), move: { hover: true, lift: 4, scale: 1, seconds: 0.12 }, text: { color: '#111111', weight: 800 } }),
  make('Blob', 'photo', 'auto', { fill: grad(140, '#34d399', '#3b82f6'), corners: { mode: 'blob', blob: [32, 64, 58, 38] }, shadow: { light: { height: 30, color: '#2563eb', alpha: 0.4 } }, move: { loop: 'float', every: 6 } }),
  make('Hexagon', 'photo', 'auto', { fill: grad(160, '#f43f5e', '#8b5cf6'), clip: { on: true, points: [[25, 3], [75, 3], [100, 50], [75, 97], [25, 97], [0, 50]] }, shadow: none, corners: { px: all(0) } }),
  make('Sunset', 'box', 'auto', { fill: { kind: 'gradient', gradient: { kind: 'radial', x: 50, y: 100, stops: [{ color: '#fef08a', alpha: 1, at: 0 }, { color: '#fb923c', alpha: 1, at: 35 }, { color: '#be185d', alpha: 1, at: 70 }, { color: '#312e81', alpha: 1, at: 100 }] } }, corners: { px: all(120) }, shadow: { light: { height: 24, color: '#be185d', alpha: 0.4 } } }),
  make('Pressed', 'box', 'light', { w: 220, h: 120, fill: { color: '#eef0f4' }, corners: { px: all(28) }, shadow: layers(sh(6, 6, 14, '#aab1c0', 0.7, true), sh(-6, -6, 14, '#ffffff', 1, true)) }),
  make('Color wheel', 'photo', 'auto', { w: 240, h: 240, fill: { kind: 'gradient', gradient: { kind: 'conic', angle: 0, mix: 'oklch', stops: ['#ef4444', '#eab308', '#22c55e', '#06b6d4', '#8b5cf6', '#ef4444'].map((color, i) => ({ color, alpha: 1, at: i * 20 })) } }, corners: { px: all(999) }, shadow: { light: { height: 18 } }, move: { loop: 'spin', every: 12 } }),
  make('Duotone photo', 'photo', 'photo', { fill: { kind: 'none' }, corners: { px: all(28), smooth: true }, filter: { on: true, grayscale: 100, sepia: 60, hue: 190, saturate: 260, contrast: 110 }, shadow: { light: { height: 26 } } }),
  make('Moving gradient', 'button', 'dark', { fill: grad(90, '#06b6d4', '#8b5cf6', '#ec4899', '#06b6d4'), corners: { px: all(16) }, shadow: { light: { x: 0, y: -1, height: 20, color: '#8b5cf6', alpha: 0.7 } }, move: { loop: 'flow', every: 5, hover: true }, text: { color: '#ffffff' } }),
];
export const CUTS: Array<Array<[number, number]>> = [
  [[50, 0], [100, 100], [0, 100]], [[50, 0], [100, 50], [50, 100], [0, 50]], [[25, 3], [75, 3], [100, 50], [75, 97], [25, 97], [0, 50]], [[50, 0], [61, 35], [98, 35], [68, 57], [79, 91], [50, 70], [21, 91], [32, 57], [2, 35], [39, 35]], [[0, 0], [75, 0], [100, 50], [75, 100], [0, 100], [25, 50]], [[0, 0], [100, 0], [100, 75], [60, 75], [35, 100], [35, 75], [0, 75]], [[0, 0], [100, 0], [100, 80], [0, 100]], [[20, 0], [100, 0], [80, 100], [0, 100]],
];
export const EASES: Array<Design['move']['ease']> = [[0.2, 0.8, 0.2, 1], [0.34, 1.56, 0.64, 1], [0.42, 0, 0.58, 1], [0, 0, 1, 1]];
