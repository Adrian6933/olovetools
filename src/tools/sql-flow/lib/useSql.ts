import { useEffect, useRef, useState } from 'react';
import type { FormatRequest, FormatResponse } from './format.worker';
/** Formats and reviews while people type, away from the page. */
export function useSql(q: Omit<FormatRequest, 'id'>): (FormatResponse & { source: string }) | null {
  const [out, setOut] = useState<(FormatResponse & { source: string }) | null>(null), worker = useRef<Worker | null>(null), seq = useRef(0), key = JSON.stringify([q.mode, q.options, q.stripComments]);
  useEffect(() => () => worker.current?.terminate(), []);
  useEffect(() => { const id = ++seq.current; if (!q.text.trim()) { setOut(null); return; } const wait = setTimeout(() => { const w = (worker.current ??= new Worker(new URL('./format.worker.ts', import.meta.url), { type: 'module' })); w.onmessage = ({ data }: MessageEvent<FormatResponse>) => { if (data.id === seq.current) setOut({ ...data, source: q.text }); }; w.postMessage({ ...q, id } satisfies FormatRequest); }, q.text.length > 100_000 ? 250 : 40); return () => clearTimeout(wait); }, [q.text, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return out;
}
