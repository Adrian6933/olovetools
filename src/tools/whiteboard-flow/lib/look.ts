import { outlineToSvgPath, strokeOutline } from '../../drawsnap/lib/stroke';
import { center, route, type Finder } from './geo';
import { LETTERS, LINE, type Ink, type Item, type Rect } from './types';

export interface Tone { /** Lines and loose text. */ line: string; soft: string; solid: string; /** Letters on the solid colour. */ on: string; note: string }
const tone = (line: string, soft: string, solid: string, on: string, note: string): Tone => ({ line, soft, solid, on, note });
export const DAY: Record<Ink, Tone> = {
  ink: tone('#1d1d1f', '#e9e9ee', '#1d1d1f', '#ffffff', '#ffffff'), grey: tone('#6e6e76', '#e4e4ea', '#8e8e96', '#ffffff', '#e6e6ec'), red: tone('#d1242f', '#ffdfdd', '#e5484d', '#ffffff', '#ffc4c0'),
  orange: tone('#c25a00', '#ffe6cc', '#f0801a', '#ffffff', '#ffd0a1'), yellow: tone('#946800', '#fff1b8', '#ffc91f', '#3a2a00', '#ffe681'), green: tone('#1a7f45', '#d3f3de', '#2da65d', '#ffffff', '#b4ecc5'),
  blue: tone('#1668d6', '#d9e8ff', '#2f7cf6', '#ffffff', '#b5d6ff'), violet: tone('#7540d9', '#e8defe', '#8a5cf0', '#ffffff', '#d5c4ff'), pink: tone('#c02a81', '#ffdcef', '#e34fa3', '#ffffff', '#ffc2e2'),
};
export const NIGHT: Record<Ink, Tone> = {
  ink: tone('#f2f2f5', '#34343a', '#f2f2f5', '#1d1d1f', '#f5f5f7'), grey: tone('#a2a2ab', '#2c2c31', '#77777f', '#ffffff', '#c9c9d1'), red: tone('#ff7b7b', '#4a2022', '#d93a40', '#ffffff', '#ffaaa5'),
  orange: tone('#ffa75c', '#4a2f16', '#db7010', '#ffffff', '#ffc186'), yellow: tone('#ffd84d', '#463a0f', '#f2bd14', '#3a2a00', '#ffdf66'), green: tone('#5fd48c', '#173e28', '#24904f', '#ffffff', '#9ae2b0'),
  blue: tone('#74adff', '#1a3358', '#2a6fe0', '#ffffff', '#9fc9ff'), violet: tone('#b496ff', '#33265c', '#7a4be2', '#ffffff', '#c7b1ff'), pink: tone('#ff86c4', '#4d1f39', '#cd3d8e', '#ffffff', '#ffb0d9'),
};
export const PAPER = { day: '#ffffff', night: '#161618' };

/** What every item comes down to; the screen, the PNG and the SVG draw the same list. */
export type Mark =
  | { t: 'path'; d: string; fill?: string; stroke?: string; width?: number; dash?: number[]; alpha?: number; shade?: boolean }
  | { t: 'text'; lines: string[]; x: number; y: number; px: number; lead: number; color: string; align: 'left' | 'center'; bold?: boolean }
  | { t: 'image'; file: string; at: Rect };

export type Ruler = (text: string, px: number) => number;
export const LEAD = 1.3;

/** Breaks lines at spaces, and inside a word only when it is longer than the line. */
export function fold(text: string, width: number, px: number, ruler: Ruler): string[] {
  const out: string[] = [];
  for (const raw of text.split('\n')) {
    let line = '';
    for (const bit of raw.match(/[\u3040-\u30ff\u3400-\u9fff]|[^\s\u3040-\u30ff\u3400-\u9fff]+\s*|\s+/g) ?? ['']) {
      if (ruler((line + bit).trimEnd(), px) <= width) { line += bit; continue; }
      if (line) { out.push(line.trimEnd()); line = ''; }
      if (ruler(bit.trimEnd(), px) <= width) { line = bit; continue; }
      for (const c of bit) { if (line && ruler(line + c, px) > width) { out.push(line); line = ''; } line += c; }
    }
    out.push(line.trimEnd());
  }
  return out;
}

