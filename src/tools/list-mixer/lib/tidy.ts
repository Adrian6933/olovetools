import type { CaseMode, InputFormat, OutputFormat, PresetId, SplitMode, Step } from '../types';
import { makeStep } from './catalog';
import { PRESETS, escapeForPreset, joinItems } from './parse';

export type Order = 'same' | 'az' | 'za' | 'short' | 'long' | 'back' | 'random';
export interface Tidy { order: Order; repeated: 'all' | 'once' | 'only'; blank: boolean; trim: boolean; casing: 'same' | CaseMode; number: boolean; unnumber: boolean; before: string; after: string; find: string; put: string; keep: string; drop: string; shape: PresetId }
export const TIDY: Tidy = { order: 'same', repeated: 'all', blank: true, trim: true, casing: 'same', number: false, unnumber: false, before: '', after: '', find: '', put: '', keep: '', drop: '', shape: 'plain' };
const step = <O extends Step['op']>(op: O, more: Partial<Extract<Step, { op: O }>> = {}): Step => ({ ...makeStep(op, false), ...more }) as Step;
/** Always in this order: clean, choose, rewrite, sort, decorate. */
export function toSteps(o: Tidy, seed: string): Step[] {
  const s: Step[] = [];
  if (o.trim) s.push(step('trim')); if (o.unnumber) s.push(step('unnumber')); if (o.blank) s.push(step('removeEmpty'));
  if (o.find) s.push(step('replace', { find: o.find, replace: o.put })); if (o.keep.trim()) s.push(step('filter', { pattern: o.keep, remove: false })); if (o.drop.trim()) s.push(step('filter', { pattern: o.drop, remove: true })); if (o.casing !== 'same') s.push(step('case', { mode: o.casing }));
  if (o.repeated !== 'all') s.push(o.repeated === 'once' ? step('dedupe', { ignoreCase: true }) : step('onlyDupes', { ignoreCase: true }));
  if (o.order === 'az' || o.order === 'za') s.push(step('sort', { desc: o.order === 'za' })); if (o.order === 'short' || o.order === 'long') s.push(step('sort', { kind: 'length', desc: o.order === 'long' })); if (o.order === 'back') s.push(step('reverse')); if (o.order === 'random') s.push(step('shuffle', { seed }));
  if (o.before || o.after) s.push(step('affix', { prefix: o.before, suffix: o.after })); if (o.number) s.push(step('number')); return s;
}
/** What separates the items, judging by the text itself. */
export function guess(text: string): InputFormat { const t = text.trim(), split: SplitMode = /\n/.test(t) ? 'lines' : /\t/.test(t) ? 'tab' : (t.match(/;/g)?.length ?? 0) > 0 ? 'semicolon' : /[,、，]/.test(t) ? 'regex' : 'lines'; return { split, custom: split === 'regex' ? '[,、，]' : '' }; }
export function write(items: string[], shape: PresetId): string { const out: OutputFormat = (PRESETS.find(p => p.id === shape) ?? PRESETS[0]).output; return joinItems(escapeForPreset(items, shape), out); }
