import type { IdiomaAnim, PlantillaId } from '../../../components/clipstudio/editor/animaciones';
import type { LabelLook } from '../../../lib/film/label';

export type Ratio = '16:9' | '9:16' | '1:1' | '4:5';
/** How a picture of another shape fills the sheet. */
export type Fit = 'blur' | 'cover' | 'contain';
export type Join = 'cut' | 'fade' | 'black' | 'white' | 'slide' | 'wipe' | 'zoom';
export type Move = 'none' | 'in' | 'out';
export type Tone = 'none' | 'vivid' | 'warm' | 'cold' | 'faded' | 'mono';
export type Enter = 'none' | 'fade' | 'rise' | 'pop' | 'type';

export const RATIOS: Ratio[] = ['16:9', '9:16', '1:1', '4:5'];
export const JOINS: Join[] = ['cut', 'fade', 'black', 'white', 'slide', 'wipe', 'zoom'];
export const TONES: Tone[] = ['none', 'vivid', 'warm', 'cold', 'faded', 'mono'];
export const ENTERS: Enter[] = ['none', 'fade', 'rise', 'pop', 'type'];
export const FITS: Fit[] = ['blur', 'cover', 'contain'];
export const MOVES: Move[] = ['none', 'in', 'out'];

/** A stretch of a video or a photo that stays for a while. */
export interface Piece {
  id: string;
  src: string;
  kind: 'video' | 'image';
  /** Seconds of the original. For a photo, 0 and what it stays. */
  start: number;
  end: number;
  speed: number;
  /** 0–2. */
  volume: number;
  mute: boolean;
  fit: Fit;
  zoom: number;
  /** What the zoom looks at, 0–1. */
  x: number;
  y: number;
  /** Quarter turns. */
  turn: 0 | 1 | 2 | 3;
  flip: boolean;
  move: Move;
  tone: Tone;
  /** How it comes in from the one before, and for how long. */
  join: Join;
  joinFor: number;
}

/** A drawn animation, such as a subscribe button. Its text is the name of the channel. */
export interface Sticker { kind: PlantillaId; lang: IdiomaAnim }

export interface Title {
  id: string;
  text: string;
  sticker?: Sticker;
  start: number;
  end: number;
  /** Centre, in fractions of the sheet. */
  x: number;
  y: number;
  /** Height of the letters over the short side. */
  size: number;
  ink: string;
  look: LabelLook;
  font: string;
  enter: Enter;
}

/** A song or a voice under the video. */
export interface Track { id: string; src: string; at: number; start: number; end: number; volume: number; fadeIn: number; fadeOut: number; loop: boolean }

export interface Film { name: string; ratio: Ratio; pieces: Piece[]; titles: Title[]; tracks: Track[] }

export const EMPTY: Film = { name: '', ratio: '16:9', pieces: [], titles: [], tracks: [] };
export const SHORTEST = 0.1, PHOTO = 4, JOIN = 0.6;
export const newId = (): string => Math.random().toString(36).slice(2, 10);
export const clamp = (n: number, a: number, b: number): number => Math.min(b, Math.max(a, n));

export const PIECE: Omit<Piece, 'id' | 'src' | 'kind' | 'end'> = { start: 0, speed: 1, volume: 1, mute: false, fit: 'blur', zoom: 1, x: 0.5, y: 0.5, turn: 0, flip: false, move: 'none', tone: 'none', join: 'cut', joinFor: JOIN };
export const TITLE: Omit<Title, 'id' | 'start' | 'end' | 'text'> = { x: 0.5, y: 0.8, size: 0.09, ink: '#ffffff', look: 'edge', font: 'Inter', enter: 'fade' };

export const lengthOf = (p: Piece): number => (p.end - p.start) / p.speed;

/** Where a piece falls in the finished video. `over` is what it shares with the one before. */
export interface Spot { piece: Piece; at: number; end: number; over: number }

export function lay(pieces: Piece[]): Spot[] {
  const out: Spot[] = [];
  for (const piece of pieces) {
    const before = out.at(-1), long = lengthOf(piece);
    // A transition never eats more than half of either piece.
    const over = before && piece.join !== 'cut' ? Math.min(piece.joinFor, long / 2, (before.end - before.at - before.over) / (before.over ? 1 : 2)) : 0;
    const at = (before?.end ?? 0) - Math.max(0, over);
    out.push({ piece, at, end: at + long, over: Math.max(0, over) });
  }
  return out;
}
export const total = (f: Film): number => lay(f.pieces).at(-1)?.end ?? 0;

/** The pieces that can be seen at `t`: one, or two during a transition. */
export const onAt = (spots: Spot[], t: number): Spot[] => spots.filter(s => t >= s.at - 1e-6 && t < s.end - 1e-6);

/** Cuts in two the piece at `t`. Null when there is nothing worth cutting there. */
export function split(f: Film, t: number): { film: Film; id: string } | null {
  const spots = lay(f.pieces), i = spots.findIndex(s => t > s.at + SHORTEST && t < s.end - SHORTEST);
  if (i < 0) return null;
  const { piece, at } = spots[i], mid = piece.start + (t - at) * piece.speed, id = newId();
  const second: Piece = piece.kind === 'image' ? { ...piece, id, start: 0, end: piece.end - mid, join: 'cut' } : { ...piece, id, start: mid, join: 'cut' };
  return { film: { ...f, pieces: [...f.pieces.slice(0, i), { ...piece, end: mid }, second, ...f.pieces.slice(i + 1)] }, id };
}

