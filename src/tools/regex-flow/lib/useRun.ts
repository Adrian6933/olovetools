import { useEffect, useRef, useState } from 'react';
import type { RunRequest, RunResult } from '../types';
import { emptyResult } from './engine';

export interface Run extends RunResult { /** The text these positions belong to. */ text: string; slow: boolean }
const PATIENCE = 2000;
/** Runs the pattern in a worker and stops it when it takes too long, so no pattern can freeze the page. */
export function useRun(q: Omit<RunRequest, 'id' | 'limit'>): Run {
  const [out, setOut] = useState<Run>({ ...emptyResult(), text: '', slow: false }), worker = useRef<Worker | null>(null), seq = useRef(0), busy = useRef<number>(0);
  useEffect(() => () => { worker.current?.terminate(); worker.current = null; clearTimeout(busy.current); }, []);
  useEffect(() => {
    if (!q.pattern) { setOut({ ...emptyResult(), text: q.text, slow: false, replaced: q.text }); return; }
    const id = ++seq.current, wait = setTimeout(() => {
      worker.current ??= new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
      const w = worker.current; clearTimeout(busy.current);
      busy.current = window.setTimeout(() => { w.terminate(); if (worker.current === w) worker.current = null; setOut({ ...emptyResult(id), ok: false, text: q.text, slow: true }); }, PATIENCE);
      w.onmessage = ({ data }: MessageEvent<RunResult>) => { if (data.id !== seq.current) return; clearTimeout(busy.current); setOut({ ...data, text: q.text, slow: false }); };
      w.postMessage({ ...q, id, limit: 2000 } satisfies RunRequest);
    }, q.text.length > 100_000 ? 200 : 25);
    return () => clearTimeout(wait);
  }, [q.pattern, q.flags, q.text, q.replacement, q.mode]); // eslint-disable-line react-hooks/exhaustive-deps
  return out;
}
/** Moves found positions along with an edit, so the highlights do not blink while someone types. */
export function follow(run: Run, text: string): Array<[number, number]> {
  const all = run.matches.map(m => [m.start, m.end] as [number, number]); if (run.text === text) return all;
  const old = run.text, max = Math.min(old.length, text.length); let a = 0; while (a < max && old[a] === text[a]) a++; let z = 0; while (z < max - a && old[old.length - 1 - z] === text[text.length - 1 - z]) z++;
  const d = text.length - old.length; return all.flatMap(([s, e]) => (e <= a ? [[s, e]] : s >= old.length - z ? [[s + d, e + d]] : []) as Array<[number, number]>);
}
