import { encodeGif, encodeMp4 } from '../../../lib/encode';
import { loadFont } from '../../../lib/studioFonts';
import { SHAPES, type Look, type Scene, type Table } from '../types';
import { draw } from './draw';
import { measureWith, paint } from './paint';

export interface Job { table: Table; look: Look; lang: string; words: { total: string; other: string } }
export const sceneOf = (j: Job, at: { grow?: number; when?: number } = {}): Scene => { const [w, h] = SHAPES[j.look.shape]; return draw(j.table, j.look, { w, h, measure: measureWith(j.look.font), lang: j.lang, words: j.words, ...at }); };
export async function toPng(j: Job, k = 3, when?: number): Promise<Blob> { await Promise.all([400, 700].map(w => loadFont(j.look.font, w))); const s = sceneOf(j, { when }), c = document.createElement('canvas'); c.width = s.w * k; c.height = s.h * k; paint(c.getContext('2d')!, s, k); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('png')), 'image/png')); }

/** Seconds that the chart moves and seconds that it stays still at the end. */
export const lasts = (j: Job): [number, number] => j.look.kind === 'race' ? [Math.min(90, Math.max(1, j.table.rows.length - 1) * j.look.pace), 2] : [1.5, 2.5];
export const moment = (j: Job, k: number): { grow?: number; when?: number } => j.look.kind === 'race' ? { when: k * (j.table.rows.length - 1) } : { grow: k };
export async function toVideo(j: Job, kind: 'mp4' | 'gif', onProgress: (v: number) => void, signal: AbortSignal): Promise<Blob> {
  await Promise.all([400, 700].map(w => loadFont(j.look.font, w))); const [w, h] = SHAPES[j.look.shape], k = kind === 'gif' ? Math.min(1, 900 / Math.max(w, h)) : 1920 / Math.max(w, h), c = document.createElement('canvas'), even = (v: number) => Math.round(v / 2) * 2; c.width = even(w * k); c.height = even(h * k);
  const g = c.getContext('2d', { willReadFrequently: kind === 'gif' })!, [move, stay] = lasts(j), fps = kind === 'gif' ? (move > 20 ? 12 : 20) : 30, frames = Math.round((move + stay) * fps), solid = j.look.paper === 'clear' ? { ...j, look: { ...j.look, paper: '' } } : j;
  const job = { canvas: c, frames, fps, onProgress, signal, draw: (i: number) => paint(g, sceneOf(solid, moment(j, Math.min(1, i / (move * fps)))), k) }; return kind === 'gif' ? encodeGif({ ...job, loop: true }) : encodeMp4(job);
}
