/** Looks things up in the Markdown itself, skipping what is inside a code block. */
function* lines(text: string): Generator<{ line: string; at: number; next: string }> {
  const all = text.split('\n'); let at = 0, fence = '', i = 0;
  if (all[0] === '---') { const end = all.indexOf('---', 1); if (end > 0) { at = all.slice(0, end + 1).reduce((s, l) => s + l.length + 1, 0); i = end + 1; } }
  for (; i < all.length; i++) { const line = all[i], mark = /^\s*(?:>\s?)*(`{3,}|~{3,})/.exec(line)?.[1]; if (mark) fence = !fence ? mark : mark.startsWith(fence) ? '' : fence; else if (!fence) yield { line, at, next: all[i + 1] ?? '' }; at += line.length + 1; }
}
/** Where each heading starts. */
export function headingsAt(text: string): number[] { const out: number[] = []; for (const { line, at, next } of lines(text)) if (/^(?:\s*>)*\s{0,3}#{1,6}(\s|$)/.test(line) || (line.trim() && /^\s{0,3}(=+|-{2,})\s*$/.test(next) && !/^\s*([-*+>#|]|\d+[.)])/.test(line) && !line.includes('|'))) out.push(at); return out; }
const TASK = /^(\s*(?:>\s?)*(?:[-*+]|\d{1,9}[.)])\s+\[)([ xX])(\]\s+)/;
/** Ticks or unticks the nth task; `total` guards against ticking the wrong one if the count does not match. */
export function toggleTask(text: string, n: number, total: number): string | null {
  const found: number[] = []; for (const { line, at } of lines(text)) { const m = TASK.exec(line); if (m) found.push(at + m[1].length); }
  if (found.length !== total || found[n] === undefined) return null; return `${text.slice(0, found[n])}${text[found[n]] === ' ' ? 'x' : ' '}${text.slice(found[n] + 1)}`;
}
