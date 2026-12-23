/** Turns formatted text (a web page, an e-mail, Word, Google Docs, a spreadsheet) into Markdown. */
import { tableText, type Table } from './table';

const SKIP = new Set(['SCRIPT', 'STYLE', 'HEAD', 'TITLE', 'META', 'LINK', 'TEMPLATE', 'NOSCRIPT', 'BUTTON', 'SVG', 'svg', 'IFRAME', 'FORM', 'NAV']);
const BLOCK = new Set(['ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'BODY', 'DD', 'DETAILS', 'DIV', 'DL', 'DT', 'FIGCAPTION', 'FIGURE', 'FOOTER', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HEADER', 'HR', 'LI', 'MAIN', 'OL', 'P', 'PRE', 'SECTION', 'SUMMARY', 'TABLE', 'UL']);
const escape = (s: string) => s.replace(/([\\`*_[\]<>])/g, (c, _, at: number, all: string) => (c === '_' && /\w/.test(all[at - 1] ?? '') && /\w/.test(all[at + 1] ?? '') ? c : `\\${c}`)).replace(/~~|==/g, m => `\\${m[0]}\\${m[0]}`);
/** Markers have to touch the words, never the spaces around them. */
const around = (mark: string, s: string) => { const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s)!; return m[2] ? `${m[1]}${mark}${m[2]}${mark}${m[3]}` : s; };
const longest = (s: string) => Math.max(0, ...(s.match(/`+/g) ?? []).map(r => r.length));

