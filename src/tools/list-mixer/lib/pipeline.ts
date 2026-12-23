// Source text plus ordered steps gives the items; the source itself is never touched.

import { runStep, type OpContext } from './ops';
import { splitText } from './parse';
import type { InputFormat, RunResult, Step, StepStat } from '../types';

export function runPipeline(
  source: string,
  listBText: string,
  input: InputFormat,
  pipeline: Step[],
  locale: string
): RunResult {
  const started = now();
  const parsed = splitText(source, input);
  const parsedB = splitText(listBText, input);

  const ctx: OpContext = { locale, listB: parsedB.items };
  const stats: StepStat[] = [];
  let items = parsed.items;

  for (const step of pipeline) {
    if (!step.enabled) {
      stats.push({ id: step.id, itemsIn: items.length, itemsOut: items.length, edited: 0, ms: 0, error: '' });
      continue;
    }
    const stepStart = now();
    const itemsIn = items.length;
    const outcome = runStep(items, step, ctx);
    items = outcome.items;
    stats.push({
      id: step.id,
      itemsIn,
      itemsOut: items.length,
      edited: outcome.edited,
      ms: now() - stepStart,
      error: outcome.error,
    });
  }

  return { items, stats, itemsIn: parsed.items.length, ms: now() - started };
}

function now(): number {
  return typeof performance === 'undefined' ? Date.now() : performance.now();
}
