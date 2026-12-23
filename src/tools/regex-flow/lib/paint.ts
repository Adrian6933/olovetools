import type { ExplainNode, ExplainTone } from '../types';
const safe = (s: string) => s.replace(/[&<>]/g, c => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'));
export const INK: Record<ExplainTone, string> = { literal: 'text-ui-text', class: 'text-[var(--tok-str)]', escape: 'text-[var(--tok-str)]', quantifier: 'text-[var(--tok-num)]', group: 'text-[var(--tok-kw)]', alternation: 'text-[var(--tok-kw)]', anchor: 'text-[var(--tok-tag)]', backref: 'text-[var(--tok-key)]' };
/** Colours a pattern by what each part does; the part being explained gets a background. */
export function paintPattern(p: string, tree: ExplainNode[], on: { start: number; end: number } | null): string {
  const tone = new Array<ExplainTone>(p.length).fill('literal'), fill = (n: ExplainNode) => { for (let i = n.start; i < n.end && i < p.length; i++) tone[i] = n.tone; n.children.forEach(fill); }; tree.forEach(fill);
  let out = '', i = 0; while (i < p.length) { const lit = !!on && i >= on.start && i < on.end; let j = i + 1; while (j < p.length && tone[j] === tone[i] && (!!on && j >= on.start && j < on.end) === lit) j++; out += `<span class="${INK[tone[i]]}${lit ? ' bg-acc/30 rounded-sm' : ''}">${safe(p.slice(i, j))}</span>`; i = j; } return out;
}
export function paintMatches(text: string, at: Array<[number, number]>, on: number): string {
  let out = '', i = 0; at.forEach(([s, e], n) => { if (s < i) return; out += safe(text.slice(i, s)); if (e > s) out += `<mark class="rounded-[3px] text-inherit ${n === on ? 'bg-acc text-acc-ink' : n % 2 ? 'bg-acc/25' : 'bg-acc/40'}">${safe(text.slice(s, e))}</mark>`; i = e; }); return out + safe(text.slice(i));
}