/** Moves one end of a piece without leaving the original. */
export function trim(p: Piece, side: 'start' | 'end', to: number, whole: number): Piece {
  if (p.kind === 'image') return { ...p, start: 0, end: clamp(to, 0.5, 120) };
  return side === 'start' ? { ...p, start: clamp(to, 0, p.end - SHORTEST) } : { ...p, end: clamp(to, p.start + SHORTEST, whole) };
}

export function reorder<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** Texts and songs that would fall outside a video that got shorter. */
export function tidy(f: Film): Film {
  const end = total(f);
  if (!end) return f;
  const titles = f.titles.map(x => (x.start >= end - 0.2 ? { ...x, start: Math.max(0, end - (x.end - x.start)), end } : x));
  return titles.some((x, i) => x !== f.titles[i]) ? { ...f, titles } : f;
}

export const SHEET: Record<Ratio, [number, number]> = { '16:9': [16, 9], '9:16': [9, 16], '1:1': [1, 1], '4:5': [4, 5] };
/** Pixels of the sheet for a short side. */
export function sheetOf(ratio: Ratio, short: number): { width: number; height: number } {
  const [a, b] = SHEET[ratio], even = (n: number) => Math.round(n / 2) * 2;
  return a > b ? { width: even((short * a) / b), height: short } : { width: short, height: even((short * b) / a) };
}
export function nearest(w: number, h: number): Ratio {
  const r = Math.log(w / h);
  return RATIOS.reduce((best, x) => (Math.abs(Math.log(SHEET[x][0] / SHEET[x][1]) - r) < Math.abs(Math.log(SHEET[best][0] / SHEET[best][1]) - r) ? x : best));
}

const has = (v: unknown, keys: object): boolean => !!v && typeof v === 'object' && Object.entries(keys).every(([k, x]) => typeof (v as Record<string, unknown>)[k] === typeof x);
/** A saved project, or null if it is not one. */
export function revive(v: unknown): Film | null {
  const f = v as Film;
  if (!has(f, { name: '', ratio: '' }) || !RATIOS.includes(f.ratio) || ![f.pieces, f.titles, f.tracks].every(Array.isArray)) return null;
  return {
    ...EMPTY, ...f,
    pieces: f.pieces.filter(p => has(p, { id: '', src: '', kind: '', end: 0 })).map(p => ({ ...PIECE, ...p })),
    titles: f.titles.filter(x => has(x, { id: '', text: '', start: 0, end: 0 })).map(x => ({ ...TITLE, ...x })),
    tracks: f.tracks.filter(x => has(x, { id: '', src: '', at: 0, start: 0, end: 0 })),
  };
}

/** A stretch of sound placed in the film. The player and the export read the same list. */
export interface Sound { id: string; src: string; at: number; end: number; from: number; speed: number; gain: (t: number) => number }
const ramp = (t: number, long: number): number => (long > 0 ? clamp(t / long, 0, 1) : 1);

export function pieceSounds(spots: Spot[]): Sound[] {
  return spots.flatMap((s, i) => {
    const p = s.piece, after = spots[i + 1]?.over ?? 0;
    return p.kind === 'video' && !p.mute && p.volume > 0 ? [{ id: p.id, src: p.src, at: s.at, end: s.end, from: p.start, speed: p.speed, gain: (t: number) => p.volume * ramp(t - s.at, s.over) * ramp(s.end - t, after) }] : [];
  });
}
/** A song that repeats becomes one stretch for each turn, and none goes past the end of the video. */
export function trackSounds(f: Film): Sound[] {
  const whole = total(f), out: Sound[] = [];
  for (const x of f.tracks) {
    const long = x.end - x.start, last = Math.min(whole, x.loop ? whole : x.at + long);
    if (long < SHORTEST || x.volume <= 0) continue;
    const gain = (t: number) => x.volume * ramp(t - x.at, x.fadeIn) * ramp(last - t, x.fadeOut);
    for (let at = x.at, n = 0; at < last - 0.01 && n < 500; at += long, n++) out.push({ id: `${x.id}#${n}`, src: x.src, at, end: Math.min(last, at + long), from: x.start, speed: 1, gain });
  }
  return out;
}

/** True when the film is nothing but stretches of one video as it is, so its packets can be copied. */
export function asItIs(f: Film, source: { w: number; h: number } | undefined): boolean {
  const [a, b] = SHEET[f.ratio], src = f.pieces[0]?.src;
  if (!source || f.titles.length || f.tracks.length || Math.abs((source.w / source.h) / (a / b) - 1) > 0.02) return false;
  return f.pieces.every((p, i) => p.src === src && p.kind === 'video' && p.speed === 1 && p.volume === 1 && !p.mute && p.zoom === 1 && !p.turn && !p.flip && p.move === 'none' && p.tone === 'none' && (!i || p.join === 'cut'));
}
