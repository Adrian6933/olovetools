import type { ColorSpace, Design, Filter, Gradient, Layer, Light } from '../types';
import { withAlpha } from './color';

export type Pair = [string, string];
const n = (v: number) => String(Math.round(v * 1000) / 1000), px = (v: number) => v ? `${n(v)}px` : '0';
const EASE = [0, 0.28, 0.5, 0.74, 1];
/** One light makes several shadows: tight and dark near the element, wide and faint far from it. */
export function cast(l: Light): Layer[] { if (l.height <= 0 || l.alpha <= 0) return []; const count = l.height < 6 ? 2 : l.height < 16 ? 3 : 5; return Array.from({ length: count }, (_, i) => { const k = EASE[Math.round(((i + 1) / count) * 4)] ** 1.6, r = (v: number) => Math.round(v * 10) / 10 || 0; return { x: r(-l.x * l.height * k), y: r(-l.y * l.height * k), blur: r(l.height * k * (0.5 + 2.5 * l.soft)), spread: 0, color: l.color, alpha: Math.round((l.alpha / count) * (1.5 - 0.6 * (i / count)) * 1000) / 1000, inset: false }; }); }
export const layersOf = (d: Design): Layer[] => !d.shadow.on ? [] : d.shadow.mode === 'light' ? cast(d.shadow.light) : d.shadow.layers;
const layer = (l: Layer, c: ColorSpace, tight = false) => `${l.inset ? 'inset ' : ''}${px(l.x)} ${px(l.y)} ${px(l.blur)}${l.spread ? ` ${px(l.spread)}` : ''} ${withAlpha(l.color, l.alpha, c, tight)}`;

export function gradientCss(g: Gradient, c: ColorSpace, tight = false): string {
  const sep = tight ? ',' : ', ', mix = g.mix === 'srgb' ? '' : ` in ${g.mix}`, at = g.x === 50 && g.y === 50 ? '' : ` at ${n(g.x)}% ${n(g.y)}%`, stops = [...g.stops].sort((a, b) => a.at - b.at).map(s => `${withAlpha(s.color, s.alpha, c, tight)} ${n(s.at)}%`).join(sep), head = g.kind === 'linear' ? `${n(g.angle)}deg${mix}` : g.kind === 'radial' ? `circle${at}${mix}` : `from ${n(g.angle)}deg${at}${mix}`;
  return `${g.repeat ? 'repeating-' : ''}${g.kind}-gradient(${head}${sep}${stops})`;
}
export const radiusCss = (d: Design): string => { const { mode, px: q, blob: [a, b, c, e] } = d.corners; if (mode === 'blob') return `${n(a)}% ${n(100 - a)}% ${n(100 - c)}% ${n(c)}% / ${n(e)}% ${n(b)}% ${n(100 - b)}% ${n(100 - e)}%`; const same = q.every(v => v === q[0]); return same ? px(q[0]) : q.map(px).join(' '); };
export function filterCss(f: Filter): string { const out: string[] = [], pct = (name: string, v: number, off: number) => v !== off && out.push(`${name}(${n(v / 100)})`); if (f.blur) out.push(`blur(${px(f.blur)})`); pct('brightness', f.brightness, 100); pct('contrast', f.contrast, 100); pct('saturate', f.saturate, 100); if (f.hue) out.push(`hue-rotate(${n(f.hue)}deg)`); pct('grayscale', f.grayscale, 0); pct('sepia', f.sepia, 0); pct('invert', f.invert, 0); pct('opacity', f.opacity, 100); return out.join(' '); }
const glassCss = (g: Design['glass']) => [`blur(${px(g.blur)})`, ...(g.saturate !== 100 ? [`saturate(${n(g.saturate / 100)})`] : []), ...(g.brightness !== 100 ? [`brightness(${n(g.brightness / 100)})`] : [])].join(' ');
export const clipCss = (p: Array<[number, number]>): string => `polygon(${p.map(([x, y]) => `${n(x)}% ${n(y)}%`).join(', ')})`;
export const easeCss = (e: Design['move']['ease']): string => `cubic-bezier(${e.map(n).join(', ')})`;

const LOOP: Record<Exclude<Design['move']['loop'], 'none'>, Array<[string, Pair[]]>> = {
  float: [['50%', [['transform', 'translateY(-10px)']]]], pulse: [['50%', [['transform', 'scale(1.05)']]]], tilt: [['0%, 100%', [['transform', 'rotate(-2deg)']]], ['50%', [['transform', 'rotate(2deg)']]]], spin: [['to', [['transform', 'rotate(360deg)']]]], flow: [['0%, 100%', [['background-position', '0% 50%']]], ['50%', [['background-position', '100% 50%']]]],
};
export interface Sheet { base: Pair[]; hover: Pair[]; frames: Array<[string, Pair[]]>; loop: string }

