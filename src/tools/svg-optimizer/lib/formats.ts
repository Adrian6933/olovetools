import type { CodeLang } from '../../../components/ui';
import { componentNameFrom, toDataUri, toReactComponent } from './export';
import { sizeOf } from './edit';

export type Format = 'svg' | 'react' | 'vue' | 'svelte' | 'css' | 'html' | 'sprite';
export interface Piece { name: string; svg: string }
export const FORMATS: Array<{ id: Format; label: string; lang: CodeLang; ext: string }> = [
  { id: 'svg', label: 'SVG', lang: 'markup', ext: 'svg' }, { id: 'react', label: 'React', lang: 'javascript', ext: 'jsx' }, { id: 'vue', label: 'Vue', lang: 'markup', ext: 'vue' }, { id: 'svelte', label: 'Svelte', lang: 'markup', ext: 'svelte' },
  { id: 'css', label: 'CSS', lang: 'css', ext: 'css' }, { id: 'html', label: 'HTML', lang: 'markup', ext: 'html' }, { id: 'sprite', label: 'Sprite', lang: 'markup', ext: 'svg' },
];
const bare = (svg: string) => svg.replace(/<\?xml[^>]*>\s*/i, '').trim(), slug = (n: string) => n.replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'icon';
/** The drawing as code for the place it is going to. */
export function toCode(p: Piece, f: Format, all: Piece[] = [p]): string {
  const svg = bare(p.svg), id = slug(p.name);
  switch (f) {
    case 'svg': return svg;
    case 'react': return toReactComponent(svg, p.name);
    case 'vue': return `<template>\n  ${svg.replace(/^<svg/i, '<svg v-bind="$attrs"')}\n</template>\n`;
    case 'svelte': return svg.replace(/^<svg([^>]*?)(\/?)>/i, '<svg$1 {...$$$$restProps}$2>') + '\n';
    case 'css': { const { width, height } = sizeOf(svg); return `.${id} {\n  width: ${width}px;\n  height: ${height}px;\n  background: ${toDataUri(svg)} center / contain no-repeat;\n}\n`; }
    case 'html': { const { width, height } = sizeOf(svg); return `<img src=${toDataUri(svg).slice(4, -1)} width="${Math.round(width)}" height="${Math.round(height)}" alt="${componentNameFrom(p.name)}">\n`; }
    case 'sprite': return `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">\n${all.map(x => { const s = bare(x.svg), tag = s.match(/^<svg\b[^>]*>/i)?.[0] ?? '<svg>', { width, height } = sizeOf(s), box = tag.match(/viewBox=["'][^"']+["']/i)?.[0] ?? `viewBox="0 0 ${width} ${height}"`, more = [...tag.matchAll(/\s((?:fill|stroke)[\w-]*)=("[^"]*"|'[^']*')/gi)].map(m => ` ${m[1]}=${m[2]}`).join(''); return `  <symbol id="${slug(x.name)}" ${box}${more}>${s.slice(tag.length).replace(/<\/svg>\s*$/i, '')}</symbol>`; }).join('\n')}\n</svg>\n\n<svg width="24" height="24"><use href="#${id}"></use></svg>\n`;
  }
}
export async function toPng(svg: string, width: number): Promise<Blob> {
  const s = sizeOf(svg), h = Math.max(1, Math.round((width * s.height) / s.width)), i = new Image(), sized = svg.replace(/<svg\b([^>]*)>/i, (_, a: string) => `<svg${/viewBox/i.test(a) ? '' : ` viewBox="0 0 ${s.width} ${s.height}"`}${a.replace(/\s(width|height)\s*=\s*("[^"]*"|'[^']*')/gi, '')} width="${width}" height="${h}">`), url = URL.createObjectURL(new Blob([sized], { type: 'image/svg+xml' }));
  try { i.src = url; await i.decode(); const c = document.createElement('canvas'); c.width = width; c.height = h; c.getContext('2d')!.drawImage(i, 0, 0, width, h); return await new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('png'))))); } finally { URL.revokeObjectURL(url); }
}
