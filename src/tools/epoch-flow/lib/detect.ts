import { UNITS, type System, type Unit } from '../types';
import { nsToMs, parseStamp } from './epochs';
import { wallClockToDate } from './format';
/** Every way a value can be read. Numbers can be told how; the others say it themselves. */
export const READINGS = ['s', 'ms', 'us', 'ns', 'excel', 'filetime', 'dotnet', 'cocoa', 'julian', 'discord', 'x'] as const;
export type Reading = (typeof READINGS)[number];
export type Kind = Reading | 'date' | 'uuid' | 'ulid' | 'mongo' | 'now';
export interface Found { ns: bigint; kind: Kind; number: boolean }
const SNOW = { discord: 1420070400000n, x: 1288834974657n }, YEAR = 31_557_600_000;
export function read(text: string, as: Reading): bigint | null {
  if (as === 'discord' || as === 'x') { const s = text.replace(/\D/g, ''); return s ? ((BigInt(s) >> 22n) + SNOW[as]) * 1_000_000n : null; }
  const r = parseStamp(text, (UNITS as string[]).includes(as) ? 'unix' : (as as System), (UNITS as string[]).includes(as) ? (as as Unit) : 's'); return r.error ? null : r.ns;
}
function guess(text: string, now: number): Reading {
  const n = Math.abs(Number(text.replace(/[\s_,]/g, ''))); if (n >= 25_000 && n < 80_000) return 'excel'; if (n > 2_300_000 && n < 2_600_000 && text.includes('.')) return 'julian';
  if (n > 1e17 && n < 1.6e17) return 'filetime'; if (n > 6e17 && n < 6.6e17) return 'dotnet';
  if (n >= 1.6e17) { const ns = read(text, 'ns'); if (ns !== null && Math.abs(nsToMs(ns) - now) < 6 * YEAR) return 'ns'; const d = read(text, 'discord'); return d !== null && nsToMs(d) <= now ? 'discord' : 'x'; }
  return n < 1e11 ? 's' : n < 1e14 ? 'ms' : n < 1e17 ? 'us' : 'ns';
}
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', ms = (n: number | bigint) => BigInt(n) * 1_000_000n;
function inside(s: string): Found | null {
  const u = /^\{?([0-9a-f]{8})-?([0-9a-f]{4})-?([1-8])([0-9a-f]{3})-?[89ab][0-9a-f]{3}-?[0-9a-f]{12}\}?$/i.exec(s);
  if (u) { const v = u[3]; if (v === '7') return { ns: ms(BigInt(`0x${u[1]}${u[2]}`)), kind: 'uuid', number: false }; if (v === '1' || v === '6') return { ns: (BigInt(v === '1' ? `0x${u[4]}${u[2]}${u[1]}` : `0x${u[1]}${u[2]}${u[4]}`) - 122192928000000000n) * 100n, kind: 'uuid', number: false }; return null; }
  if (/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/i.test(s)) return { ns: ms([...s.slice(0, 10).toUpperCase()].reduce((a, c) => a * 32 + B32.indexOf(c), 0)), kind: 'ulid', number: false };
  if (/^[0-9a-f]{24}$/i.test(s) && /[a-f]/i.test(s)) return { ns: ms(parseInt(s.slice(0, 8), 16) * 1000), kind: 'mongo', number: false };
  return null;
}
const two = (n: number | string) => String(n).padStart(2, '0');
/** Day first unless the reader writes in English or the numbers only fit the other way round. */
function typed(s: string, zone: string, lang: string): number | null {
  const time = String.raw`(?:[T,\s]+(\d{1,2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?\s*([ap])?\.?m?\.?)?`, a = new RegExp(String.raw`^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})${time}$`, 'i').exec(s), b = a ? null : new RegExp(String.raw`^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})${time}$`, 'i').exec(s), m = a ?? b; if (!m) return null;
  let [y, mo, d] = a ? [Number(a[1]), Number(a[2]), Number(a[3])] : lang === 'en' ? [Number(m[3]), Number(m[1]), Number(m[2])] : [Number(m[3]), Number(m[2]), Number(m[1])]; if (mo > 12 && d <= 12) [mo, d] = [d, mo]; if (mo > 12 || d > 31 || !mo || !d) return null;
  let h = Number(m[4] ?? 0); const half = m[8]?.toLowerCase(); if (half === 'p' && h < 12) h += 12; if (half === 'a' && h === 12) h = 0; if (h > 23 || Number(m[5] ?? 0) > 59) return null;
  const at = wallClockToDate(`${y}-${two(mo)}-${two(d)}T${two(h)}:${m[5] ?? '00'}:${m[6] ?? '00'}`, zone); return at ? at.getTime() + Number((m[7] ?? '0').padEnd(3, '0').slice(0, 3)) : null;
}
/** Works out what was pasted. `as` only settles how to read a bare number. */
export function detect(raw: string, zone: string, lang: string, now: number, as: Reading | 'auto' = 'auto'): Found | null {
  const s = raw.trim().replace(/^["'`<]+|["'`>,;]+$/g, '').replace(/^t:(-?\d+)(:[a-zA-Z])?$/, '$1'); if (!s) return null;
  if (/^[+-]?[\d][\d\s_,]*(\.\d+)?(e\d+)?$/i.test(s) || /^[+-]?\.\d+$/.test(s)) { const kind = as === 'auto' ? guess(s, now) : as, ns = read(s, kind); return ns === null ? null : { ns, kind, number: true }; }
  const id = inside(s); if (id) return id; const local = typed(s, zone, lang); if (local !== null) return { ns: ms(local), kind: 'date', number: false };
  const t = /\d/.test(s) && s.length < 80 ? Date.parse(s) : NaN; return Number.isFinite(t) ? { ns: ms(t), kind: 'date', number: false } : null;
}