/** Everything the design says, as CSS. Only what is on gets written. */
export function sheetOf(d: Design, c: ColorSpace = 'hex', tight = false): Sheet {
  const base: Pair[] = [], text = d.subject === 'text', flow = d.move.loop === 'flow' && d.fill.kind === 'gradient', paint = d.fill.kind === 'gradient' ? gradientCss(d.fill.gradient, c, tight) : d.fill.kind === 'plain' ? withAlpha(d.fill.color, d.fill.alpha, c, tight) : '', layers = layersOf(d), sep = tight ? ',' : ', ';
  if (d.subject === 'button') base.push(['padding', `${px(Math.round(d.text.size * 0.85))} ${px(Math.round(d.text.size * 1.6))}`], ['color', withAlpha(d.text.color, 1, c, tight)], ['font', `${d.text.weight} ${d.text.size}px/1.2 system-ui, sans-serif`]);
  if (text) { base.push(['font', `${d.text.weight} ${d.text.size}px/1.1 system-ui, sans-serif`]); if (d.fill.kind === 'gradient') base.push(['background', paint], ...(flow ? [['background-size', '200% 200%'] as Pair] : []), ['-webkit-background-clip', 'text'], ['background-clip', 'text'], ['color', 'transparent']); else if (paint) base.push(['color', paint]); const out = [...(d.filter.on ? [filterCss(d.filter)] : []), ...(d.fill.kind === 'gradient' ? layers.filter(l => !l.inset).slice(-2).map(l => `drop-shadow(${px(l.x)} ${px(l.y)} ${px(l.blur / 2)} ${withAlpha(l.color, l.alpha, c, tight)})`) : [])].filter(Boolean).join(' '); if (d.fill.kind !== 'gradient' && layers.length) base.push(['text-shadow', layers.filter(l => !l.inset).map(l => layer({ ...l, spread: 0 }, c, tight)).join(sep)]); if (out) base.push(['filter', out]); }
  else {
    const edge = d.border.on && d.border.width > 0, two = edge && d.border.to, solid = d.fill.kind === 'gradient' ? paint : `linear-gradient(${paint || 'transparent'}${sep}${paint || 'transparent'})`;
    if (two) base.push(['background', `${solid} padding-box${sep}linear-gradient(135deg${sep}${withAlpha(d.border.color, d.border.alpha, c, tight)}${sep}${withAlpha(d.border.to!, d.border.alpha, c, tight)}) border-box`]); else if (paint) base.push(['background', paint]); if (flow) base.push(['background-size', '200% 200%']);
    if (edge) base.push(['border', two ? `${px(d.border.width)} solid transparent` : `${px(d.border.width)} ${d.border.style} ${withAlpha(d.border.color, d.border.alpha, c, tight)}`]); else if (d.subject === 'button') base.push(['border', '0']);
    const r = radiusCss(d); if (r !== '0') base.push(['border-radius', r]); if (d.corners.smooth && d.corners.mode === 'corners' && r !== '0') base.push(['corner-shape', 'squircle']); if (layers.length) base.push(['box-shadow', layers.map(l => layer(l, c, tight)).join(sep)]);
    if (d.glass.on) base.push(['-webkit-backdrop-filter', glassCss(d.glass)], ['backdrop-filter', glassCss(d.glass)]); const f = d.filter.on ? filterCss(d.filter) : ''; if (f) base.push(['filter', f]); if (d.clip.on && d.clip.points.length > 2) base.push(['clip-path', clipCss(d.clip.points)]);
  }
  if (d.subject === 'button') base.push(['cursor', 'pointer']); const m = d.move, hover: Pair[] = []; if (m.hover) { const to = [m.lift ? `translateY(${px(-m.lift)})` : '', m.scale !== 1 ? `scale(${n(m.scale)})` : '', m.turn ? `rotate(${n(m.turn)}deg)` : ''].filter(Boolean).join(' '); if (to) hover.push(['transform', to]); if (m.lift > 0 && d.shadow.on && d.shadow.mode === 'light' && !text) hover.push(['box-shadow', cast({ ...d.shadow.light, height: d.shadow.light.height + m.lift * 2 }).map(l => layer(l, c, tight)).join(sep)]); if (hover.length) base.push(['transition', hover.map(([p]) => `${p} ${n(m.seconds)}s ${easeCss(m.ease)}`).join(sep)]); }
  const loop = m.loop === 'none' || (m.loop === 'flow' && !flow) ? '' : m.loop; if (loop) base.push(['animation', `${loop} ${n(m.every)}s ${loop === 'spin' ? 'linear' : 'ease-in-out'} infinite`]);
  return { base, hover, frames: loop ? LOOP[loop as keyof typeof LOOP] : [], loop };
}

