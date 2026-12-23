import { useEffect, useRef, useState } from 'react';
import type { InputFormat, RunRequest, RunResponse, RunResult, Step } from '../types';
import { runPipeline } from './pipeline';

/** Small lists are done on the spot; long ones in a worker, so typing never stutters. */
export function useTidy(source: string, input: InputFormat, steps: Step[], locale: string): { result: RunResult | null; busy: boolean } {
  const [result, setResult] = useState<RunResult | null>(null), [busy, setBusy] = useState(false), worker = useRef<Worker | null>(null), token = useRef(0), key = JSON.stringify([input, steps.map(({ id: _, ...s }) => s)]);
  useEffect(() => () => worker.current?.terminate(), []);
  useEffect(() => {
    const id = ++token.current; if (!source.trim()) { setResult(null); setBusy(false); return; }
    if (source.length < 60_000) { setResult(runPipeline(source, '', input, steps, locale)); setBusy(false); return; }
    setBusy(true);
    const wait = window.setTimeout(() => {
      worker.current ??= new Worker(new URL('./pipeline.worker.ts', import.meta.url), { type: 'module' });
      worker.current.onmessage = (e: MessageEvent<RunResponse>) => { if (e.data.token !== token.current) return; setResult(e.data.result); setBusy(false); };
      worker.current.onerror = () => { setResult(runPipeline(source, '', input, steps, locale)); setBusy(false); };
      worker.current.postMessage({ token: id, source, listB: '', input, pipeline: steps, locale } satisfies RunRequest);
    }, 200);
    return () => window.clearTimeout(wait);
  }, [source, key, locale]);
  return { result, busy };
}