export interface Fitted { lines: string[]; px: number; lead: number }
/** The biggest letters, up to `px`, with which the whole text fits. */
export function fit(text: string, w: number, h: number, px: number, ruler: Ruler): Fitted {
  for (let s = px; ; s = Math.max(6, Math.floor(s * 0.9))) {
    const lines = fold(text, w, s, ruler);
    if (s <= 6 || (lines.length * s * LEAD <= h && lines.every(l => ruler(l, s) <= w + 0.5) && !(s > 12 && splits(text, lines)))) return { lines, px: s, lead: s * LEAD };
  }
}
/** Whether a word had to be broken in two. */
const splits = (text: string, lines: string[]) => lines.some(l => { const last = l.split(/\s/).at(-1) ?? ''; return last.length > 3 && /\p{L}$/u.test(last) && !/[\u3040-\u9fff]/.test(last) && !text.split(/\s+/).some(w => w.endsWith(last)); });

/** The room for the letters inside each shape. */
export function inner(i: Item): Rect {
  const c = center(i), k = i.kind === 'oval' ? 0.72 : i.kind === 'diamond' ? 0.54 : 1, pad = i.kind === 'note' ? 16 : i.kind === 'box' ? 12 : 0, w = Math.max(10, i.w * k - pad * 2), h = Math.max(10, i.h * k - pad * 2);
  return { x: c.x - w / 2, y: c.y - h / 2, w, h };
}
export const lettersOf = (i: Item, ruler: Ruler): Fitted => { const r = inner(i); return fit(i.text, r.w, r.h, i.kind === 'note' ? LETTERS[i.size] * 1.15 : LETTERS[i.size], ruler); };

/** Text grows with what is written, unless its width was set by hand. */
export function textSize(i: Item, ruler: Ruler): Item {
  const px = i.px ?? LETTERS[i.size], lines = fold(i.text || ' ', i.wide ? i.w : Infinity, px, ruler);
  return { ...i, px, w: i.wide ? i.w : Math.max(px / 2, ...lines.map(l => ruler(l, px))) + 2, h: lines.length * px * LEAD };
}

const r2 = (v: number) => Math.round(v * 100) / 100;
export const boxPath = ({ x, y, w, h }: Rect, r: number): string => { const q = Math.min(r, w / 2, h / 2); return `M${r2(x + q)} ${r2(y)}H${r2(x + w - q)}Q${r2(x + w)} ${r2(y)} ${r2(x + w)} ${r2(y + q)}V${r2(y + h - q)}Q${r2(x + w)} ${r2(y + h)} ${r2(x + w - q)} ${r2(y + h)}H${r2(x + q)}Q${r2(x)} ${r2(y + h)} ${r2(x)} ${r2(y + h - q)}V${r2(y + q)}Q${r2(x)} ${r2(y)} ${r2(x + q)} ${r2(y)}Z`; };
const ovalPath = (i: Rect) => `M${r2(i.x)} ${r2(i.y + i.h / 2)}a${r2(i.w / 2)} ${r2(i.h / 2)} 0 1 0 ${r2(i.w)} 0a${r2(i.w / 2)} ${r2(i.h / 2)} 0 1 0 ${r2(-i.w)} 0Z`;
const diamondPath = ({ x, y, w, h }: Rect) => { const a = 0.04, p = (u: number, v: number) => `${r2(x + w * u)} ${r2(y + h * v)}`; return `M${p(0.5 - a, a)}Q${p(0.5, 0)} ${p(0.5 + a, a)}L${p(1 - a, 0.5 - a)}Q${p(1, 0.5)} ${p(1 - a, 0.5 + a)}L${p(0.5 + a, 1 - a)}Q${p(0.5, 1)} ${p(0.5 - a, 1 - a)}L${p(a, 0.5 + a)}Q${p(0, 0.5)} ${p(a, 0.5 - a)}Z`; };

export interface Dress { tones: Record<Ink, Tone>; night: boolean; ruler: Ruler; find: Finder; /** This one's letters are being typed right now. */ editing?: string | null }