const camel = (p: string) => p.replace(/^-webkit-/, 'Webkit-').replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()), body = (p: Pair[], pad: string) => p.map(([k, v]) => `${pad}${k}: ${v};`).join('\n');
/** Layers and stops go one per line when the line would be too long to read. */
const airy = ([k, v]: Pair): Pair => v.length > 90 && /,/.test(v) && (k === 'box-shadow' || k === 'text-shadow') ? [k, `\n    ${v.split(/,\s*(?![^(]*\))/).join(',\n    ')}`] : [k, v];
export type Format = 'css' | 'tailwind' | 'react';
const SHORT: Record<string, (v: string) => string> = { background: v => `bg-[${v}]`, 'border-radius': v => `rounded-[${v}]`, 'box-shadow': v => `shadow-[${v}]`, cursor: v => `cursor-${v}` };
const wind = ([k, v]: Pair) => (/^[\w.%#(),-]+$/.test(v.replace(/\s+/g, '_')) && SHORT[k] && !(k === 'background' && /\sin\s|padding-box/.test(v)) ? SHORT[k] : (q: string) => `[${k}:${q}]`)(v.replace(/,\s+/g, ',').replace(/\s+/g, '_'));
export function write(d: Design, as: Format, c: ColorSpace, name = 'element'): string {
  const s = sheetOf(d, c, as === 'tailwind'), id = name.replace(/^[.#]/, '').replace(/[^\w-]/g, '-') || 'element', frames = s.loop ? `@keyframes ${s.loop} {\n${s.frames.map(([at, p]) => `  ${at} { ${p.map(([k, v]) => `${k}: ${v};`).join(' ')} }`).join('\n')}\n}` : '';
  if (as === 'tailwind') { const list = [...s.base.filter(([k]) => k !== '-webkit-backdrop-filter' && k !== '-webkit-background-clip').map(p => p[0] === 'background-clip' ? 'bg-clip-text' : p[1] === 'transparent' && p[0] === 'color' ? 'text-transparent' : wind(p)), ...s.hover.map(p => `hover:${wind(p)}`), ...(s.hover.length || s.loop ? ['motion-reduce:transition-none', ...(s.loop ? ['motion-reduce:animate-none'] : [])] : [])].join(' '); return frames ? `${list}\n\n/* CSS */\n${frames}` : list; }
  if (as === 'react') { const obj = (p: Pair[], v: string) => `const ${v} = {\n${p.map(([k, x]) => `  ${camel(k)}: ${JSON.stringify(x).replace(/^"|"$/g, "'").replace(/\\"/g, '"')},`).join('\n')}\n};`; return [obj(s.base, 'style'), s.hover.length ? obj(s.hover, 'hover') : '', frames ? `/* CSS */\n${frames}` : ''].filter(Boolean).join('\n\n'); }
  return [`.${id} {\n${body(s.base.map(airy), '  ')}\n}`, s.hover.length ? `.${id}:hover {\n${body(s.hover.map(airy), '  ')}\n}` : '', frames, s.hover.length || s.loop ? `@media (prefers-reduced-motion: reduce) {\n  .${id} {${s.hover.length ? ' transition: none;' : ''}${s.loop ? ' animation: none;' : ''} }\n}` : ''].filter(Boolean).join('\n\n');
}
/** The same rules for the page, inside the given name. */
export const live = (d: Design, name: string, still = false): string => { const s = sheetOf(d), skip = (p: Pair) => !(still && (p[0] === 'animation' || p[0] === 'transition')); return `.${name}{${s.base.filter(skip).map(([k, v]) => `${k}:${v}`).join(';')}}${still ? '' : `.${name}:hover{${s.hover.map(([k, v]) => `${k}:${v}`).join(';')}}${s.loop ? `@keyframes ${s.loop}{${s.frames.map(([at, p]) => `${at}{${p.map(([k, v]) => `${k}:${v}`).join(';')}}`).join('')}}` : ''}`}`; };
