export interface Placed { id: string; /** Centre, in % of the picture. Above 0 or over 100 means the bars. */ x: number; y: number; turn: number; opacity: number }
export interface Words extends Placed { kind: 'text'; text: string; /** Biggest letter size, in % of the picture's typical side; it shrinks to fit w × h. */ size: number; w: number; h: number; align: 'left' | 'center' | 'right'; color: string; line: string; /** Outline, in % of the letter. */ lineWidth: number; font: string; caps: boolean; back: string }
export interface Sticker extends Placed { kind: 'sticker'; /** A drawing's id, `emoji:😂` or `own:<id>`. */ art: string; /** Width in % of the picture. */ size: number; color: string; flip: boolean }
export type Layer = Words | Sticker;
export interface Meme { width: number; height: number; /** Bars above and below, in % of the picture's height. */ top: number; bottom: number; paper: string; whole: boolean; layers: Layer[] }
export type Picture = { image: CanvasImageSource; width: number; height: number } | null;
