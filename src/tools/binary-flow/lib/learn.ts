export interface Division { from: bigint; to: bigint; rest: bigint }
/** Divide by the base again and again; the remainders read upwards are the number. */
export function divisions(value: bigint, base: number, max = 24): Division[] { const out: Division[] = [], b = BigInt(base); for (let v = value; v > 0n && out.length < max; v /= b) out.push({ from: v, to: v / b, rest: v % b }); return out; }
const DIGIT = '0123456789abcdefghijklmnopqrstuvwxyz';
/** A decimal such as 10.625 in another base; the digits that repeat for ever go in brackets. Null when it is not a number. */
export function fraction(text: string, base: number, max = 48): string | null {
  const m = /^([+-]?)(\d*)[.,]?(\d*)$/.exec(text.trim().replace(/\s/g, '')); if (!m || !(m[2] || m[3])) return null;
  const whole = BigInt(m[2] || '0').toString(base), den = 10n ** BigInt(m[3].length), b = BigInt(base), seen = new Map<bigint, number>(); let rest = BigInt(m[3] || '0'), digits = '', loop = -1;
  while (rest > 0n && digits.length < max) { const at = seen.get(rest); if (at !== undefined) { loop = at; break; } seen.set(rest, digits.length); rest *= b; digits += DIGIT[Number(rest / den)]; rest %= den; }
  if (loop < 0 && rest > 0n && seen.has(rest)) loop = seen.get(rest)!;
  const tail = loop >= 0 ? `${digits.slice(0, loop)}(${digits.slice(loop)})` : digits + (rest > 0n ? '…' : ''); return `${m[1] === '-' ? '-' : ''}${whole}${tail ? `.${tail}` : ''}`;
}
/** Column addition: the digits, aligned, and the ones carried over each column. */
export function addColumns(a: bigint, b: bigint): { a: string; b: string; carry: string; sum: string } {
  const sum = (a + b).toString(2), n = sum.length, A = a.toString(2).padStart(n, '0'), B = b.toString(2).padStart(n, '0'), over = Array<string>(n).fill('0'); let c = 0;
  for (let i = n - 1; i >= 0; i--) { over[i] = String(c); c = +A[i] + +B[i] + c > 1 ? 1 : 0; } return { a: A, b: B, carry: over.join(''), sum };
}
