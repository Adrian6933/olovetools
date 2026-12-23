import JSZip from 'jszip';
import { readText } from '../../../lib/readText';
import type { Grid } from '../types';
import { fromText, toGrid } from './data';

export interface Page { name: string; grid: Grid }
export class OldExcel extends Error {}
export const TABLE_FILES = '.xlsx,.xlsm,.ods,.csv,.tsv,.txt,.json,.xls';

const xml = (s: string) => new DOMParser().parseFromString(s, 'application/xml'), all = (n: Document | Element, tag: string) => [...n.getElementsByTagNameNS('*', tag)];
const column = (ref: string) => { let n = 0; for (const c of ref.replace(/\d+$/, '')) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
/** Excel counts days from 1900. A date with no hour is written without it. */
const date = (v: number) => { const d = new Date(Math.round((v - 25569) * 864e5)), iso = d.toISOString(); return v < 1 ? iso.slice(11, 16) : v % 1 ? `${iso.slice(0, 10)} ${iso.slice(11, 16)}` : iso.slice(0, 10); };

async function xlsx(zip: JSZip): Promise<Page[]> {
  const read = async (p: string) => { const f = zip.file(p); return f ? xml(await f.async('string')) : null; }, book = (await read('xl/workbook.xml'))!, rels = await read('xl/_rels/workbook.xml.rels'), strings = await read('xl/sharedStrings.xml'), styles = await read('xl/styles.xml');
  const shared = strings ? all(strings, 'si').map(si => all(si, 't').filter(x => x.parentElement?.localName !== 'rPh').map(x => x.textContent ?? '').join('')) : [], custom = new Map(styles ? all(styles, 'numFmt').map(n => [n.getAttribute('numFmtId'), n.getAttribute('formatCode') ?? '']) : []), xfs = styles ? all(styles, 'cellXfs')[0] : null;
  const kinds = xfs ? all(xfs, 'xf').map(x => { const id = x.getAttribute('numFmtId') ?? '0', code = (custom.get(id) ?? '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, ''); return (+id >= 14 && +id <= 22) || (+id >= 45 && +id <= 47) || /[dmyhs]/i.test(code) && !/[#0]/.test(code.replace(/ss\.0+/, '')) ? 'date' : +id === 9 || +id === 10 || /%/.test(code) ? 'part' : ''; }) : [];
  const pages: Page[] = [];
  for (const s of all(book, 'sheet')) {
    if (s.getAttribute('state')?.includes('idden')) continue; const id = [...s.attributes].find(a => a.localName === 'id')?.value, to = rels && all(rels, 'Relationship').find(r => r.getAttribute('Id') === id)?.getAttribute('Target'), doc = to ? await read(to.startsWith('/') ? to.slice(1) : `xl/${to}`) : null; if (!doc) continue; const rows: string[][] = [];
    for (const c of all(doc, 'c')) {
      const ref = c.getAttribute('r') ?? '', y = +(ref.match(/\d+$/)?.[0] ?? 1) - 1, x = column(ref), kind = c.getAttribute('t'), raw = kind === 'inlineStr' ? all(c, 't').map(q => q.textContent).join('') : all(c, 'v')[0]?.textContent ?? ''; if (!raw || y > 6000) continue; const style = kinds[+(c.getAttribute('s') ?? 0)], n = Number(raw);
      (rows[y] ??= [])[x] = kind === 's' ? shared[+raw] ?? '' : kind === 'e' ? '' : (kind && kind !== 'n') || !Number.isFinite(n) ? raw : style === 'date' && n > 0 ? date(n) : style === 'part' ? `${Number((n * 100).toPrecision(12))}%` : `${Number(n.toPrecision(15))}`;
    }
    pages.push({ name: s.getAttribute('name') ?? '', grid: toGrid(dense(rows)) });
  }
  return pages;
}
/** Fills the holes and leaves out the empty border that many sheets have around the table. */
function dense(rows: string[][]): string[][] { const w = rows.reduce((n, r) => Math.max(n, r?.length ?? 0), 0), out = Array.from(rows, r => Array.from({ length: w }, (_, i) => r?.[i] ?? '')), used = Array.from({ length: w }, (_, i) => out.some(r => r[i])), a = used.indexOf(true), z = used.lastIndexOf(true); return a < 0 ? [] : out.map(r => r.slice(a, z + 1)); }
async function ods(zip: JSZip): Promise<Page[]> {
  const doc = xml(await zip.file('content.xml')!.async('string')), at = (e: Element, n: string) => [...e.attributes].find(a => a.localName === n)?.value;
  return all(doc, 'table').map(t => { const rows: string[][] = []; for (const r of all(t, 'table-row')) { const row: string[] = []; for (const c of [...r.children]) { const times = Math.min(60, +(at(c, 'number-columns-repeated') ?? 1)), type = at(c, 'value-type'), v = type === 'float' || type === 'currency' ? at(c, 'value') ?? '' : type === 'percentage' ? `${Number((+(at(c, 'value') ?? 0) * 100).toPrecision(12))}%` : type === 'date' ? at(c, 'date-value') ?? '' : all(c, 'p').map(p => p.textContent).join(' '); for (let i = 0; i < times; i++) row.push(v); } if (row.some(Boolean)) for (let i = 0; i < Math.min(500, +(at(r, 'number-rows-repeated') ?? 1)); i++) rows.push(row); } return { name: at(t, 'name') ?? '', grid: toGrid(dense(rows)) }; });
}
/** A list of records, the usual shape of data that comes out of a program. */
function json(text: string): Grid {
  let v: unknown = JSON.parse(text); if (v && !Array.isArray(v) && typeof v === 'object') v = Object.values(v).find(Array.isArray) ?? Object.entries(v); if (!Array.isArray(v) || !v.length) return []; if (Array.isArray(v[0])) return toGrid((v as unknown[][]).map(r => r.map(c => String(c ?? ''))));
  if (typeof v[0] !== 'object') return toGrid(v.map(x => [String(x)])); const keys = [...new Set((v as object[]).flatMap(o => Object.entries(o ?? {}).filter(([, q]) => typeof q !== 'object').map(([k]) => k)))], first = keys.find(k => (v as Record<string, unknown>[]).every(o => typeof o?.[k] === 'string')), order = first ? [first, ...keys.filter(k => k !== first)] : keys; return toGrid([order, ...(v as Record<string, unknown>[]).map(o => order.map(k => String(o?.[k] ?? '')))]);
}
/** The sheets of a file that hold a table. */
export async function openTable(file: File): Promise<Page[]> {
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer()), good = (p: Page[]) => p.filter(x => x.grid.length > 1 && x.grid[0].length > 1); if (head[0] === 0xd0 && head[1] === 0xcf) throw new OldExcel();
  if (head[0] === 0x50 && head[1] === 0x4b) { const zip = await JSZip.loadAsync(file); return good(zip.file('xl/workbook.xml') ? await xlsx(zip) : zip.file('content.xml') ? await ods(zip) : []); }
  const text = await readText(file); return good([{ name: '', grid: /^\s*[[{]/.test(text) ? json(text) : fromText(text) }]);
}
