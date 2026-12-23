import type { Look } from '../types';

/** Each one is ordered so that neighbours stay apart for people with colour blindness, on white and on black. */
export const PALETTES: Record<string, { light: string[]; dark: string[] }> = {
  clear: { light: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'], dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'] },
  candy: { light: ['#e2348d', '#345fcf', '#e0ab22', '#d084d5', '#2bbb71', '#7f4bdc', '#ef6505', '#0aa0d2'], dark: ['#db2c87', '#3c68d9', '#c59402', '#c87ccc', '#20b46b', '#8755e6', '#e5610d', '#0999c9'] },
  earth: { light: ['#994920', '#2cb3b3', '#d76963', '#2677b2', '#889d37', '#8e3a6e', '#cf9a35', '#0f7c55'], dark: ['#a3522a', '#09aeae', '#d0635d', '#3080bc', '#82972f', '#9b467a', '#c7932b', '#15865c'] },
};
const rgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export const mix = (a: string, b: string, k: number): string => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
const light = (hex: string) => { const [r, g, b] = rgb(hex).map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** Text that reads on a filled mark. */
export const onFill = (hex: string): string => light(hex) > 0.36 ? '#0b0b0b' : '#ffffff';
export const isDark = (hex: string): boolean => light(hex) < 0.2;

export interface Inks { paper: string; text: string; soft: string; grid: string; axis: string; rest: string; list: string[] }
export function inksOf(l: Look): Inks {
  const own = /^#[0-9a-f]{6}$/i.test(l.paper) ? l.paper : null, dark = own ? isDark(own) : l.dark, paper = own ?? (dark ? '#191919' : '#ffffff'), text = dark ? '#efefef' : '#191919';
  const list = l.palette === 'own' ? [l.own, mix(l.own, paper, 0.5), mix(l.own, text, 0.45), mix(l.own, paper, 0.72), mix(l.own, text, 0.7), mix(l.own, paper, 0.3), mix(l.own, text, 0.22), mix(l.own, paper, 0.85)] : (PALETTES[l.palette] ?? PALETTES.clear)[dark ? 'dark' : 'light'];
  return { paper, text, soft: mix(text, paper, own ? 0.32 : 0.36), grid: mix(paper, text, 0.1), axis: mix(paper, text, 0.28), rest: mix(paper, text, 0.2), list };
}