/** Turns an item into the marks to draw. */
export function dress(i: Item, { tones, night, ruler, find, editing }: Dress): Mark[] {
  const c = tones[i.ink], width = LINE[i.size], typed = editing === i.id, dash = i.dash ? [width * 3, width * 2.5] : undefined;
  if (i.kind === 'pen') {
    const pts = []; for (let k = 0; k + 2 < i.pts!.length; k += 3) pts.push({ x: i.x + i.pts![k], y: i.y + i.pts![k + 1], p: i.pts![k + 2] });
    return [{ t: 'path', d: outlineToSvgPath(strokeOutline(pts, { size: i.marker ? width * 7 : width * 1.7, thinning: i.marker ? 0 : 0.6, taper: !i.marker })), fill: i.marker ? tones[i.ink].solid : c.line, alpha: i.marker ? 0.38 : undefined }];
  }
  if (i.kind === 'image') return [{ t: 'image', file: i.file!, at: i }];
  if (i.kind === 'arrow') {
    const p = route(i, find), size = 7 + width * 2.4, out: Mark[] = [{ t: 'path', d: p.d, stroke: c.line, width, dash }];
    const head = (at: { x: number; y: number }, [dx, dy]: [number, number]) => { const wing = (s: number) => `${r2(at.x - dx * size - dy * size * 0.55 * s)} ${r2(at.y - dy * size + dx * size * 0.55 * s)}`; out.push({ t: 'path', d: `M${wing(1)}L${r2(at.x)} ${r2(at.y)}L${wing(-1)}`, stroke: c.line, width }); };
    if (i.heads !== 'none') head(p.b, p.db);
    if (i.heads === 'both') head(p.a, p.da);
    if (i.text && !typed) { const px = 16, lines = i.text.split('\n'), w = Math.max(...lines.map(l => ruler(l, px))) + 14, h = lines.length * px * LEAD + 6; out.push({ t: 'path', d: boxPath({ x: p.mid.x - w / 2, y: p.mid.y - h / 2, w, h }, 8), fill: night ? PAPER.night : PAPER.day }, { t: 'text', lines, x: p.mid.x, y: p.mid.y - h / 2 + 3, px, lead: px * LEAD, color: c.line, align: 'center' }); }
    return out;
  }
  if (i.kind === 'text') { if (typed) return []; const px = i.px ?? LETTERS[i.size]; return [{ t: 'text', lines: fold(i.text, i.wide ? i.w + 0.5 : Infinity, px, ruler), x: i.x, y: i.y, px, lead: px * LEAD, color: c.line, align: 'left' }]; }
  if (i.kind === 'frame') return [{ t: 'path', d: boxPath(i, 14), fill: night ? '#1f1f23' : '#f6f6f9', stroke: night ? '#46464e' : '#cfcfd8', width: 1.5 }, ...(typed || !i.text ? [] : [{ t: 'text', lines: [i.text], x: i.x + 4, y: i.y - 27, px: 17, lead: 22, color: tones.ink.line, align: 'left', bold: true } as Mark])];
  const note = i.kind === 'note', shape = i.kind === 'oval' ? ovalPath(i) : i.kind === 'diamond' ? diamondPath(i) : boxPath(i, note ? 6 : 14);
  const fill = note ? c.note : i.fill === 'solid' ? c.solid : i.fill === 'none' ? undefined : c.soft;
  const out: Mark[] = [{ t: 'path', d: shape, fill, shade: note, ...(!note && { stroke: i.fill === 'solid' ? c.solid : c.line, width, dash }) }];
  if (i.text && !typed) { const f = lettersOf(i, ruler), m = center(i); out.push({ t: 'text', lines: f.lines, x: m.x, y: m.y - (f.lines.length * f.lead) / 2, px: f.px, lead: f.lead, color: textInk(i, tones), align: 'center' }); }
  return out;
}
export const textInk = (i: Item, tones: Record<Ink, Tone>): string => i.kind === 'note' ? '#1d1d1f' : i.fill === 'solid' && i.kind !== 'text' && i.kind !== 'arrow' ? tones[i.ink].on : i.kind === 'text' || i.kind === 'arrow' ? tones[i.ink].line : tones.ink.line;
