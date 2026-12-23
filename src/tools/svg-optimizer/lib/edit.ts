/** Small, safe edits on a finished SVG: its colours and the size written on its first tag. */
const PAINT = /((?:^|[\s"';{])(?:fill|stroke|stop-color|flood-color|lighting-color|color)\s*(?:=\s*["']|:\s*))([^"';}<>]+)/gi;
const usable = (v: string) => { const c = v.trim().toLowerCase(); return c && !/^(none|inherit|transparent|currentcolor|url\(|context-|var\()/.test(c); };
let probe: CanvasRenderingContext2D | null = null;
/** Any CSS colour as #rrggbb, or empty when it is not a colour. */
export function toHex(v: string): string {
  probe ??= document.createElement('canvas').getContext('2d'); const g = probe!; g.fillStyle = '#010203'; g.fillStyle = v.trim(); const out = String(g.fillStyle); if (out === '#010203' && v.trim() !== '#010203') return '';
  if (out.startsWith('#')) return out; const n = out.match(/[\d.]+/g); return n ? `#${n.slice(0, 3).map(x => Math.round(Number(x)).toString(16).padStart(2, '0')).join('')}` : '';
}
export interface Tint { hex: string; uses: number }
/** The colours of the drawing, most used first. */
export function coloursOf(svg: string): Tint[] {
  const n = new Map<string, number>(); for (const m of svg.matchAll(PAINT)) if (usable(m[2])) { const h = toHex(m[2]); if (h) n.set(h, (n.get(h) ?? 0) + 1); }
  return [...n].map(([hex, uses]) => ({ hex, uses })).sort((a, b) => b.uses - a.uses);
}
export interface Edits { swap: Record<string, string>; /** Every paint follows the colour of the text around it. */ inherit: boolean; /** Written on the first tag. Empty removes it, null leaves it alone. */ size: number | '' | null }
const setAttr = (tag: string, name: string, value: string) => { const clean = tag.replace(new RegExp(`\\s${name}\\s*=\\s*("[^"]*"|'[^']*')`, 'i'), ''); return value ? clean.replace(/^<svg/i, `<svg ${name}="${value}"`) : clean; };
export function edit(svg: string, e: Edits): string {
  let out = svg;
  if (e.inherit || Object.keys(e.swap).length) out = out.replace(PAINT, (all, before: string, v: string) => { if (!usable(v)) return all; if (e.inherit) return `${before}currentColor`; const to = e.swap[toHex(v)]; return to ? before + to : all; });
  const root = out.match(/<svg\b[^>]*>/i)?.[0]; if (!root) return out; let tag = root;
  if (e.inherit && !/\sfill\s*=/i.test(tag)) tag = setAttr(tag, 'fill', 'currentColor');
  if (e.size !== null) {
    const num = (n: string) => Number(tag.match(new RegExp(`\\s${n}\\s*=\\s*["']([\\d.]+)(?:px)?["']`, 'i'))?.[1] ?? 0), w = num('width'), h = num('height');
    // Without a viewBox the drawing would not scale, so one is made from its size.
    if (!/\sviewBox\s*=/i.test(tag) && w && h) tag = setAttr(tag, 'viewBox', `0 0 ${w} ${h}`);
    const box = tag.match(/\sviewBox\s*=\s*["']([^"']+)["']/i)?.[1].trim().split(/[\s,]+/).map(Number), r = box?.[2] && box[3] ? box[3] / box[2] : w && h ? h / w : 1;
    tag = setAttr(setAttr(tag, 'height', e.size ? String(Math.round(e.size * r * 100) / 100) : ''), 'width', e.size ? String(e.size) : '');
  }
  return out.replace(root, tag);
}
export function sizeOf(svg: string): { width: number; height: number } {
  const tag = svg.match(/<svg\b[^>]*>/i)?.[0] ?? '', num = (n: string) => Number(tag.match(new RegExp(`\\s${n}\\s*=\\s*["']([\\d.]+)`, 'i'))?.[1] ?? 0), box = tag.match(/\sviewBox\s*=\s*["']([^"']+)["']/i)?.[1].trim().split(/[\s,]+/).map(Number);
  return { width: num('width') || box?.[2] || 300, height: num('height') || box?.[3] || 150 };
}
