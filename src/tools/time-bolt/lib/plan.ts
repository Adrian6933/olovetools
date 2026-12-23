import { instantFrom, offsetMinutes, zoneParts } from './time';
export type Part = 'night' | 'edge' | 'work';
export const partOf = (hour: number, weekend: boolean): Part => (hour < 7 || hour >= 22 ? 'night' : hour >= 9 && hour < 18 && !weekend ? 'work' : 'edge');
export interface Day { start: number; hours: number }
/** The reference city's day around an instant: 23, 24 or 25 hours long. */
export function dayOf(tz: string, at: number): Day { const p = zoneParts(tz, new Date(at)), start = instantFrom(tz, p.year, p.month, p.day, 0, 0), n = new Date(Date.UTC(p.year, p.month - 1, p.day + 1)); return { start, hours: Math.round((instantFrom(tz, n.getUTCFullYear(), n.getUTCMonth() + 1, n.getUTCDate(), 0, 0) - start) / 36e5) }; }
export interface Cell { hour: number; part: Part }
export function cellsOf(tz: string, d: Day): Cell[] { return Array.from({ length: d.hours }, (_, i) => { const at = new Date(d.start + i * 36e5 + 18e5), p = zoneParts(tz, at), w = new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay(); return { hour: p.hour, part: partOf(p.hour, w === 0 || w === 6) }; }); }
/** The hour of the day that suits most cities: office hours count most, nobody should be asleep. */
export function bestHour(rows: Cell[][], d: Day): number | null {
  let best = -1, score = -1e9; const middle = d.hours / 2;
  for (let i = 0; i < d.hours; i++) { let s = -Math.abs(i - middle) / 100; for (const r of rows) s += r[i].part === 'work' ? 2 : r[i].part === 'edge' ? (r[i].hour < 9 || r[i].hour < 20 ? 0.9 : 0.4) : -6; if (s > score) { score = s; best = i; } }
  return best < 0 ? null : d.start + best * 36e5;
}
/** Hours between two zones at an instant, as "+7 h" or "−3:30 h". */
export function gap(from: string, to: string, at: number): string { const m = offsetMinutes(to, new Date(at)) - offsetMinutes(from, new Date(at)); if (!m) return ''; const a = Math.abs(m); return `${m < 0 ? '−' : '+'}${Math.floor(a / 60)}${a % 60 ? `:${String(a % 60).padStart(2, '0')}` : ''} h`; }
export interface Shared { at: number; zones: string[]; name: string }
export const pack = (s: Shared): string => `#t=${Math.round(s.at / 1000)}&z=${s.zones.map(z => z.replace(/\//g, '.')).join(',')}${s.name ? `&n=${encodeURIComponent(s.name)}` : ''}`;
export function unpack(hash: string): Shared | null { const q = new URLSearchParams(hash.replace(/^#/, '')), at = Number(q.get('t')) * 1000; return at && Number.isFinite(at) && Math.abs(at) < 8.6e15 ? { at, zones: (q.get('z') ?? '').split(',').filter(Boolean).map(z => z.replace(/\./g, '/')).slice(0, 20), name: (q.get('n') ?? '').slice(0, 120) } : null; }
