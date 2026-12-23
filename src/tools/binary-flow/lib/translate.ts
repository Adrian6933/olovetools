import { bytesToBinary, bytesToDecimal, bytesToHex, bytesToOctal } from './encodings';

export type Code = 'bin' | 'hex' | 'dec' | 'oct';
export const CODES: Record<Code, { base: number; size: number; write: (b: Uint8Array) => string }> = { bin: { base: 2, size: 8, write: bytesToBinary }, hex: { base: 16, size: 2, write: bytesToHex }, dec: { base: 10, size: 3, write: bytesToDecimal }, oct: { base: 8, size: 3, write: bytesToOctal } };
/** Reads what people paste: with spaces, commas, 0x or \x in front, or all in a row. Null when it is not that code. */
export function read(text: string, code: Code): Uint8Array | null {
  const { base, size } = CODES[code], clean = text.replace(/0x|\\x|0b|%|&#|;/gi, ' ').trim(), tokens = clean.split(/[\s,\-_:|]+/).filter(Boolean), ok = { bin: /^[01]+$/, hex: /^[\da-f]+$/i, dec: /^\d+$/, oct: /^[0-7]+$/ }[code]; if (!tokens.length) return new Uint8Array(); if (!tokens.every(x => ok.test(x))) return null; const out: number[] = [];
  for (const x of tokens) { if (code === 'dec' && x.length > 3) return null; if (x.length <= size) { out.push(parseInt(x, base)); continue; } const step = code === 'bin' && x.length % 8 && x.length % 7 === 0 ? 7 : size; for (let i = 0; i < x.length; i += step) out.push(parseInt(x.slice(i, i + step), base)); }
  return out.every(n => n < 256) ? Uint8Array.from(out) : null;
}
/** What a pasted text looks like, when it looks like a code. */
export function looksLike(text: string): Code | null { const s = text.trim(); if (/^[01\s,]{7,}$/.test(s)) return 'bin'; if (/^(?:(?:0x|\\x)?[\da-f]{2}[\s,:]+){2,}(?:0x|\\x)?[\da-f]{2}$/i.test(s)) return /^[\d\s,]+$/.test(s) && !/\b\d*[89]\d*\b/.test(s) && /\b\d{3}\b/.test(s) ? 'oct' : 'hex'; if (/^(?:\d{1,3}[\s,]+){2,}\d{1,3}$/.test(s) && s.split(/[\s,]+/).every(n => +n < 256)) return 'dec'; return null; }
