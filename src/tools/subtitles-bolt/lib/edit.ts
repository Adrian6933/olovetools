import { charCount, cueText, duration, nextUid, sortCues, type Cue } from './model';
import { closeShortGaps, enforceDurations, fixOverlaps, resync, rewrap, shift, tidy } from './timing';
import type { Spec } from './qc';

export const make = (start: number, end: number, text = ''): Cue => ({ uid: nextUid(), start: Math.round(start), end: Math.round(end), lines: text.split('\n') });
export const patch = (cues: Cue[], uid: number, p: Partial<Cue>): Cue[] => cues.map(c => c.uid === uid ? { ...c, ...p } : c);
/** The lines that are on screen at a moment. */
export const shown = (cues: Cue[], ms: number): Cue[] => { const out: Cue[] = []; let a = 0, b = cues.length; while (a < b) { const m = (a + b) >> 1; if (cues[m].start <= ms) a = m + 1; else b = m; } for (let i = a - 1; i >= Math.max(0, a - 6); i--) if (cues[i].end > ms) out.unshift(cues[i]); return out; };
/** A new line at this moment, as long as the free space allows. */
export function insert(cues: Cue[], at: number): { cues: Cue[]; uid: number } { const next = cues.find(c => c.start > at), end = Math.min(at + 2000, next ? next.start - 40 : Infinity), c = make(at, Math.max(at + 400, end)); return { cues: sortCues([...cues, c]), uid: c.uid }; }
/** Cuts a line in two: at the caret if there is one, or at the space nearest the middle. */
export function split(cues: Cue[], uid: number, caret?: number): Cue[] { const i = cues.findIndex(c => c.uid === uid), c = cues[i]; if (!c) return cues; const s = cueText(c), mid = s.length / 2; let at = caret && caret > 0 && caret < s.length ? caret : -1; if (at < 0) { for (let d = 0; d < mid && at < 0; d++) { if (/\s/.test(s[Math.floor(mid) + d] ?? '')) at = Math.floor(mid) + d; else if (/\s/.test(s[Math.floor(mid) - d] ?? '')) at = Math.floor(mid) - d; } if (at < 0) return cues; } const cut = Math.round(c.start + duration(c) * (at / Math.max(1, s.length))); return [...cues.slice(0, i), { ...c, end: cut - 40, lines: s.slice(0, at).trim().split('\n') }, { ...c, uid: nextUid(), id: undefined, start: cut, lines: s.slice(at).trim().split('\n') }, ...cues.slice(i + 1)]; }
export function join(cues: Cue[], uid: number): Cue[] { const i = cues.findIndex(c => c.uid === uid), a = cues[i], b = cues[i + 1]; return a && b ? [...cues.slice(0, i), { ...a, end: Math.max(a.end, b.end), lines: rewrap([{ ...a, lines: [...a.lines, ...b.lines] }], 42, 3)[0].lines }, ...cues.slice(i + 2)] : cues; }

/** Everything that can be put right alone, in the order in which one thing affects the next. */
export function repair(cues: Cue[], s: Spec): Cue[] { let out = sortCues(tidy(cues)).map(c => c.end <= c.start ? { ...c, end: c.start + s.minDuration } : c); out = out.map(c => c.lines.length > s.maxLines || c.lines.some(l => l.replace(/<[^>]+>/g, '').length > s.maxLineLength) ? rewrap([c], s.maxLineLength, s.maxLines)[0] : c); out = enforceDurations(fixOverlaps(out, s.minGap), { minMs: s.minDuration, maxMs: s.maxDuration, gapMs: s.minGap }); out = out.map((c, i) => { const need = c.start + Math.ceil((charCount(c) / s.maxCps) * 1000), room = (out[i + 1]?.start ?? Infinity) - s.minGap; return need > c.end && room > c.end ? { ...c, end: Math.min(need, room) } : c; }); return s.minGap ? closeShortGaps(out, s.minGap, s.minGap) : out; }
const clean = (f: (l: string) => string) => (cues: Cue[]): Cue[] => cues.map(c => { const lines = c.lines.map(l => f(l).replace(/\s{2,}/g, ' ').trim()).filter(l => /[\p{L}\p{N}]/u.test(l)); return lines.length === c.lines.length && lines.every((l, i) => l === c.lines[i]) ? c : { ...c, lines }; }).filter(c => c.lines.length);
/** Out with what is written for people who cannot hear: [music], (laughs), ♪. */
export const dropSounds = clean(l => l.replace(/\[[^\]]*\]|\([^)]*\)|[♪♫]+[^♪♫]*[♪♫]*|（[^）]*）/g, ''));
export const dropNames = (cues: Cue[]): Cue[] => clean(l => l.replace(/^(\s*-?\s*)[\p{Lu}][\p{Lu}\p{N} .'’-]{1,24}[:：]\s*/u, '$1'))(cues).map(c => c.speaker ? { ...c, speaker: undefined } : c);
export function replace(cues: Cue[], find: string, by: string): { cues: Cue[]; n: number } { if (!find) return { cues, n: 0 }; const re = new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu'); let n = 0; return { cues: cues.map(c => { const s = cueText(c), k = s.match(re)?.length ?? 0; if (!k) return c; n += k; return { ...c, lines: s.replace(re, () => by).split('\n') }; }), n }; }
/** Puts a second language under the first, matching by time. */
export function both(a: Cue[], b: Cue[]): Cue[] { const used = new Set<number>(), out = a.map(c => { const mates = b.filter(x => !used.has(x.uid) && Math.min(c.end, x.end) - Math.max(c.start, x.start) > Math.min(duration(c), duration(x)) * 0.5); mates.forEach(m => used.add(m.uid)); return mates.length ? { ...c, lines: [c.lines.join(' '), mates.map(m => m.lines.join(' ')).join(' ')] } : c; }); return sortCues([...out, ...b.filter(x => !used.has(x.uid))]); }

/** A line and the moment when it is really said. */
export interface Pin { uid: number; from: number; to: number }
/** One pin moves everything; two pins also stretch it, for files made at another speed. */
export function follow(base: Cue[], pins: Pin[]): Cue[] { const p = [...pins].sort((x, y) => x.from - y.from); return p.length > 1 && p[0].from !== p[1].from && p[1].to > p[0].to ? resync(base, p[0].from, p[0].to, p[1].from, p[1].to) : p.length ? shift(base, p[0].to - p[0].from) : base; }
const isCue = (c: unknown): c is Cue => !!c && typeof c === 'object' && Number.isFinite((c as Cue).start) && Number.isFinite((c as Cue).end) && Array.isArray((c as Cue).lines) && (c as Cue).lines.every(l => typeof l === 'string');
export const revive = (v: unknown): Cue[] => Array.isArray(v) ? v.filter(isCue).map(c => ({ ...c, uid: nextUid() })) : [];
