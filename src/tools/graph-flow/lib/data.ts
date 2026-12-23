import { guessSeparator, parseTable } from '../../../lib/table';
import type { Col, Grid, Kind, Look, Table } from '../types';

export const MAX_ROWS = 5000, MAX_COLS = 60;

/** Reads a number the way any spreadsheet writes it: `1.234,56`, `1,234.56`, `(12)`, `45 %`, `$3`. */
export function parseNumber(raw: string, mark?: ',' | '.'): number | null {
  let s = raw.trim(); if (!s) return null; let minus = false; if (/^\(.*\)$/.test(s)) { minus = true; s = s.slice(1, -1); }
  // A cell with words is a name, not a number: only units may go with it.
  if (/\p{L}{4,}/u.test(s) || /\d[^\d.,'\s]+\d|\p{L}\d/u.test(s.replace(/[eE][+-]?\d+$/, ''))) return null;
  s = s.replace(/[−–]/g, '-').replace(/[\s\u00a0\u202f\u2009']/g, '').replace(/[^\d.,\-+eE]/g, ''); if (!/\d/.test(s)) return null; s = s.replace(/[eE](?![+-]?\d)/g, '').replace(/^[eE]+/, '');
  const comma = s.lastIndexOf(','), dot = s.lastIndexOf('.'), thousands = (c: string, least: number) => { const g = s.split(c); return g.length >= least && g.slice(1).every(x => x.length === 3); };
  if (comma > -1 && dot > -1) s = comma > dot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (comma > -1) s = thousands(',', mark === ',' ? 3 : 2) ? s.replace(/,/g, '') : s.replace(',', '.');
  // "1.100" can be read in two ways: the rest of the table settles it.
  else if (dot > -1 && thousands('.', mark === ',' ? 2 : 3)) s = s.replace(/\./g, '');
  const n = Number(s); return Number.isFinite(n) ? (minus ? -n : n) : null;
}
/** The decimal mark of the whole table, from the cells that leave no doubt. */
export function decimalMark(cells: string[]): ',' | '.' | undefined {
  let comma = 0, dot = 0;
  for (const raw of cells) { const s = raw.replace(/[^\d.,]/g, ''); if (/\.\d{3},\d/.test(s) || /^\d*,\d{1,2}$/.test(s) || /,\d{4,}$/.test(s)) comma++; else if (/,\d{3}\.\d/.test(s) || /^\d*\.\d{1,2}$/.test(s) || /\.\d{4,}$/.test(s)) dot++; }
  return comma > dot ? ',' : dot > comma ? '.' : undefined;
}

export const square = (g: Grid): Grid => { const n = Math.max(2, ...g.map(r => r.length)); return g.map(r => r.length === n ? r : [...r, ...Array<string>(n - r.length).fill('')]); };
const isNumber = (s: string, mark?: ',' | '.') => parseNumber(s, mark) !== null;
/** Turns any pasted table into a grid with a row of names and a column of names, adding the ones that are missing. */
export function toGrid(raw: string[][]): Grid {
  let g = raw.map(r => r.map(c => c.trim())).filter(r => r.some(Boolean)); if (!g.length) return []; const width = Math.max(...g.map(r => r.length)); g = g.map(r => [...r, ...Array<string>(width - r.length).fill('')]);
  g = g.map(r => r.slice(0, MAX_COLS + 1)).slice(0, MAX_ROWS + 1);
  const year = (s: string) => /^(1[5-9]|20)\d\d$/.test(s), first = g[0], numbers = first.filter(c => isNumber(c) && !year(c)).length;
  // Numbers all along the first row: the table came without names.
  if (width === 1 ? isNumber(first[0]) : numbers > (first.length - 1) / 2 && g.slice(1, 6).every(r => r.filter(c => isNumber(c)).length >= numbers)) g = [first.map(() => ''), ...g];
  // One lonely column of numbers gets its rows counted.
  if (width === 1) g = g.map((r, i) => [i ? String(i) : '', ...r]);
  return g;
}
export const fromText = (text: string): Grid => toGrid(parseTable(text, guessSeparator(text)));

const TIME = /^(\d{4}([-/]\d{1,2}){0,2}|\d{1,2}[-/]\d{1,2}([-/]\d{2,4})?|q[1-4].*|\d{1,2}:\d{2})$/i, ISO = /^\d{4}-\d\d(-\d\d)?$/;
/** Writes 2024-03-01 the way people say it, with the year only when there is more than one. */
function dates(names: string[], lang: string): string[] {
  if (names.length < 2 || !names.every(n => ISO.test(n))) return names; const years = new Set(names.map(n => n.slice(0, 4))).size > 1, months = names.every(n => n.length === 7 || n.endsWith('-01')), f = new Intl.DateTimeFormat(lang, { timeZone: 'UTC', month: 'short', ...(!months && { day: 'numeric' as const }), ...(years && { year: '2-digit' as const }) }); return names.map(n => { const d = new Date(n.length === 7 ? `${n}-01` : n); return Number.isNaN(+d) ? n : f.format(d); });
}
/** How each language writes decimals, for tables that leave the doubt. */
const markOf = (lang: string): ',' | '.' => (1.5).toLocaleString(lang).includes(',') ? ',' : '.';
export function readGrid(g: Grid, look: Pick<Look, 'hide' | 'sort'>, lang = 'en'): Table {
  const body = g.slice(1).map((r, i) => ({ r, id: i + 1 })).filter(x => x.r.some(Boolean)), mark = decimalMark(body.flatMap(x => x.r.slice(1))) ?? markOf(lang), head = g[0] ?? [], cols: Col[] = [];
  for (let c = 1; c < head.length; c++) { const values = body.map(x => parseNumber(x.r[c] ?? '', mark)); if (!look.hide.includes(c) && values.some(v => v !== null)) cols.push({ id: c, name: head[c] || `${c}`, values }); }
  let order = body.map((_, i) => i); if (look.sort !== 'none' && cols.length) { const key = order.map(i => cols.reduce((n, c) => n + (c.values[i] ?? 0), 0)), k = look.sort === 'down' ? -1 : 1; order = order.sort((a, b) => k * (key[a] - key[b])); }
  const names = order.map(i => body[i].r[0] ?? ''), xs = names.map(n => parseNumber(n, mark)), time = names.length > 3 && names.every(n => TIME.test(n));
  return { head: head[0] ?? '', rows: dates(names, lang), ids: order.map(i => body[i].id), cols: cols.map(c => ({ ...c, values: order.map(i => c.values[i]) })), xs: xs.length > 1 && xs.every(x => x !== null) ? xs as number[] : null, time };
}

export function flip(g: Grid): Grid { return g[0].map((_, c) => g.map(r => r[c])); }
export const toCsv = (g: Grid): string => g.map(r => r.map(c => /[",\n;]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c).join(',')).join('\n');

const positive = (c?: Col) => !!c && c.values.every(v => (v ?? 0) >= 0) && c.values.some(v => (v ?? 0) > 0);
/** Whether a kind of chart makes sense with this table. */
export function fits(kind: Kind, x: Table): boolean {
  const n = x.rows.length, m = x.cols.length; if (!n || !m) return false;
  switch (kind) {
    case 'pie': case 'donut': case 'funnel': case 'treemap': return n > 1 && positive(x.cols[0]);
    case 'combo': case 'heat': return m > 1 && n > 1;
    case 'scatter': return n > 1 && (m > 1 || !!x.xs);
    case 'radar': return n > 2 && n <= 24 && x.cols.every(c => c.values.every(v => (v ?? 0) >= 0));
    case 'race': return n > 2 && m > 2;
    case 'line': case 'area': return n > 1;
    default: return true;
  }
}
/** The kind that reads best for a table nobody has told us anything about. */
export function guessKind(x: Table): Kind {
  const n = x.rows.length, m = x.cols.length, time = x.time; if (time && m > 6 && n > 5) return 'race'; if (time && n > 6) return 'line'; if (n > 24) return x.xs ? 'scatter' : 'line';
  if (m === 1 && n < 7 && positive(x.cols[0])) { const sum = x.cols[0].values.reduce<number>((a, v) => a + (v ?? 0), 0); if (Math.abs(sum - 100) < 1.5 || Math.abs(sum - 1) < 0.015) return 'donut'; }
  return m === 1 && !time && (n > 7 || x.rows.some(r => r.length > 12)) ? 'bar' : 'column';
}
/** The unit that every number of the table carries, like the % of a column of percentages. */
export function guessUnit(g: Grid): { unit: string; front: boolean } {
  const cells = g.slice(1, 60).flatMap(r => r.slice(1)).filter(Boolean), same = (list: (string | undefined)[]) => list.length > 0 && list[0] && list.every(x => x === list[0]) ? list[0] : ''; const after = same(cells.map(c => c.match(/^[-−\d.,\s\u00a0]+?[\s\u00a0]*([^\d\s.,\-−]{1,4})$/u)?.[1])), before = same(cells.map(c => c.match(/^[-−]?([^\d\s.,\-−(]{1,3})[\s\u00a0]*[\d.,]+$/u)?.[1])); return { unit: after || before, front: !after && !!before };
}
