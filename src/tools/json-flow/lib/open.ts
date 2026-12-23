import type { IssueCode, JsonNode, ParseIssue } from '../types';
import { looksLikeEscapedJson, parseJson, toValue } from './parse';
import { joinJsonLines, looksLikeJsonLines } from './serialize';
import { delimitedToRecords, sniffDelimiter } from './table';

/** What was found in the text. `from` says how it was read: as it is, after small repairs, or from another shape. */
export interface Doc { root: JsonNode | null; from: 'json' | 'fixed' | 'lines' | 'table' | 'escaped'; issues: ParseIssue[]; fixed: IssueCode[]; /** Offsets in the tree point at the text on screen. */ exact: boolean }

function tableShaped(text: string): boolean {
  const lines = text.trim().split(/\r?\n/).slice(0, 6); if (lines.length < 2) return false;
  const d = sniffDelimiter(text), n = lines[0].split(d).length; return n > 1 && lines.every(l => Math.abs(l.split(d).length - n) <= (l.includes('"') ? 6 : 0));
}
export function open(text: string): Doc | null {
  if (!text.trim()) return null;
  const strict = parseJson(text);
  if (strict.ok) {
    const inner = strict.root!.kind === 'string' && looksLikeEscapedJson(text) ? parseJson(String(strict.root!.value), { tolerant: true }) : null;
    return inner?.ok ? { root: inner.root, from: 'escaped', issues: [], fixed: [], exact: false } : { root: strict.root, from: 'json', issues: strict.issues, fixed: [], exact: true };
  }
  if (looksLikeJsonLines(text)) { const l = parseJson(joinJsonLines(text), { tolerant: true }); if (l.ok) return { root: l.root, from: 'lines', issues: [], fixed: [], exact: false }; }
  const loose = parseJson(text, { tolerant: true });
  if (loose.ok) return { root: loose.root, from: 'fixed', issues: loose.issues, fixed: [...new Set(loose.repairs.length ? loose.repairs : loose.issues.map(i => i.code))], exact: true };
  if (!/^\s*[{[]/.test(text) && tableShaped(text)) { const rows = delimitedToRecords(text, { delimiter: sniffDelimiter(text), coerce: true }), made = parseJson(JSON.stringify(rows)); if (made.ok) return { root: made.root, from: 'table', issues: [], fixed: [], exact: false }; }
  return { root: null, from: 'json', issues: strict.issues, fixed: [], exact: true };
}
export function weigh(root: JsonNode): { values: number; depth: number } {
  let values = 0, depth = 0; const stack: Array<[JsonNode, number]> = [[root, 1]];
  while (stack.length) { const [n, d] = stack.pop()!; if (d > depth) depth = d; if (n.children) for (const c of n.children) stack.push([c, d + 1]); else values++; }
  return { values, depth };
}
/** Something a person would like to know about a value: the date behind a number, a colour, a link. */
export function hint(n: JsonNode, lang: string): { date?: string; colour?: string; link?: string } {
  if (n.kind === 'number') { const v = Number(n.value), ms = v > 1e12 && v < 4.2e12 ? v : v > 1e9 && v < 4.2e9 ? v * 1000 : 0; if (ms && /(at|time|date|stamp|exp|iat|nbf|created|updated|since|until|_ts|^ts)$/i.test(n.key ?? '')) return { date: new Date(ms).toLocaleString(lang) }; return {}; }
  if (n.kind !== 'string') return {}; const s = String(n.value);
  if (/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s)) return { colour: s }; if (/^https?:\/\/[^\s]+$/i.test(s)) return { link: s };
  if (/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(s) && !Number.isNaN(Date.parse(s))) return { date: new Date(s).toLocaleString(lang) }; return {};
}
export { toValue };
