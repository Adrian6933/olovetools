import { detect } from './detect';
import { isoIn } from './format';
const STAMP = /(?<![\w.-])(\d{10}(?:\.\d{1,9})?|\d{13}|\d{16}|\d{19})(?![\w:-]|\.\d)/g, DATE = /\b\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:[.,]\d{1,9})?)?(?:\s?(?:Z|[+-]\d{2}:?\d{2}))?)?/g, DAY = 864e5;
export type Way = 'read' | 'beside' | 'stamp';
/** Rewrites the dates of a whole log. Numbers that would fall outside 2001 to 2100 are left alone: they are not dates. */
export function rewrite(text: string, way: Way, zone: string, now: number): { text: string; count: number } {
  let count = 0; const out = way === 'stamp' ? text.replace(DATE, m => { const f = detect(m.replace(',', '.'), zone, 'en', now); if (!f) return m; count++; return String(f.ns / 1_000_000_000n); }) : text.replace(STAMP, (m, _d, i: number) => { const f = detect(m, zone, 'en', now, m.includes('.') || m.length === 10 ? 's' : m.length === 13 ? 'ms' : m.length === 16 ? 'us' : 'ns'); if (!f) return m; const at = Number(f.ns / 1_000_000n); if (at < 11323 * DAY || at > 47482 * DAY) return m; count++; const d = isoIn(new Date(at), zone).replace('T', ' ').replace(/\.000/, ''); const shown = way === 'beside' ? `${m} (${d})` : d; return /"\s*:\s*$/.test(text.slice(Math.max(0, i - 8), i)) ? `"${shown}"` : shown; });
  return { text: out, count };
}
