export type ColorSpace = 'hex' | 'rgb' | 'hsl' | 'oklch';
export interface RGBA { r: number; g: number; b: number; a: number }
export const SUBJECTS = ['card', 'button', 'text', 'photo', 'box'] as const;
export type Subject = (typeof SUBJECTS)[number];

export interface Stop { color: string; alpha: number; at: number }
export interface Gradient { kind: 'linear' | 'radial' | 'conic'; angle: number; /** Centre, in %. */ x: number; y: number; /** How the colours mix on the way. */ mix: 'srgb' | 'oklab' | 'oklch'; repeat: boolean; stops: Stop[] }
export interface Layer { x: number; y: number; blur: number; spread: number; color: string; alpha: number; inset: boolean }
/** Where the light is, from -1 to 1 across and down, and how high the element floats. */
export interface Light { x: number; y: number; height: number; soft: number; color: string; alpha: number }
export interface Filter { blur: number; brightness: number; contrast: number; saturate: number; hue: number; grayscale: number; sepia: number; invert: number; opacity: number }
export const LOOPS = ['none', 'float', 'pulse', 'tilt', 'spin', 'flow'] as const;
export type Loop = (typeof LOOPS)[number];

export interface Design {
  subject: Subject; w: number; h: number;
  fill: { kind: 'plain' | 'gradient' | 'none'; color: string; alpha: number; gradient: Gradient };
  corners: { mode: 'corners' | 'blob'; linked: boolean; /** Top left, top right, bottom right, bottom left. */ px: [number, number, number, number]; /** Where the curves meet on each side, in %: top, right, bottom, left. */ blob: [number, number, number, number]; smooth: boolean };
  border: { on: boolean; width: number; style: 'solid' | 'dashed' | 'dotted' | 'double'; color: string; alpha: number; /** Second colour, for a border that goes from one to the other. */ to: string | null };
  shadow: { on: boolean; mode: 'light' | 'layers'; light: Light; layers: Layer[] };
  glass: { on: boolean; blur: number; saturate: number; brightness: number };
  filter: { on: boolean } & Filter;
  clip: { on: boolean; points: Array<[number, number]> };
  move: { hover: boolean; lift: number; scale: number; turn: number; seconds: number; ease: [number, number, number, number]; loop: Loop; every: number };
  text: { label: string; color: string; size: number; weight: number };
}
export const NO_FILTER: Filter = { blur: 0, brightness: 100, contrast: 100, saturate: 100, hue: 0, grayscale: 0, sepia: 0, invert: 0, opacity: 100 };
export const LIGHT: Light = { x: -0.35, y: -0.9, height: 24, soft: 0.6, color: '#000000', alpha: 0.35 };
export const SIZE: Record<Subject, [number, number]> = { card: [300, 200], button: [200, 56], text: [360, 80], photo: [280, 280], box: [240, 240] };
export const PLAIN: Design = {
  subject: 'card', w: 300, h: 200,
  fill: { kind: 'plain', color: '#ffffff', alpha: 1, gradient: { kind: 'linear', angle: 135, x: 50, y: 50, mix: 'oklab', repeat: false, stops: [{ color: '#7c3aed', alpha: 1, at: 0 }, { color: '#22d3ee', alpha: 1, at: 100 }] } },
  corners: { mode: 'corners', linked: true, px: [24, 24, 24, 24], blob: [40, 60, 55, 45], smooth: false },
  border: { on: false, width: 1, style: 'solid', color: '#ffffff', alpha: 0.4, to: null },
  shadow: { on: true, mode: 'light', light: LIGHT, layers: [] }, glass: { on: false, blur: 16, saturate: 160, brightness: 100 }, filter: { on: false, ...NO_FILTER }, clip: { on: false, points: [[50, 0], [100, 50], [50, 100], [0, 50]] },
  move: { hover: false, lift: 6, scale: 1.02, turn: 0, seconds: 0.3, ease: [0.2, 0.8, 0.2, 1], loop: 'none', every: 4 }, text: { label: '', color: '#1c1c1e', size: 17, weight: 600 },
};
