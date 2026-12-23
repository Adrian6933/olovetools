import type { Row } from '../types';
export type Pick = 'a' | 'b';
export type Block = { kind: 'rows'; from: number; to: number; hunk: number } | { kind: 'fold'; from: number; to: number };
/** Groups rows by change and folds long unchanged stretches, keeping three lines of context. */
export function blocks(rows: Row[], fold: boolean, open: Set<number>): Block[] {
  const out: Block[] = [], KEEP = 3; let i = 0;
  while (i < rows.length) {
    const h = rows[i].hunk; let j = i; while (j < rows.length && rows[j].hunk === h) j++;
    if (h >= 0 || !fold) out.push({ kind: 'rows', from: i, to: j, hunk: h });
    else { const from = i === 0 ? i : i + KEEP, to = j === rows.length ? j : j - KEEP; if (to - from < 4 || open.has(from)) out.push({ kind: 'rows', from: i, to: j, hunk: -1 }); else { if (from > i) out.push({ kind: 'rows', from: i, to: from, hunk: -1 }); out.push({ kind: 'fold', from, to }); if (j > to) out.push({ kind: 'rows', from: to, to: j, hunk: -1 }); } }
    i = j;
  }
  return out;
}
/** The text that results from choosing a side in each change; the new one unless told otherwise. */
export const merged = (rows: Row[], picks: Record<number, Pick>): string => rows.flatMap(r => { const s = r.hunk >= 0 && picks[r.hunk] === 'a' ? r.aText : r.type === 'equal' ? r.bText ?? r.aText : r.bText; return s === null ? [] : [s]; }).join('\n');
