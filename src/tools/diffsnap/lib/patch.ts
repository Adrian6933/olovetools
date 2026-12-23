// ============================================================================
// Exports built from the edit script: a real unified patch, an HTML report and
// a plain-text summary. All three read the same ops the screen does, so what
// you download is exactly what you were looking at.
// ============================================================================

import type { DiffStats, Segment, UnifiedRow } from '../types';

export interface PatchOptions {
  nameA: string;
  nameB: string;
  /** Unchanged lines kept around each change. */
  context: number;
}

interface Chunk {
  aStart: number;
  aCount: number;
  bStart: number;
  bCount: number;
  lines: string[];
}

/**
 * A unified diff that `git apply` and `patch` actually accept: correct
 * `@@ -a,b +c,d @@` headers, a leading space on context lines, and the
 * "\ No newline at end of file" marker when it applies.
 */
export function toUnifiedPatch(
  rows: UnifiedRow[],
  options: PatchOptions,
  endsWithNewlineA = true,
  endsWithNewlineB = true
): string {
  const chunks: Chunk[] = [];
  let current: Chunk | null = null;
  let pendingContext: { text: string; aNum: number | null; bNum: number | null }[] = [];
  let trailing = 0;

  const flush = () => {
    if (current) chunks.push(current);
    current = null;
    pendingContext = [];
    trailing = 0;
  };

  for (const row of rows) {
    if (row.type === 'equal') {
      if (current) {
        if (trailing < options.context) {
          current.lines.push(` ${row.text}`);
          current.aCount++;
          current.bCount++;
          trailing++;
        } else {
          flush();
          pendingContext = [{ text: row.text, aNum: row.aNum, bNum: row.bNum }];
        }
      } else {
        pendingContext.push({ text: row.text, aNum: row.aNum, bNum: row.bNum });
        if (pendingContext.length > options.context) pendingContext.shift();
      }
      continue;
    }

    if (!current) {
      const first = pendingContext[0];
      const startA = first?.aNum ?? row.aNum ?? 1;
      const startB = first?.bNum ?? row.bNum ?? 1;
      current = { aStart: startA, aCount: 0, bStart: startB, bCount: 0, lines: [] };
      for (const line of pendingContext) {
        current.lines.push(` ${line.text}`);
        current.aCount++;
        current.bCount++;
      }
      pendingContext = [];
    }

    trailing = 0;
    if (row.type === 'delete') {
      current.lines.push(`-${row.text}`);
      current.aCount++;
    } else {
      current.lines.push(`+${row.text}`);
      current.bCount++;
    }
  }
  flush();

  if (chunks.length === 0) return '';

  const header = [`--- ${options.nameA}`, `+++ ${options.nameB}`];
  const body = chunks.map(chunk => {
    const lines = [...chunk.lines];
    return [
      `@@ -${chunk.aCount === 0 ? chunk.aStart - 1 : chunk.aStart},${chunk.aCount} ` +
        `+${chunk.bCount === 0 ? chunk.bStart - 1 : chunk.bStart},${chunk.bCount} @@`,
      ...lines,
    ].join('\n');
  });

  let text = [...header, ...body].join('\n');
  if (!endsWithNewlineA || !endsWithNewlineB) text += '\n\\ No newline at end of file';
  return `${text}\n`;
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, char =>
    char === '&' ? '&amp;' : char === '<' ? '&lt;' : char === '>' ? '&gt;' : '&quot;'
  );

function segmentsToHtml(text: string, segments: Segment[] | null): string {
  if (!segments || segments.length === 0) return escapeHtml(text) || '&nbsp;';
  return segments
    .map(segment =>
      segment.kind === 'equal'
        ? escapeHtml(segment.text)
        : `<mark class="${segment.kind}">${escapeHtml(segment.text)}</mark>`
    )
    .join('');
}

/** A single self-contained HTML file: no CSS host, no fonts, no scripts. */
export function toHtmlReport(
  rows: UnifiedRow[],
  stats: DiffStats,
  options: PatchOptions,
  title: string
): string {
  const body = rows
    .map(row => {
      const sign = row.type === 'delete' ? '-' : row.type === 'insert' ? '+' : ' ';
      return (
        `<tr class="${row.type}">` +
        `<td class="n">${row.aNum ?? ''}</td>` +
        `<td class="n">${row.bNum ?? ''}</td>` +
        `<td class="s">${sign}</td>` +
        `<td class="c">${segmentsToHtml(row.text, row.segs)}</td>` +
        `</tr>`
      );
    })
    .join('\n');

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
:root{color-scheme:light dark;--bg:#fff;--ink:#1d1d1f;--dim:#6e6e73;--line:#e5e5ea;--del:#ffe5e5;--del2:#ffb3b3;--ins:#dff7e3;--ins2:#9fe3ac}
@media (prefers-color-scheme:dark){:root{--bg:#000;--ink:#f5f5f7;--dim:#98989d;--line:#2c2c2e;--del:#3b1215;--del2:#7d2229;--ins:#0f2e18;--ins2:#1f6b37}}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,sans-serif}
main{max-width:1100px;margin:0 auto;padding:40px 20px}
h1{font-size:24px;margin:0 0 4px}
p.meta{color:var(--dim);margin:0 0 24px}
table{width:100%;border-collapse:collapse;font:13px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace;border-block:1px solid var(--line)}
td{padding:0 8px;white-space:pre-wrap;word-break:break-word;vertical-align:top}
td.n{width:44px;text-align:right;color:var(--dim);user-select:none}
td.s{width:14px;text-align:center;user-select:none;color:var(--dim)}
tr.delete{background:var(--del)}tr.insert{background:var(--ins)}
mark{color:inherit;border-radius:3px}mark.delete{background:var(--del2)}mark.insert{background:var(--ins2)}
</style></head><body><main>
<h1>${escapeHtml(title)}</h1>
<p class="meta">${escapeHtml(options.nameA)} / ${escapeHtml(options.nameB)}: +${stats.added + stats.modified}, −${stats.removed + stats.modified}, ${(stats.similarity * 100).toFixed(1)}%</p>
<table><tbody>
${body}
</tbody></table></main></body></html>
`;
}
