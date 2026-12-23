import { parseTable } from '../../../lib/table';

export type Side = 'left' | 'center' | 'right';
export interface Table { rows: string[][]; align: Side[] }
/** Columns a character takes up in a fixed-width font: two for Chinese, Japanese, Korean and emoji. */
const width = (s: string): number => { let n = 0; for (const c of s) n += /\p{M}|\u200d|\ufe0f/u.test(c) ? 0 : /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]|\p{Extended_Pictographic}/u.test(c) ? 2 : 1; return n; };
const fill = (s: string, w: number, a: Side) => { const gap = Math.max(0, w - width(s)), left = a === 'right' ? gap : a === 'center' ? gap >> 1 : 0; return ' '.repeat(left) + s + ' '.repeat(gap - left); };

/** Markdown with the columns lined up, so that the source can be read too. Cells arrive already escaped. */
export function tableText({ rows, align }: Table, compact = false): string {
  const wide = align.length, w = align.map((_, i) => (compact ? 3 : Math.min(60, Math.max(3, ...rows.map(r => width(r[i] ?? '')))))), line = (r: string[]) => `| ${Array.from({ length: wide }, (_, i) => (compact ? r[i] ?? '' : fill(r[i] ?? '', w[i], align[i]))).join(' | ')} |`;
  const rule = `| ${align.map((a, i) => (a === 'left' ? '-'.repeat(w[i]) : a === 'right' ? `${'-'.repeat(w[i] - 1)}:` : `:${'-'.repeat(w[i] - 2)}:`)).join(' | ')} |`;
  return [line(rows[0] ?? []), rule, ...rows.slice(1).map(line)].join('\n');
}
export const cellToText = (s: string) => s.replace(/\\\|/g, '|').replace(/<br\s*\/?>/gi, '\n'), textToCell = (s: string) => s.trim().replace(/\|/g, '\\|').replace(/\n/g, '<br>');
const cells = (l: string) => l.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '').split(/(?<!\\)\|/).map(c => c.trim()), RULE = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

/** The table the caret is in, with the stretch of text it takes up. */
export function tableAt(text: string, at: number): (Table & { from: number; to: number }) | null {
  const lines = text.split('\n'); let n = 0, pos = 0; while (n < lines.length - 1 && pos + lines[n].length < at) pos += lines[n++].length + 1;
  if (!lines[n]?.includes('|')) return null; let a = n, b = n; while (a > 0 && lines[a - 1].includes('|')) a--; while (b < lines.length - 1 && lines[b + 1].includes('|')) b++;
  const rule = lines.slice(a, b + 1).findIndex(l => RULE.test(l) && l.includes('-')); if (rule < 1) return null; a += rule - 1;
  const side = cells(lines[a + 1]).map((c): Side => (c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : 'left')), rows = [cells(lines[a]), ...lines.slice(a + 2, b + 1).map(cells)], wide = Math.max(side.length, ...rows.map(r => r.length)), from = lines.slice(0, a).reduce((s, l) => s + l.length + 1, 0);
  return { rows: rows.map(r => Array.from({ length: wide }, (_, i) => r[i] ?? '')), align: Array.from({ length: wide }, (_, i) => side[i] ?? 'left'), from, to: from + lines.slice(a, b + 1).join('\n').length };
}
/** Anything table-shaped: a Markdown table, a spreadsheet, a CSV. */
export function readTable(text: string): Table | null {
  const at = text.split('\n').findIndex((l, i, all) => l.includes('|') && RULE.test(all[i + 1] ?? '')), md = at >= 0 ? tableAt(text, text.split('\n').slice(0, at).join('\n').length + 1) : null;
  if (md) return { rows: md.rows.map(r => r.map(cellToText)), align: md.align };
  const rows = parseTable(text), wide = Math.max(0, ...rows.map(r => r.length)); if (!rows.length) return null;
  const grid = rows.slice(0, 500).map(r => Array.from({ length: Math.min(40, wide) }, (_, i) => r[i] ?? '')), number = (i: number) => grid.length > 1 && grid.slice(1).every(r => !r[i] || /^[-+]?[\d.,\s]+ ?[%€$£¥]?$|^[€$£¥] ?[\d.,]+$/.test(r[i])) && grid.slice(1).some(r => r[i]);
  return { rows: grid, align: grid[0].map((_, i) => (number(i) ? 'right' : 'left')) };
}
export const toTableHtml = ({ rows, align }: Table): string => { const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>'), row = (r: string[], tag: string) => `    <tr>\n${r.map((c, i) => `      <${tag}${align[i] === 'left' ? '' : ` style="text-align: ${align[i]}"`}>${esc(c)}</${tag}>`).join('\n')}\n    </tr>`; return `<table>\n  <thead>\n${row(rows[0], 'th')}\n  </thead>\n  <tbody>\n${rows.slice(1).map(r => row(r, 'td')).join('\n')}\n  </tbody>\n</table>`; };
export const toCsv = ({ rows }: Table): string => rows.map(r => r.map(c => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(',')).join('\r\n');
