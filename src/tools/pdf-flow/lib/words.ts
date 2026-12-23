import type { PDFDocumentProxy } from 'pdfjs-dist';

interface Line { text: string; size: number; x: number; y: number; end: number; bold: boolean }
interface Item { str: string; transform: number[]; width: number; height: number; fontName: string; hasEOL: boolean }
const BULLET = /^\s*[•●○▪■◦‣·∙]\s*/, NUMBER = /^\s*(\d{1,3})[.)]\s+/;

function linesOf(items: Item[], bold: (font: string) => boolean): Line[] {
  const lines: Line[] = []; let now: Line | null = null;
  for (const it of items) {
    if (!it.str) continue; const [a, b, , , x, y] = it.transform, size = Math.hypot(a, b) || it.height;
    if (now && Math.abs(y - now.y) < Math.max(2, size * 0.45) && x > now.end - size * 2) { const gap = x - now.end; now.text += (gap > size * 0.16 && !/\s$/.test(now.text) && !/^\s/.test(it.str) ? ' ' : '') + it.str; now.end = x + it.width; if (it.str.trim()) { now.size = Math.max(now.size, size); now.bold &&= bold(it.fontName); } }
    else if (it.str.trim()) { now = { text: it.str, size, x, y, end: x + it.width, bold: bold(it.fontName) }; lines.push(now); }
  }
  return lines.map(l => ({ ...l, text: l.text.replace(/\s+/g, ' ').trim() })).filter(l => l.text);
}
const middle = (v: number[]) => (v.length ? v.sort((a, b) => a - b)[v.length >> 1] : 0);

/** The text of a document as paragraphs, titles and lists, in Markdown. Empty when the pages are only pictures. */
export async function toMarkdown(doc: PDFDocumentProxy): Promise<string> {
  const pages: Line[][] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i), { items } = await page.getTextContent(); await page.getOperatorList();
    const bold = (font: string) => { try { const f = page.commonObjs.get(font) as { name?: string; bold?: boolean } | null; return !!f?.bold || /bold|black|heavy|semibold/i.test(f?.name ?? ''); } catch { return false; } };
    pages.push(linesOf(items.filter((x): x is typeof x & Item => 'str' in x) as Item[], bold));
  }
  const all = pages.flat(), body = middle(all.flatMap(l => Array(Math.min(20, Math.ceil(l.text.length / 10))).fill(Math.round(l.size * 2) / 2)) as number[]), repeated = new Map<string, number>(); if (!all.length) return '';
  // The same line at the top or bottom of most pages is a header or a page number.
  const plain = (l: Line) => (l.size > body * 1.15 ? l.text : l.text.replace(/\d+/g, '#')); if (pages.length > 2) for (const p of pages) for (const l of new Set([p[0], p.at(-1)])) if (l) repeated.set(plain(l), (repeated.get(plain(l)) ?? 0) + 1);
  const sizes = [...new Set(all.filter(l => l.size > body * 1.15).map(l => Math.round(l.size)))].sort((a, b) => b - a), out: string[] = []; let para = '', last: Line | null = null, full = false;
  const flush = () => { if (para) out.push(para); para = ''; }, esc = (s: string) => s.replace(/([\\`*_[\]<>#|])/g, '\\$1');
  for (const [n, p] of pages.entries()) {
    const step = middle(p.slice(1).map((l, i) => p[i].y - l.y).filter(g => g > 0)) || body * 1.3, right = Math.max(...p.map(l => l.end)); if (n) last = null;
    for (const [i, l] of p.entries()) {
      if ((i === 0 || i === p.length - 1) && (repeated.get(plain(l)) ?? 0) > pages.length * 0.6) continue;
      const title = l.text.length < 140 && (l.size > body * 1.15 ? Math.min(3, sizes.indexOf(Math.round(l.size)) + 1 || 3) : 0), dot = BULLET.exec(l.text), num = NUMBER.exec(l.text);
      if (title) { const mark = `${'#'.repeat(title)} `; if (last && para.startsWith(mark) && last.y - l.y < l.size * 1.7 && last.y > l.y) para += ` ${esc(l.text)}`; else { flush(); para = mark + esc(l.text); } }
      else if (dot || num) { flush(); para = dot ? `- ${esc(l.text.replace(BULLET, ''))}` : `${num![1]}. ${esc(l.text.replace(NUMBER, ''))}`; }
      else {
        const text = esc(l.text), short = last && last.end < right - (right - Math.min(...p.map(q => q.x))) * 0.22, gap = last ? last.y - l.y : 0, joins = para && !para.startsWith('#') && (last ? gap > 0 && gap < step * 1.35 && !(short && /[.:;!?。]$/.test(last.text)) && last.bold === l.bold : full && !/[.:!?。]$/.test(para));
        if (joins) para = /[a-zà-ÿ]-$/i.test(para) && /^[a-zà-ÿ]/.test(text) ? para.slice(0, -1) + text : `${para}${/[\u3040-\u9fff]$/.test(para) && /^[\u3040-\u9fff]/.test(text) ? '' : ' '}${text}`; else { flush(); para = l.bold && l.text.length < 90 ? `**${text}**` : text; }
      }
      last = l; full = l.end > right - (right - Math.min(...p.map(q => q.x))) * 0.15;
    }
  }
  flush(); return out.map((b, i) => (/^(- |\d+\. )/.test(b) && /^(- |\d+\. )/.test(out[i + 1] ?? '') ? `${b}\n` : `${b}\n\n`)).join('').trim();
}
export const toPlain = (markdown: string): string => markdown.replace(/^#{1,3} /gm, '').replace(/^\*\*(.+)\*\*$/gm, '$1').replace(/^- /gm, '• ').replace(/\\([\\`*_[\]<>#|])/g, '$1');
