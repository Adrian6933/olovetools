import { around, boxOf, grown, type Finder } from './geo';
import { DAY, NIGHT, PAPER, dress, type Mark, type Ruler } from './look';
import { fontStack } from '../../../lib/studioFonts';
import type { Item, Rect } from './types';

export const fontOf = (hand: boolean): string => `${fontStack(hand ? 'Caveat' : 'Inter')}, system-ui`;
export type Pictures = (file: string) => CanvasImageSource | undefined;

let sheet: CanvasRenderingContext2D | null = null;
const widths = new Map<string, number>();
/** Forgets the widths measured before the typeface had arrived. */
export const remeasure = (): void => widths.clear();
/** Letters are measured once at 100 px and scaled. */
export function rulerFor(hand: boolean): Ruler {
  return (text, px) => {
    const key = `${hand ? 'h' : 'i'}${text}`;
    let w = widths.get(key);
    if (w === undefined) {
      sheet ??= document.createElement('canvas').getContext('2d')!;
      sheet.font = `500 100px ${fontOf(hand)}`;
      w = sheet.measureText(text).width;
      if (widths.size > 20_000) widths.clear();
      widths.set(key, w);
    }
    return (w * px) / 100;
  };
}

const paths = new WeakMap<Mark, Path2D>();
export function paint(g: CanvasRenderingContext2D, marks: Mark[], hand: boolean, pictures: Pictures): void {
  for (const m of marks) {
    if (m.t === 'path') {
      let p = paths.get(m);
      if (!p) { p = new Path2D(m.d); paths.set(m, p); }
      g.save();
      if (m.alpha !== undefined) g.globalAlpha *= m.alpha;
      if (m.fill) { if (m.shade) { g.shadowColor = 'rgba(0,0,0,.22)'; g.shadowBlur = 14 * g.getTransform().a; g.shadowOffsetY = 5 * g.getTransform().a; } g.fillStyle = m.fill; g.fill(p); }
      if (m.stroke) { g.shadowColor = 'transparent'; g.strokeStyle = m.stroke; g.lineWidth = m.width ?? 2; g.lineCap = g.lineJoin = 'round'; g.setLineDash(m.dash ?? []); g.stroke(p); }
      g.restore();
    } else if (m.t === 'text') {
      g.font = `${m.bold ? 600 : 500} ${m.px}px ${fontOf(hand)}`;
      g.fillStyle = m.color; g.textAlign = m.align; g.textBaseline = 'alphabetic';
      m.lines.forEach((l, k) => g.fillText(l, m.x, m.y + k * m.lead + m.lead * 0.5 + m.px * 0.355));
    } else {
      const picture = pictures(m.file);
      if (picture) g.drawImage(picture, m.at.x, m.at.y, m.at.w, m.at.h);
      else { g.fillStyle = 'rgba(128,128,140,.2)'; g.fillRect(m.at.x, m.at.y, m.at.w, m.at.h); }
    }
  }
}

export interface Shot { night: boolean; hand: boolean; paper: boolean; pictures: Pictures; /** Only this part of the board. */ area?: Rect }
const areaOf = (items: Item[], find: Finder, area?: Rect): Rect => area ?? grown(around(items.map(i => { const b = boxOf(i, find); return i.kind === 'frame' ? { ...b, y: b.y - 30, h: b.h + 30 } : b; })), 40);
const finder = (items: Item[]): Finder => { const all = new Map(items.map(i => [i.id, i])); return id => all.get(id); };
/** Frames go underneath whatever the order. */
export const stacked = (items: Item[]): Item[] => [...items.filter(i => i.kind === 'frame'), ...items.filter(i => i.kind !== 'frame')];

export function toCanvas(items: Item[], shot: Shot, scale = 2): HTMLCanvasElement {
  const find = finder(items), a = areaOf(items, find, shot.area), k = Math.min(scale, 12_000 / Math.max(a.w, a.h), Math.sqrt(80e6 / (a.w * a.h)));
  const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(a.w * k)), height: Math.max(1, Math.round(a.h * k)) }), g = c.getContext('2d')!, how = { tones: shot.night ? NIGHT : DAY, night: shot.night, ruler: rulerFor(shot.hand), find };
  if (shot.paper) { g.fillStyle = shot.night ? PAPER.night : PAPER.day; g.fillRect(0, 0, c.width, c.height); }
  g.setTransform(k, 0, 0, k, -a.x * k, -a.y * k);
  for (const i of stacked(items)) paint(g, dress(i, how), shot.hand, shot.pictures);
  return c;
}
export const toPng = (items: Item[], shot: Shot, scale?: number): Promise<Blob> => new Promise((ok, no) => toCanvas(items, shot, scale).toBlob(b => (b ? ok(b) : no(new Error('png'))), 'image/png'));

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!), r = (v: number) => Math.round(v * 100) / 100;
export function toSvg(items: Item[], shot: Omit<Shot, 'pictures'>, pictures: (file: string) => string | undefined, ruler = rulerFor(shot.hand)): string {
  const find = finder(items), a = areaOf(items, find, shot.area), how = { tones: shot.night ? NIGHT : DAY, night: shot.night, ruler, find };
  const one = (m: Mark): string => {
    if (m.t === 'path') return `<path d="${m.d}" fill="${m.fill ?? 'none'}"${m.stroke ? ` stroke="${m.stroke}" stroke-width="${m.width}" stroke-linecap="round" stroke-linejoin="round"` : ''}${m.dash ? ` stroke-dasharray="${m.dash.map(r).join(' ')}"` : ''}${m.alpha !== undefined ? ` opacity="${m.alpha}"` : ''}${m.shade ? ' filter="url(#s)"' : ''}/>`;
    if (m.t === 'image') { const href = pictures(m.file); return href ? `<image href="${href}" x="${r(m.at.x)}" y="${r(m.at.y)}" width="${r(m.at.w)}" height="${r(m.at.h)}" preserveAspectRatio="none"/>` : ''; }
    return `<text font-size="${r(m.px)}" font-weight="${m.bold ? 600 : 500}" fill="${m.color}"${m.align === 'center' ? ' text-anchor="middle"' : ''}>${m.lines.map((l, k) => `<tspan x="${r(m.x)}" y="${r(m.y + k * m.lead + m.lead * 0.5 + m.px * 0.355)}">${esc(l) || ' '}</tspan>`).join('')}</text>`;
  };
  const body = stacked(items).flatMap(i => dress(i, how)).map(one).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${r(a.x)} ${r(a.y)} ${r(a.w)} ${r(a.h)}" width="${r(a.w)}" height="${r(a.h)}" font-family="${esc(fontOf(shot.hand)).replace(/&quot;/g, "'")}">\n<filter id="s" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="5" stdDeviation="6" flood-opacity=".22"/></filter>\n${shot.paper ? `<rect x="${r(a.x)}" y="${r(a.y)}" width="${r(a.w)}" height="${r(a.h)}" fill="${shot.night ? PAPER.night : PAPER.day}"/>\n` : ''}${body}\n</svg>`;
}
