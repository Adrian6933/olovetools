import { useEffect, useRef, useState } from 'react';
import { parse } from './parser';
import { render } from './render';
import type { DocStats, TocEntry, WorkerRequest, WorkerResponse } from '../types';

export interface Compiled { html: string; toc: TocEntry[]; stats: DocStats | null; frontMatter: string }
const here = (text: string): Compiled => { const d = parse(text); return { html: render(d.blocks), toc: d.toc, stats: d.stats, frontMatter: d.frontMatter }; };

// Word counts wait for the browser: the server's dictionary can split words differently.
/** Short documents are drawn on the spot; long ones go to a worker so that typing never waits. */
export function useCompiled(text: string): Compiled {
  const [out, setOut] = useState<Compiled>(() => ({ ...here(text), stats: null })), worker = useRef<Worker | null>(null), turn = useRef(0);
  useEffect(() => () => worker.current?.terminate(), []);
  useEffect(() => {
    const id = ++turn.current;
    if (text.length < 12_000) { const f = requestAnimationFrame(() => setOut(here(text))); return () => cancelAnimationFrame(f); }
    const wait = window.setTimeout(() => {
      try {
        worker.current ??= new Worker(new URL('./parse.worker.ts', import.meta.url), { type: 'module' });
        worker.current.onmessage = (e: MessageEvent<WorkerResponse>) => { if (e.data.id === turn.current) setOut(e.data); };
        worker.current.onerror = () => setOut(here(text));
        worker.current.postMessage({ id, text } satisfies WorkerRequest);
      } catch { setOut(here(text)); }
    }, 160);
    return () => clearTimeout(wait);
  }, [text]);
  return out;
}
