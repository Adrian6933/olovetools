/** A clock change: the instant, and the offsets either side of it. */
export interface Transition { at: number; beforeMinutes: number; afterMinutes: number }

// ============================================================================
// Zone arithmetic
// ============================================================================

const pad = (n: number) => String(n).padStart(2, '0');

export interface Parts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const made = new Map<string, Intl.DateTimeFormat>();
/** Building a formatter is a hundred times slower than using it, so each zone keeps its own. */
const reader = (tz: string) => { let f = made.get(tz); if (!f) made.set(tz, (f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }))); return f; };
export function zoneParts(tz: string, date: Date): Parts {
  try { const m: Record<string, number> = {}; for (const p of reader(tz).formatToParts(date)) m[p.type] = Number(p.value); return { year: m.year, month: m.month, day: m.day, hour: m.hour % 24, minute: m.minute, second: m.second }; } catch { return { year: 1970, month: 1, day: 1, hour: 0, minute: 0, second: 0 }; }
}

export function offsetMinutes(tz: string, date: Date): number {
  const p = zoneParts(tz, date);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - date.getTime()) / 60000);
}

export function offsetLabel(minutes: number): string {
  const sign = minutes < 0 ? '-' : '+';
  const abs = Math.abs(minutes);
  return `UTC${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

/**
 * Wall-clock time in a zone -> the instant it denotes.
 *
 * Two passes because the first guess uses the offset of the wrong side of a
 * DST change; correcting once with the offset at the guessed instant lands on
 * the right one everywhere except inside the skipped hour, which does not
 * exist and is reported separately.
 */
export function instantFrom(tz: string, y: number, mo: number, d: number, h: number, mi: number): number {
  const guess = Date.UTC(y, mo - 1, d, h, mi, 0);
  const first = offsetMinutes(tz, new Date(guess));
  const corrected = guess - offsetMinutes(tz, new Date(guess - first * 60000)) * 60000;
  return corrected;
}

/**
 * Next clock change in a zone after `from`, found by bisecting the offset.
 *
 * Scanning day by day for a year and then narrowing to the minute costs a few
 * hundred Intl formats, which is cheap enough to do on demand and far simpler
 * than shipping a copy of the tz database.
 */
export function nextTransition(tz: string, from: Date, horizonDays = 400): Transition | null {
  const start = from.getTime();
  const startOffset = offsetMinutes(tz, from);
  const dayMs = 86400000;

  let loT = start;
  let loOff = startOffset;
  for (let d = 1; d <= horizonDays; d++) {
    const hiT = start + d * dayMs;
    const hiOff = offsetMinutes(tz, new Date(hiT));
    if (hiOff !== loOff) {
      // Narrow to the minute.
      // Down to the second: stopping at a minute leaves `at` up to 60 s past the
      // real boundary, which is enough to read the wrong side of the change.
      let lo = loT;
      let hi = hiT;
      while (hi - lo > 1000) {
        const mid = lo + Math.floor((hi - lo) / 2);
        if (offsetMinutes(tz, new Date(mid)) === loOff) lo = mid;
        else hi = mid;
      }
      return { at: hi, beforeMinutes: loOff, afterMinutes: offsetMinutes(tz, new Date(hi)) };
    }
    loT = hiT;
    loOff = hiOff;
  }
  return null;
}
