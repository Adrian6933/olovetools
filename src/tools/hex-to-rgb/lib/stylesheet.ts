import { FORMATTERS, formatHex, parseColor, type FormatId, type Rgb } from './color';

const COLOR = /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\([^()]*\)/gi;

export interface Rewritten { text: string; colors: Array<{ rgb: Rgb; hex: string; count: number }>; count: number }

/** Rewrites every colour in a stylesheet (or a plain list) to one notation and leaves the rest untouched. */
export function rewriteColors(source: string, to: FormatId): Rewritten {
  const seen = new Map<string, { rgb: Rgb; hex: string; count: number }>();
  let count = 0;
  const text = source.replace(COLOR, (token) => {
    const { rgb } = parseColor(token);
    if (!rgb) return token;
    count++;
    const hex = formatHex(rgb, true), entry = seen.get(hex);
    if (entry) entry.count++; else seen.set(hex, { rgb, hex, count: 1 });
    return FORMATTERS[to](rgb);
  });
  return { text, count, colors: [...seen.values()].sort((a, b) => b.count - a.count) };
}
