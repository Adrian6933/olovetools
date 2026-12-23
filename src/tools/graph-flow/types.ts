export const KINDS = ['column', 'bar', 'line', 'area', 'combo', 'donut', 'pie', 'scatter', 'radar', 'funnel', 'waterfall', 'treemap', 'heat', 'race'] as const;
export type Kind = (typeof KINDS)[number];

/** One column of numbers. `id` is its place in the grid, so colours stay with it when others are hidden. */
export interface Col { id: number; name: string; values: (number | null)[] }
export interface Table { head: string; /** Row names. */ rows: string[]; /** Place of each row in the grid, because rows can be sorted. */ ids: number[]; cols: Col[]; /** Row names read as numbers, when all of them are. */ xs: number[] | null; /** The rows are moments, one after another. */ time: boolean }

/** Rows of text, the first one with the names of the columns: exactly what a spreadsheet shows. */
export type Grid = string[][];

export const SHAPES = { wide: [800, 450], classic: [760, 570], square: [640, 640], portrait: [600, 750], story: [540, 960] } as const;
export type Shape = keyof typeof SHAPES;

export interface Look {
  kind: Kind; title: string; sub: string; note: string;
  palette: string; /** The colour of the `own` palette. */ own: string; dark: boolean; /** '' for the usual paper, 'clear' for none, or a colour. */ paper: string; font: string; /** Multiplies every text. */ text: number; shape: Shape;
  stack: 'none' | 'stack' | 'full'; /** null lets the chart decide. */ values: boolean | null; grid: boolean; legend: boolean; smooth: boolean; dots: boolean; round: boolean; /** One colour per row. */ each: boolean; zero: boolean; trend: boolean; total: boolean;
  unit: string; /** The unit goes before the number. */ front: boolean; short: boolean; digits: number | null; min: number | null; max: number | null;
  goal: number | null; goalName: string; sort: 'none' | 'down' | 'up';
  /** `c3` is the column 3 and `r5` the row 5: the one that keeps its colour while the rest go grey. */ focus: string | null; ink: Record<string, string>; hide: number[]; /** Columns that a combined chart draws as lines. */ lines: number[] | null;
  /** Seconds each step of a race lasts. */ pace: number;
}
export interface Doc { grid: Grid; look: Look }

export const LOOK: Look = {
  kind: 'column', title: '', sub: '', note: '', palette: 'clear', own: '#2563eb', dark: false, paper: '', font: 'Inter', text: 1, shape: 'wide',
  stack: 'none', values: null, grid: true, legend: true, smooth: false, dots: false, round: true, each: false, zero: false, trend: true, total: true,
  unit: '', front: false, short: false, digits: null, min: null, max: null, goal: null, goalName: '', sort: 'none', focus: null, ink: {}, hide: [], lines: null, pace: 1.2,
};

/** Where a mark comes from. `r` is -1 for a whole column and `c` is -1 for a whole row. */
export interface At { c: number; r: number }
export type Part = 'title' | 'sub' | 'note';
interface Base { at?: At; part?: Part; o?: number }
export type Item = Base & (
  | { k: 'text'; x: number; y: number; s: string; size: number; weight: number; fill: string; a: 'start' | 'middle' | 'end'; turn?: number }
  | { k: 'path'; d: string; fill?: string; stroke?: string; sw?: number; dash?: number[] }
  | { k: 'dot'; x: number; y: number; r: number; fill: string; ring?: string; sw?: number });
/** A point the mouse can be near of, for charts whose marks are too thin to hit. */
export interface Spot extends At { x: number; y: number }
export interface Scene { w: number; h: number; paper: string | null; font: string; items: Item[]; spots: Spot[] }

export type Measure = (text: string, size: number, weight: number) => number;
export interface Env { w: number; h: number; measure: Measure; lang: string; words: { total: string; other: string }; /** 0 to 1 while the chart is appearing. */ grow?: number; /** Position in a race, in rows. */ when?: number; /** Just the marks, for a thumbnail. */ mini?: boolean }
