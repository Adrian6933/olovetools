/** 3723.4 → "1:02:03.4" */
export function stamp(seconds: number, tenths = false): string {
  const all = Math.max(0, tenths ? Math.round(seconds * 10) / 10 : Math.floor(seconds)), h = Math.floor(all / 3600), m = Math.floor((all % 3600) / 60), s = all % 60;
  const tail = (tenths ? s.toFixed(1) : String(s)).padStart(tenths ? 4 : 2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${tail}` : `${m}:${tail}`;
}

/** Reads "1:02:03.5", "62:03", "90" or "1h2m3s". */
export function unstamp(text: string): number | null {
  const clean = text.trim().replace(',', '.').toLowerCase();
  const named = clean.match(/^(?:(\d+)h)?\s*(?:(\d+)m)?\s*(?:([\d.]+)s)?$/);
  if (clean && named && (named[1] || named[2] || named[3])) return Number(named[1] ?? 0) * 3600 + Number(named[2] ?? 0) * 60 + Number(named[3] ?? 0);
  if (!/^(\d+:){0,2}\d+(\.\d+)?$/.test(clean)) return null;
  return clean.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
}

export const fileSafe = (s: string): string => s.replace(/[<>:"/\\|?*#%\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80).trim();
