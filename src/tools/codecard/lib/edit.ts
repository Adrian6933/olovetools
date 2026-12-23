import type { MarkKind, Step } from '../types';

/** Moves the marks with the text when the code changes in one place. */
export function rewrite(st: Step, code: string): Step {
  const old = st.code; if (old === code) return st; let a = 0; const top = Math.min(old.length, code.length); while (a < top && old[a] === code[a]) a++; let z = 0; while (z < top - a && old[old.length - 1 - z] === code[code.length - 1 - z]) z++;
  // Taking out a whole line leaves several places where the cut may be: the one at the start of a line is the real one.
  const longer = old.length > code.length ? old : code; if (a + z === Math.min(old.length, code.length)) for (let i = a, q = z; i >= 0; i--, q++) { if (i === 0 || longer[i - 1] === '\n') { a = i; z = q; break; } if (longer[i - 1] !== longer[longer.length - 1 - q]) break; }
  const end = old.length - z, by = code.length - old.length, veils = st.veils.flatMap(([s, e]): Array<[number, number]> => { if (e <= a) return [[s, e]]; if (s >= end) return [[s + by, e + by]]; if (s <= a && e >= end) return e + by > s ? [[s, e + by]] : []; const q = s < a ? [s, a] : [end + by, e + by]; return q[1] > q[0] ? [q as [number, number]] : []; });
  const lines = (s: string) => s.split('\n').length - 1, from = lines(old.slice(0, a)), to = lines(old.slice(0, end)), move = lines(code) - lines(old), full = a === 0 || old[a - 1] === '\n', marks: Record<number, MarkKind> = {}; for (const [k, v] of Object.entries(st.marks)) { const i = +k; if (i < from || (i === from && !full)) marks[i] = v; else if (i > to || (i === to && i + move >= from)) marks[i + move] = v; else if (i <= from) marks[i] = v; }
  return { code, marks, veils };
}
export const linesIn = (code: string, a: number, b: number): [number, number] => { const n = (i: number) => code.slice(0, i).split('\n').length - 1; return [n(a), Math.max(n(a), n(b > a && code[b - 1] === '\n' ? b - 1 : b))]; };
/** Puts a mark on some lines, or takes it away when they all have it. */
export function mark(st: Step, [a, b]: [number, number], kind: MarkKind): Step { const marks = { ...st.marks }, ids = Array.from({ length: b - a + 1 }, (_, i) => a + i), off = ids.every(i => marks[i] === kind); for (const i of ids) if (off) delete marks[i]; else marks[i] = kind; return { ...st, marks }; }
export function veil(st: Step, a: number, b: number): Step { const inside = st.veils.some(([s, e]) => s <= a && e >= b), rest = st.veils.flatMap(([s, e]): Array<[number, number]> => ([[s, Math.min(e, a)], [Math.max(s, b), e]] as Array<[number, number]>).filter(([x, y]) => y > x)); return { ...st, veils: inside ? rest : [...rest, [a, b] as [number, number]].sort((x, y) => x[0] - y[0]) }; }

export interface Typed { code: string; a: number; b: number }
const TAB = '  ';
/** What the keys of a code editor do: Tab moves the lines, Enter keeps the margin. */
export function key(code: string, a: number, b: number, k: 'tab' | 'untab' | 'enter'): Typed {
  const start = code.lastIndexOf('\n', a - 1) + 1; if (k === 'enter') { const line = code.slice(start, a), margin = /^\s*/.exec(line)![0], open = /[{([:]\s*$/.test(line), close = open && /^[)\]}]/.test(code.slice(b)), add = `\n${margin}${open ? TAB : ''}`; return { code: code.slice(0, a) + add + (close ? `\n${margin}` : '') + code.slice(b), a: a + add.length, b: a + add.length }; }
  if (k === 'tab' && a === b) return { code: code.slice(0, a) + TAB + code.slice(b), a: a + 2, b: a + 2 }; const tail = b > a && code[b - 1] === '\n' ? b - 1 : b, rows = code.slice(start, tail).split('\n'), next = rows.map(r => k === 'tab' ? (r ? TAB + r : r) : r.replace(/^ {1,2}/, '')), first = next[0].length - rows[0].length, all = next.join('\n'); return { code: code.slice(0, start) + all + code.slice(tail), a: Math.max(start, a + first), b: b + all.length - (tail - start) };
}
/** Ready to be shown: no tabs, no margin that all the lines share, no spaces at the end. */
export function tidy(s: string, json = false): string {
  if (json) try { return JSON.stringify(JSON.parse(s), null, 2); } catch { /* as it comes */ } const lines = s.replace(/\r\n?/g, '\n').replace(/\t/g, TAB).replace(/[\u200b\ufeff]/g, '').split('\n').map(l => l.trimEnd()); while (lines.length > 1 && !lines[0]) lines.shift(); while (lines.length > 1 && !lines[lines.length - 1]) lines.pop(); const margin = Math.min(...lines.filter(Boolean).map(l => /^ */.exec(l)![0].length)); return lines.map(l => l.slice(Number.isFinite(margin) ? margin : 0)).join('\n');
}

const KEYS = /\b(?:sk|pk|rk)[-_](?:live|test|proj|ant|or)?[-_]?[\w-]{16,}|\b(?:AKIA|ASIA)[A-Z0-9]{16}\b|\bgh[pousr]_\w{20,}|\bgithub_pat_\w{20,}|\bglpat-[\w-]{16,}|\bxox[abprs]-[\w-]{10,}|\bAIza[\w-]{30,}|\bSG\.[\w-]{16,}\.[\w-]{16,}|\bnpm_\w{30,}|\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{8,}/g;
/** The value comes after something that says what it is. */
const NAMED = [/(:\/\/[^\s:/@]+:)([^\s@/]{3,})@/g, /(\w*(?:pass(?:word|wd)?|secret|token|api[-_]?key|private[-_]?key)\w*["']?\s*[:=]\s*["'])([^"'\s$<{]{6,})["']/gi];
/** Passwords and keys that are still in sight. */
export function secrets(st: Step): Array<[number, number]> {
  const all = [...[...st.code.matchAll(KEYS)].map((m): [number, number] => [m.index, m.index + m[0].length]), ...NAMED.flatMap(re => [...st.code.matchAll(re)].map((m): [number, number] => [m.index + m[1].length, m.index + m[1].length + m[2].length]))].sort((a, b) => a[0] - b[0]); return all.filter(([a, b], i) => !st.veils.some(([s, e]) => s <= a && e >= b) && !(i && all[i - 1][1] >= b));
}

/** Cuts long code in steps of about `n` lines, at an empty line when there is one near. */
export function split(st: Step, n: number): Step[] {
  const lines = st.code.split('\n'), out: Step[] = []; let i = 0, pos = 0; while (i < lines.length) { let end = Math.min(lines.length, i + n); if (end < lines.length) { for (let j = end; j > i + n * 0.6; j--) if (!lines[j - 1].trim()) { end = j; break; } } const part = lines.slice(i, end).join('\n'), last = end - i, a = pos, b = pos + part.length, marks: Record<number, MarkKind> = {}; for (let j = 0; j < last; j++) if (st.marks[i + j]) marks[j] = st.marks[i + j]; out.push({ code: part.replace(/\n+$/, ''), marks, veils: st.veils.filter(v => v[0] < b && v[1] > a).map(v => [Math.max(0, v[0] - a), Math.min(part.length, v[1] - a)] as [number, number]) }); pos = b + 1; i = end; } return out;
}