export function toMarkdown(html: string): string {
  const root = new DOMParser().parseFromString(html.replace(/<!--(Start|End)Fragment-->/g, '').replace(/<o:p>.*?<\/o:p>/gs, ''), 'text/html').body, images: string[] = [];
  interface Style { bold: boolean; italic: boolean; strike: boolean }
  const styleOf = (e: HTMLElement, on: Style): Style => {
    const w = e.style.fontWeight, tag = e.tagName, heading = /^H[1-6]$/.test(tag);
    return {
      // Google Docs wraps the whole document in <b style="font-weight:normal">.
      bold: heading ? on.bold : w ? w === 'bold' || +w >= 600 : on.bold || tag === 'B' || tag === 'STRONG',
      italic: e.style.fontStyle ? e.style.fontStyle === 'italic' : on.italic || tag === 'I' || tag === 'EM' || tag === 'CITE',
      strike: on.strike || tag === 'S' || tag === 'DEL' || tag === 'STRIKE' || /line-through/.test(e.style.textDecoration + e.style.textDecorationLine),
    };
  };
  const plain: Style = { bold: false, italic: false, strike: false };
  const inline = (n: Node, on: Style): string => {
    if (n.nodeType === 3) return escape((n.nodeValue ?? '').replace(/[\s\u00a0]+/g, ' '));
    if (n.nodeType !== 1 || SKIP.has(n.nodeName)) return '';
    const e = n as HTMLElement, tag = e.tagName;
    if (tag === 'BR') return '\n';
    if (tag === 'IMG') return image(e as HTMLImageElement);
    if (tag === 'INPUT') return (e as HTMLInputElement).type === 'checkbox' ? '' : '';
    if (tag === 'CODE' || tag === 'KBD' || tag === 'SAMP' || tag === 'TT') { const c = (e.textContent ?? '').replace(/\s+/g, ' '), f = '`'.repeat(longest(c) + 1), gap = /^`|`$/.test(c) ? ' ' : ''; return c.trim() ? `${f}${gap}${c}${gap}${f}` : c; }
    const now = styleOf(e, on); let s = Array.from(e.childNodes).map(c => inline(c, now)).join('');
    if (now.strike && !on.strike) s = around('~~', s); if (now.italic && !on.italic) s = around('*', s); if (now.bold && !on.bold) s = around('**', s); if (tag === 'MARK') s = around('==', s);
    if (tag === 'A') { const href = e.getAttribute('href') ?? '', words = s.trim(); if (!words) return ''; if (!href || /^(javascript|file|about):/i.test(href) || (href.startsWith('#') && href.length < 2)) return s; return e.textContent?.trim() === href ? `<${href}>`.replace(/^<(?!https?:|mailto:)(.*)>$/, '[$1]($1)') : `${/^\s/.test(s) ? ' ' : ''}[${words}](${href.replace(/[() ]/g, encodeURIComponent).replace(/\(/g, '%28').replace(/\)/g, '%29')})${/\s$/.test(s) ? ' ' : ''}`; }
    return s;
  };
  const image = (e: HTMLImageElement): string => { const src = e.getAttribute('src') ?? '', alt = (e.alt || '').replace(/[[\]\n]/g, ' ').trim(); if (!src || /^(file|blob|cid|about):/i.test(src)) return alt; if (src.startsWith('data:')) { images.push(src); return `![${alt}][image-${images.length}]`; } return `![${alt}](${src.replace(/ /g, '%20').replace(/\)/g, '%29')})`; };
  const lines = (s: string) => s.replace(/[ \t]*\n[ \t]*/g, '\n').replace(/\n+$/, '').trim().replace(/\n/g, '  \n').replace(/^(\d+)([.)])(\s)/, '$1\\$2$3').replace(/^([-+#])(\s)/, '\\$1$2');
  const list = (e: HTMLElement): string => {
    const ordered = e.tagName === 'OL'; let n = +(e.getAttribute('start') ?? 1), out: string[] = [];
    for (const c of Array.from(e.children) as HTMLElement[]) {
      // Word and Google Docs put nested lists next to the item, not inside it.
      if (c.tagName === 'UL' || c.tagName === 'OL') { out.push(list(c).replace(/^(?=.)/gm, ordered ? '   ' : '  ')); continue; }
      if (c.tagName !== 'LI') continue;
      const box = c.querySelector<HTMLInputElement>(':scope > input[type=checkbox], :scope > label > input[type=checkbox], :scope > p > input[type=checkbox]') ?? (c.getAttribute('role') === 'checkbox' ? { checked: c.getAttribute('aria-checked') === 'true' } : null), mark = `${ordered ? `${n++}.` : '-'} ${box ? `[${box.checked ? 'x' : ' '}] ` : ''}`, pad = ' '.repeat(ordered ? mark.length : 2);
      const body = blocks(c).join('\n\n').replace(/\n\n(?=\s*(?:[-*+]|\d+\.) )/g, '\n'); out.push(mark + body.replace(/\n(?=.)/g, `\n${pad}`));
    }
    return out.join('\n');
  };
  const table = (e: HTMLTableElement): string => {
    const rows = Array.from(e.rows).map(r => Array.from(r.cells).flatMap(c => [(blocks(c).join('<br>') || '').replace(/ *\n/g, '<br>').replace(/\|/g, '\\|'), ...Array<string>(Math.max(0, c.colSpan - 1)).fill('')])).filter(r => r.length);
    if (!rows.length) return ''; if (rows.length === 1 && rows[0].length === 1) return rows[0][0].replace(/<br>/g, '\n\n').replace(/\\\|/g, '|');
    // The first row already stands out as the heading.
    if (rows[0].every(c => !c || /^\*\*[^*]+\*\*$/.test(c))) rows[0] = rows[0].map(c => c.slice(2, -2));
    const wide = Math.max(...rows.map(r => r.length)), align = Array.from({ length: wide }, (_, i) => { const c = e.rows[Math.min(1, e.rows.length - 1)].cells[i], a = c?.style.textAlign || c?.getAttribute('align'); return a === 'center' || a === 'right' ? a : 'left'; }) as Table['align'];
    return tableText({ rows: rows.map(r => Array.from({ length: wide }, (_, i) => r[i] ?? '')), align });
  };
  const blocks = (e: HTMLElement): string[] => {
    const out: string[] = []; let run = ''; const flush = () => { const s = lines(run); if (s) out.push(s); run = ''; };
    for (const c of Array.from(e.childNodes)) {
      const el = c as HTMLElement, tag = c.nodeName;
      if (c.nodeType !== 1 || (!BLOCK.has(tag) && !el.querySelector?.('p,div,ul,ol,table,pre,blockquote,h1,h2,h3,h4,h5,h6,hr'))) { run += inline(c, plain); continue; }
      if (SKIP.has(tag)) continue; flush(); const depth = /^H([1-6])$/.exec(tag) ?? (el.getAttribute('role') === 'heading' ? [0, el.getAttribute('aria-level') ?? '2'] : null);
      if (depth) { const s = lines(inlineAll(el)).replace(/\s*\n/g, ' '); if (s) out.push(`${'#'.repeat(+depth[1])} ${s}`); }
      else if (tag === 'UL' || tag === 'OL') { const s = list(el); if (s) out.push(s); }
      else if (tag === 'HR') out.push('---');
      else if (tag === 'PRE') { const code = (el.textContent ?? '').replace(/\n$/, ''), f = '`'.repeat(Math.max(3, longest(code) + 1)); out.push(`${f}${/(?:language|lang|highlight-source)-([\w+#-]+)/.exec(`${el.className} ${el.querySelector('code')?.className ?? ''}`)?.[1] ?? ''}\n${code}\n${f}`); }
      else if (tag === 'BLOCKQUOTE') { const s = blocks(el).join('\n\n'); if (s) out.push(s.replace(/^/gm, '> ').replace(/ +$/gm, '')); }
      else if (tag === 'TABLE') { const s = table(el as HTMLTableElement); if (s) out.push(s); }
      else out.push(...blocks(el));
    }
    flush(); return out;
  };
  const inlineAll = (e: HTMLElement) => Array.from(e.childNodes).map(c => inline(c, plain)).join('');
  const text = blocks(root).join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
  return images.length ? `${text}\n\n${images.map((src, i) => `[image-${i + 1}]: ${src}`).join('\n')}\n` : text && `${text}\n`;
}
/** Whether a paste carries formatting worth keeping, and not only the colours of a code editor. */
export const worthConverting = (html: string): boolean => /<(h[1-6]|ul|ol|table|strong|b|em|i|a|blockquote|img|pre|code)[\s>]/i.test(html) && !/vscode|monaco|data-pm-slice="0 0 \[\]"><\/?(?!p)/i.test(html.slice(0, 600));
