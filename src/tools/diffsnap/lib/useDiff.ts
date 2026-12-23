import { useEffect, useRef, useState } from 'react';
import type { CompareOptions, DiffResult } from '../types';
import type { WorkerRequest, WorkerResponse } from './worker';

/** Compares while people type; a newer text cancels the comparison in progress. */
export function useDiff(a: string, b: string, o: CompareOptions): { result: DiffResult | null; busy: boolean } {
  const [state, setState] = useState<{ result: DiffResult | null; busy: boolean }>({ result: null, busy: false }), worker = useRef<Worker | null>(null), seq = useRef(0), idle = useRef(true);
  useEffect(() => () => worker.current?.terminate(), []);
  useEffect(() => {
    if (!a && !b) { seq.current++; setState({ result: null, busy: false }); return; }
    const id = ++seq.current, size = a.length + b.length, wait = setTimeout(() => {
      if (!idle.current) { worker.current?.terminate(); worker.current = null; }
      const w = (worker.current ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })); idle.current = false; if (size > 200_000) setState(s => ({ ...s, busy: true }));
      w.onmessage = ({ data }: MessageEvent<WorkerResponse>) => { idle.current = true; if (data.id === seq.current) setState({ result: data.result ?? null, busy: false }); };
      w.postMessage({ id, textA: a, textB: b, options: o, anchors: [] } satisfies WorkerRequest);
    }, size > 200_000 ? 350 : 60);
    return () => clearTimeout(wait);
  }, [a, b, o]);
  return state;
}
