import type { Cron } from './cron';
/** The four ways people say it. Anything richer is written by hand in the line itself. */
export type Easy = { every: 'minutes'; n: number } | { every: 'hours'; n: number; minute: number } | { every: 'week'; days: number[]; time: string } | { every: 'month'; day: number | 'L'; time: string };
const two = (n: number) => String(n).padStart(2, '0'), list = (d: number[]) => (d.length === 7 || !d.length ? '*' : [...d].sort((a, b) => a - b).join(',').replace(/^1,2,3,4,5$/, '1-5').replace(/^0,6$/, '6,0'));
export function toCron(e: Easy): string {
  if (e.every === 'minutes') return `${e.n === 1 ? '*' : `*/${e.n}`} * * * *`; if (e.every === 'hours') return `${e.minute} ${e.n === 1 ? '*' : `*/${e.n}`} * * *`;
  const [h, m] = e.time.split(':').map(Number); return e.every === 'week' ? `${m} ${h} * * ${list(e.days)}` : `${m} ${h} ${e.day} * *`;
}
/** The same thing backwards: null when the line says more than the form can show. */
export function fromCron(c: Cron): Easy | null {
  const [mi, h, d, mo, w] = (['minute', 'hour', 'day', 'month', 'weekday'] as const).map(k => c.fields[k].raw); if (c.order.length !== 5 || mo !== '*') return null; const step = (s: string) => (s === '*' ? 1 : /^\*\/\d+$/.test(s) ? Number(s.slice(2)) : 0), plain = (s: string) => /^\d+$/.test(s);
  if (d === '*' && w === '*' && h === '*' && step(mi)) return { every: 'minutes', n: step(mi) }; if (d === '*' && w === '*' && plain(mi) && step(h)) return { every: 'hours', n: step(h), minute: Number(mi) };
  if (!plain(mi) || !plain(h)) return null; const time = `${two(Number(h))}:${two(Number(mi))}`;
  if (d === '*' && !c.fields.weekday.specials.length) return { every: 'week', days: w === '*' ? [0, 1, 2, 3, 4, 5, 6] : [...c.fields.weekday.values], time }; if (w === '*' && (plain(d) || d === 'L')) return { every: 'month', day: d === 'L' ? 'L' : Number(d), time }; return null;
}
