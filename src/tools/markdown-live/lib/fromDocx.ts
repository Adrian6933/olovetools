import JSZip from 'jszip';
import { toMarkdown } from './fromHtml';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const kid = (e: Element | null | undefined, name: string): Element | null => (e ? Array.from(e.children).find(c => c.nodeName === name) ?? null : null), val = (e: Element | null) => e?.getAttribute('w:val') ?? '';
const on = (e: Element | null) => !!e && !['0', 'false', 'none'].includes(val(e));
const KINDS: Record<string, string> = { png: 'png', jpg: 'jpeg', jpeg: 'jpeg', gif: 'gif', webp: 'webp' };

/** Reads the structure of a Word document (headings, lists, tables, links, pictures) and writes it as Markdown. */
export async function docxToMarkdown(file: Blob): Promise<string> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer()), read = async (path: string) => { const f = zip.file(path); return f ? new DOMParser().parseFromString(await f.async('string'), 'application/xml') : null; };
  const [doc, styles, numbers, rels] = await Promise.all(['document.xml', 'styles.xml', 'numbering.xml', '_rels/document.xml.rels'].map(p => read(`word/${p}`))); if (!doc) throw new Error('not a document');
  const all = (d: Document | Element | null, n: string) => Array.from(d?.getElementsByTagName(n) ?? []);
  const depth = new Map<string, number>(), code = new Set<string>(), quote = new Set<string>();
  for (const s of all(styles, 'w:style')) { const id = s.getAttribute('w:styleId') ?? '', name = val(kid(s, 'w:name')).toLowerCase(), level = kid(kid(s, 'w:pPr'), 'w:outlineLvl'), h = /^heading (\d)/.exec(name); if (name === 'title') depth.set(id, 1); else if (h) depth.set(id, Math.min(6, +h[1])); else if (level && +val(level) < 6) depth.set(id, +val(level) + 1); if (/code|preformatted|macro/.test(name)) code.add(id); if (/quote/.test(name)) quote.add(id); }
  const abstract = new Map(all(numbers, 'w:abstractNum').map(a => [a.getAttribute('w:abstractNumId') ?? '', a])), ordered = new Map<string, boolean[]>();
  for (const n of all(numbers, 'w:num')) ordered.set(n.getAttribute('w:numId') ?? '', all(abstract.get(val(kid(n, 'w:abstractNumId'))) ?? null, 'w:lvl').map(l => !['bullet', 'none', ''].includes(val(kid(l, 'w:numFmt')))));
  const target = new Map(all(rels, 'Relationship').map(r => [r.getAttribute('Id') ?? '', r.getAttribute('Target') ?? ''])), pictures = new Map<string, string>();
  for (const [id, path] of target) { const kind = KINDS[path.split('.').pop()?.toLowerCase() ?? ''], f = kind ? zip.file(`word/${path.replace(/^\/?word\//, '')}`) : null; if (f) pictures.set(id, `data:image/${kind};base64,${await f.async('base64')}`); }
  const run = (r: Element): string => {
    const p = kid(r, 'w:rPr'); let s = '';
    for (const c of Array.from(r.children)) { if (c.nodeName === 'w:t') s += esc(c.textContent ?? ''); else if (c.nodeName === 'w:tab') s += ' '; else if (c.nodeName === 'w:br' || c.nodeName === 'w:cr') s += c.getAttribute('w:type') === 'page' ? '' : '<br>'; else if (c.nodeName === 'w:drawing' || c.nodeName === 'w:pict') { const id = all(c, 'a:blip')[0]?.getAttribute('r:embed') ?? all(c, 'v:imagedata')[0]?.getAttribute('r:id') ?? '', src = pictures.get(id); if (src) s += `<img alt="${esc(all(c, 'wp:docPr')[0]?.getAttribute('descr') ?? '')}" src="${src}">`; } }
    if (!s) return ''; if (code.has(val(kid(p, 'w:rStyle'))) && !s.includes('<')) return `<code>${s}</code>`; if (/courier|consolas|mono|menlo/i.test(kid(p, 'w:rFonts')?.getAttribute('w:ascii') ?? '') && !s.includes('<')) return `<code>${s}</code>`;
    if (on(kid(p, 'w:strike'))) s = `<s>${s}</s>`; if (kid(p, 'w:highlight') && val(kid(p, 'w:highlight')) !== 'none') s = `<mark>${s}</mark>`; if (on(kid(p, 'w:i'))) s = `<i>${s}</i>`; if (on(kid(p, 'w:b'))) s = `<b>${s}</b>`; return s;
  };
  const inside = (p: Element): string => Array.from(p.children).map(c => (c.nodeName === 'w:r' ? run(c) : c.nodeName === 'w:hyperlink' ? ((href, s) => (href && s ? `<a href="${esc(href)}">${s}</a>` : s))(target.get(c.getAttribute('r:id') ?? '') ?? '', inside(c)) : ['w:ins', 'w:smartTag', 'w:sdt', 'w:sdtContent', 'w:fldSimple'].includes(c.nodeName) ? inside(c) : '')).join('').replace(/<\/(b|i|s|mark)><\1>/g, '').replace(/<\/b>(\s*)<b>/g, '$1');
  const body = (e: Element): string => {
    let out = '', open: string[] = []; const shut = (to: number) => { while (open.length > to) out += `</li></${open.pop()}>`; };
    for (const c of Array.from(e.children)) {
      if (c.nodeName === 'w:tbl') { shut(0); out += `<table>${Array.from(c.children).filter(r => r.nodeName === 'w:tr').map(r => `<tr>${Array.from(r.children).filter(d => d.nodeName === 'w:tc').map(d => `<td colspan="${val(kid(kid(d, 'w:tcPr'), 'w:gridSpan')) || 1}" align="${{ center: 'center', right: 'right', end: 'right' }[val(kid(kid(kid(d, 'w:p'), 'w:pPr'), 'w:jc'))] ?? 'left'}">${body(d)}</td>`).join('')}</tr>`).join('')}</table>`; continue; }
      if (c.nodeName === 'w:sdt') { shut(0); const x = kid(c, 'w:sdtContent'); if (x) out += body(x); continue; } if (c.nodeName !== 'w:p') continue;
      const p = kid(c, 'w:pPr'), style = val(kid(p, 'w:pStyle')), s = inside(c), num = kid(p, 'w:numPr'), id = val(kid(num, 'w:numId')), h = depth.get(style);
      if (h && s) { shut(0); out += `<h${h}>${s.replace(/<\/?b>/g, '')}</h${h}>`; continue; }
      if (id && id !== '0' && s) { const level = Math.min(8, +val(kid(num, 'w:ilvl')) || 0), tag = ordered.get(id)?.[level] ? 'ol' : 'ul'; if (open.length > level + 1) shut(level + 1); if (open.length === level + 1) { if (open[level] === tag) out += '</li><li>'; else { shut(level); out += `<${tag}><li>`; open.push(tag); } } else while (open.length <= level) { out += `<${tag}><li>`; open.push(tag); } out += s; continue; }
      shut(0); if (!s) continue; out += code.has(style) ? `<pre>${s.replace(/<br>/g, '\n').replace(/<[^>]+>/g, '')}\n</pre>` : quote.has(style) ? `<blockquote><p>${s}</p></blockquote>` : `<p>${s}</p>`;
    }
    shut(0); return out;
  };
  const main = all(doc, 'w:body')[0]; return main ? toMarkdown(body(main).replace(/<\/pre><pre>/g, '').replace(/<\/blockquote><blockquote>/g, '')) : '';
}
