import type { PDFDocumentProxy } from 'pdfjs-dist';

export type Turn = 0 | 90 | 180 | 270;
export interface Size { w: number; h: number }
export type Answer = string | boolean;
/** A form field, measured on its page as it is seen. */
export interface Field extends Size { name: string; kind: 'text' | 'check' | 'radio' | 'choice'; page: number; x: number; y: number; lines: boolean; size: number; options: { label: string; value: string }[]; value: Answer; on: string }
export interface Source { id: string; name: string; kind: 'pdf' | 'photo'; type: string; bytes: ArrayBuffer; password?: string; sizes: Size[]; fields: Field[]; doc?: PDFDocumentProxy; url?: string; /** The photo this one was cleaned from. */ from?: string }

export type Face = 'sans' | 'serif' | 'mono';
/** `x`, `y` are points on the page before turning it; `turn` is how the page was turned when the mark was made, so it stays upright for whoever wrote it. */
interface At { id: string; x: number; y: number; turn: Turn }
export type TextMark = At & { kind: 'text'; text: string; size: number; color: string; face: Face; bold: boolean };
export type InkMark = At & Size & { kind: 'ink'; lines: number[][]; width: number; color: string };
export type ImageMark = At & Size & { kind: 'image'; src: string };
export type BoxMark = At & Size & { kind: 'box'; look: 'highlight' | 'cover' | 'redact'; color: string };
export type SignMark = At & { kind: 'sign'; shape: 'tick' | 'cross'; size: number; color: string };
export type Mark = TextMark | InkMark | ImageMark | BoxMark | SignMark;

export interface Sheet extends Size { id: string; /** null is a blank page. */ source: string | null; page: number; turn: Turn; marks: Mark[]; /** The document is cut after this page. */ cut: boolean }
export interface Deck { sheets: Sheet[]; answers: Record<string, Record<string, Answer>> }

export type Place = 'tl' | 'tc' | 'tr' | 'bl' | 'bc' | 'br';
export interface Finish {
  weight: 'original' | 'light' | 'tiny'; password: string;
  numbers: { place: Place; from: number; total: boolean; skipFirst: boolean } | null;
  stamp: { text: string; color: string; strength: number; tiled: boolean } | null;
  perSheet: 1 | 2 | 4; title: string;
}
export interface Bytes { bytes: ArrayBuffer; type: string }
export interface Order {
  sources: (Pick<Source, 'id' | 'kind' | 'type' | 'bytes' | 'password'> & { fields: Field[] })[];
  pieces: Sheet[][]; answers: Deck['answers']; finish: Finish;
  /** Pages with something struck out, already flattened to a picture so that nothing is left underneath. */
  flat: Record<string, Bytes>; images: Record<string, Bytes>;
}
