export const INKS = ['ink', 'grey', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'pink'] as const;
export type Ink = (typeof INKS)[number];
export const FILLS = ['none', 'soft', 'solid'] as const;
export type Fill = (typeof FILLS)[number];
export const ROUTES = ['straight', 'curve', 'elbow'] as const;
export type Route = (typeof ROUTES)[number];
export type Heads = 'end' | 'both' | 'none';
/** Line width and size of the letters go together: one choice instead of two. */
export const SIZES = [1, 2, 3, 4] as const;
export type Size = (typeof SIZES)[number];
export const KINDS = ['note', 'box', 'oval', 'diamond', 'text', 'pen', 'arrow', 'image', 'frame'] as const;
export type Kind = (typeof KINDS)[number];
export type Tool = 'select' | 'hand' | 'marker' | 'eraser' | 'laser' | Kind;

export interface Spot { x: number; y: number }
export interface Rect extends Spot { w: number; h: number }
/** Where an arrow ends: a free point, or stuck to an item. */
export interface End extends Spot { on?: string }

export interface Item extends Rect {
  id: string;
  kind: Kind;
  ink: Ink;
  size: Size;
  text: string;
  fill?: Fill;
  dash?: boolean;
  /** Pen: x, y and pressure one after another, measured from the item's corner. */
  pts?: number[];
  marker?: boolean;
  from?: End;
  to?: End;
  route?: Route;
  heads?: Heads;
  /** Image: the name of its file in the board's drawer. */
  file?: string;
  /** Text: height of the letters, and whether its width was set by hand. */
  px?: number;
  wide?: boolean;
}

export interface View extends Spot { k: number }
/** What a new item is born with. */
export interface Pen { ink: Ink; fill: Fill; size: Size; dash: boolean; route: Route; heads: Heads }
export const PEN: Pen = { ink: 'ink', fill: 'soft', size: 2, dash: false, route: 'curve', heads: 'end' };

export interface Doc { items: Item[]; /** Handwritten letters. */ hand: boolean }
export const EMPTY: Doc = { items: [], hand: false };
export const NOTE = 200;
export const LETTERS: Record<Size, number> = { 1: 16, 2: 22, 3: 34, 4: 56 };
export const LINE: Record<Size, number> = { 1: 1.75, 2: 3, 3: 5, 4: 9 };
