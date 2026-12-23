import { useEffect, useRef, useState } from 'react';
import type { Analysis, LangId, WorkerRequest, WorkerResponse } from '../types';
import { analyze, emptyAnalysis } from './analyze';

/** Short texts are counted as they are typed; long ones in a worker, so the caret never waits. */
export function useAnalysis(text: string, lang: LangId | null): { a: Analysis; fresh: boolean } {
  const [a, setA] = useState<Analysis>(emptyAnalysis), worker = useRef<Worker | null>(null), asked = useRef(0);
  useEffect(() => () => worker.current?.terminate(), []);
  useEffect(() => {
    const id = ++asked.current; if (text.length < 6000) { setA(analyze(text, lang)); return; }
    const wait = window.setTimeout(() => {
      try { worker.current ??= new Worker(new URL('./analyze.worker.ts', import.meta.url), { type: 'module' }); } catch { setA(analyze(text, lang)); return; }
      worker.current.onmessage = (e: MessageEvent<WorkerResponse>) => { if (e.data.id === asked.current) setA(e.data.analysis); }; worker.current.onerror = () => setA(analyze(text, lang)); worker.current.postMessage({ id, text, lang } satisfies WorkerRequest);
    }, 200);
    return () => window.clearTimeout(wait);
  }, [text, lang]);
  return { a, fresh: a.length === text.length };
}
