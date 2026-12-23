import { CODE_FONTS, SHAPES, STYLE, WINDOWS, blank, type Doc, type MarkKind, type Paper, type Step, type Style } from '../types';
import { THEMES } from './themes';

type Bag = Record<string, unknown>;
const text = (v: unknown, max: number) => typeof v === 'string' ? v.slice(0, max) : '', num = (v: unknown, a: number, b: number, or: number) => typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : or, one = <T extends string>(v: unknown, all: readonly T[], or: T): T => all.includes(v as T) ? v as T : or, hex = (v: unknown): v is string => typeof v === 'string' && /^#[\da-f]{6}$/i.test(v);
export function reviveStyle(v: unknown): Style {
  const s = (v && typeof v === 'object' ? v : {}) as Bag, p = (s.paper && typeof s.paper === 'object' ? s.paper : {}) as Bag, kind = one(p.kind, ['mesh', 'linear', 'solid', 'none'] as const, 'mesh'), colors = Array.isArray(p.colors) ? p.colors.filter(hex).slice(0, 4) : [], paper: Paper = colors.length || kind === 'none' ? { kind, colors } : STYLE.paper;
  return { theme: one(s.theme, THEMES.map(t => t.id), STYLE.theme), paper, window: one(s.window, WINDOWS, 'mac'), font: one(s.font, CODE_FONTS, STYLE.font), size: num(s.size, 10, 32, 16), leading: num(s.leading, 1.2, 2.2, 1.6), ligatures: s.ligatures !== false, numbers: s.numbers === true, pad: num(s.pad, 0, 160, 48), round: num(s.round, 0, 32, 14), shadow: num(s.shadow, 0, 1, 0.6), glass: num(s.glass, 0, 0.6, 0) };
}
/** Takes only what a card can have, whoever wrote it. */
export function reviveDoc(v: unknown): Doc | null {
  const d = v as Bag; if (!d || typeof d !== 'object' || !Array.isArray(d.steps) || !d.steps.length) return null;
  const steps = d.steps.slice(0, 20).map((x: Bag): Step => { const code = text(x?.code, 200_000), marks: Record<number, MarkKind> = {}; for (const [k, m] of Object.entries((x?.marks ?? {}) as Bag)) if (/^\d+$/.test(k) && (m === 'focus' || m === 'add' || m === 'del')) marks[+k] = m; return { code, marks, veils: (Array.isArray(x?.veils) ? x.veils : []).filter((q): q is [number, number] => Array.isArray(q) && q.length === 2 && q.every(Number.isInteger) && q[0] >= 0 && q[1] > q[0] && q[1] <= code.length) }; });
  return { ...blank(), steps, lang: /^[\w-]{0,20}$/.test(text(d.lang, 20)) ? text(d.lang, 20) : '', name: text(d.name, 80), title: text(d.title, 200), by: text(d.by, 80), first: num(d.first, 0, 99999, 1), wrap: num(d.wrap, 0, 200, 0), shape: one(d.shape, Object.keys(SHAPES) as Array<keyof typeof SHAPES>, 'auto'), hold: num(d.hold, 0.4, 6, 1.6), style: reviveStyle(d.style) };
}
/** What is covered never leaves in a link: dots take its place. */
export const forLink = (d: Doc): Doc => ({ ...d, style: d.style.paper.kind === 'photo' ? { ...d.style, paper: STYLE.paper } : d.style, steps: d.steps.map(s => { let code = s.code; for (const [a, b] of s.veils) code = code.slice(0, a) + code.slice(a, b).replace(/[^\n]/g, '•') + code.slice(b); return { ...s, code }; }) });
