/** Reads a table pasted from a spreadsheet, a CSV file or a website. */
export function guessSeparator(text: string): string {
  const head = text.split('\n').slice(0, 12).filter(Boolean); let best = ',', score = 0;
  for (const c of ['\t', ';', ',', '|']) { const n = head.map(l => { let q = false, k = 0; for (const x of l) { if (x === '"') q = !q; else if (x === c && !q) k++; } return k; }), min = Math.min(...n), s = min > 0 ? min * (n.every(v => v === n[0]) ? 4 : 1) : 0; if (s > score) { score = s; best = c; } }
  return best;
}
export function parseTable(text: string, separator = guessSeparator(text)): string[][] {
  const rows: string[][] = [], s = text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n'); let row: string[] = [], cell = '', i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '"' && cell === '') { i++; for (;;) { if (i >= s.length) break; if (s[i] === '"') { if (s[i + 1] === '"') { cell += '"'; i += 2; continue; } i++; break; } cell += s[i++]; } continue; }
    if (c === separator) { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c; i++;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map(r => r.map(v => v.trim())).filter(r => r.some(Boolean));
}
