import { offsetMinutes } from './format';
export interface Gap { parts: Array<[Intl.NumberFormatOptions['unit'] & string, number]>; ms: number; workdays: number }
/** Calendar distance in a zone: whole years, months and days first, then the clock. */
export function between(a: number, b: number, zone: string): Gap {
  const [from, to] = a <= b ? [a, b] : [b, a], wall = (x: number) => new Date(x + offsetMinutes(new Date(x), zone) * 6e4), A = wall(from), B = wall(to); let months = (B.getUTCFullYear() - A.getUTCFullYear()) * 12 + B.getUTCMonth() - A.getUTCMonth();
  const add = (n: number) => { const first = Date.UTC(A.getUTCFullYear(), A.getUTCMonth() + n, 1), last = new Date(Date.UTC(A.getUTCFullYear(), A.getUTCMonth() + n + 1, 0)).getUTCDate(); return first + (Math.min(A.getUTCDate(), last) - 1) * 864e5 + (A.getTime() % 864e5 + 864e5) % 864e5; };
  if (months && add(months) > B.getTime()) months--; let rest = Math.max(0, B.getTime() - (months ? add(months) : A.getTime())); const take = (n: number) => { const v = Math.floor(rest / n); rest -= v * n; return v; }, days = take(864e5), hours = take(36e5), minutes = take(6e4), seconds = take(1000);
  const day0 = Math.floor(A.getTime() / 864e5), day1 = Math.floor(B.getTime() / 864e5), n = day1 - day0, weeks = Math.floor(n / 7); let workdays = weeks * 5; for (let d = day0 + weeks * 7; d < day1; d++) { const w = (((d + 4) % 7) + 7) % 7; if (w && w < 6) workdays++; }
  return { parts: ([['year', Math.floor(months / 12)], ['month', months % 12], ['day', days], ['hour', hours], ['minute', minutes], ['second', seconds]] as Gap['parts']).filter(p => p[1]), ms: to - from, workdays };
}
