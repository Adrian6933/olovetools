export type MarkKind = 'focus' | 'add' | 'del';
/** One version of the code. The film goes from one to the next. */
export interface Step { code: string; /** By line, from 0. */ marks: Record<number, MarkKind>; /** Pieces of text that must not be seen: [start, end) in the code. */ veils: Array<[number, number]> }
export type PaperKind = 'mesh' | 'linear' | 'solid' | 'none' | 'photo';
export interface Paper { kind: PaperKind; colors: string[] }
export const WINDOWS = ['mac', 'rings', 'windows', 'tab', 'none'] as const;
export type WindowKind = (typeof WINDOWS)[number];
export const SHAPES = { auto: 0, square: 1, wide: 16 / 9, portrait: 4 / 5, story: 9 / 16 } as const;
export type Shape = keyof typeof SHAPES;
export const CODE_FONTS = ['JetBrains Mono', 'Fira Code', 'Source Code Pro', 'IBM Plex Mono'] as const;
export type CodeFont = (typeof CODE_FONTS)[number];

export interface Style {
  theme: string; paper: Paper; window: WindowKind; font: CodeFont; size: number; leading: number; ligatures: boolean; numbers: boolean;
  pad: number; round: number; shadow: number; /** How much of the background shows through the window, 0–0.6. */ glass: number;
}
export interface Doc { steps: Step[]; /** Grammar id, or empty to find it out. */ lang: string; name: string; title: string; by: string; first: number; /** Columns before a line breaks; 0 never breaks. */ wrap: number; shape: Shape; /** Seconds that each step stays. */ hold: number; style: Style }

export const STYLE: Style = { theme: 'tokyo-night', paper: { kind: 'mesh', colors: ['#4f46e5', '#22d3ee', '#a855f7', '#1e1b4b'] }, window: 'mac', font: 'JetBrains Mono', size: 16, leading: 1.6, ligatures: true, numbers: false, pad: 48, round: 14, shadow: 0.6, glass: 0 };
export const step = (code = ''): Step => ({ code, marks: {}, veils: [] });
export const blank = (code = ''): Doc => ({ steps: [step(code)], lang: '', name: '', title: '', by: '', first: 1, wrap: 0, shape: 'auto', hold: 1.6, style: STYLE });

/** A piece of text in its place, from the corner of the code. */
export interface Bit { s: string; x: number; y: number; w: number; fill: string; bold?: boolean; italic?: boolean; /** Covered: only a bar is drawn, never the text. */ veil?: boolean; o?: number }
export interface Band { y: number; h: number; kind: MarkKind; o?: number }
export interface Num { y: number; n: number; line: number; h: number; o?: number }
/** The code set in lines, before the window goes around it. */
export interface Block { w: number; h: number; bits: Bit[]; bands: Band[]; nums: Num[]; /** Any line stands out, so the others step back. */ dim: boolean; caret?: { x: number; y: number } }

export type Mark =
  | { k: 'box'; x: number; y: number; w: number; h: number; r: number; fill?: string; stroke?: string; o?: number; shadow?: { y: number; blur: number; a: number }; /** Only the top corners are round. */ top?: boolean }
  | { k: 'dot'; x: number; y: number; r: number; fill?: string; stroke?: string }
  | { k: 'line'; d: string; stroke: string; sw: number }
  | { k: 'text'; x: number; y: number; s: string; fill: string; size: number; font: string; weight: number; italic?: boolean; a?: 'start' | 'middle' | 'end'; o?: number; plain?: boolean };
export interface Scene { w: number; h: number; paper: Paper; items: Mark[]; font: CodeFont; /** Where the code starts and where the window is, for what goes on top on the page. */ code: { x: number; y: number }; card: { x: number; y: number; w: number; h: number }; bar: { x: number; y: number; w: number; h: number } | null; gutter: number }
