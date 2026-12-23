import { useEffect, useRef, useState } from 'react';

export interface BatchEntry<R> { key: string; value?: R; failed?: boolean }
/**
 * Keeps one result per item, redone only when that item's key changes. Results of old settings
 * stay on screen until the new ones arrive, and late answers to old settings are dropped.
 */
export function useBatch<R>(jobs: Array<{ id: number; key: string }>, run: (id: number, still: () => boolean) => Promise<R | null>, dispose?: (r: R) => void) {
  const [done, setDone] = useState<ReadonlyMap<number, BatchEntry<R>>>(new Map());
  const wanted = useRef(new Map<number, string>()), fns = useRef({ run, dispose }); fns.current = { run, dispose };
  const signature = jobs.map(j => `${j.id}:${j.key}`).join('\n');
  useEffect(() => {
    const ids = new Set(jobs.map(j => j.id));
    for (const id of [...wanted.current.keys()]) if (!ids.has(id)) { wanted.current.delete(id); setDone(m => { const v = m.get(id)?.value; if (v) fns.current.dispose?.(v); const n = new Map(m); n.delete(id); return n; }); }
    for (const { id, key } of jobs) {
      if (wanted.current.get(id) === key) continue;
      wanted.current.set(id, key);
      const still = () => wanted.current.get(id) === key;
      fns.current.run(id, still).then(
        value => { if (value === null) return; if (!still()) { fns.current.dispose?.(value); return; } setDone(m => { const old = m.get(id)?.value; if (old) fns.current.dispose?.(old); return new Map(m).set(id, { key, value }); }); },
        () => { if (still()) setDone(m => new Map(m).set(id, { key, value: m.get(id)?.value, failed: true })); },
      );
    }
  }, [signature]); // eslint-disable-line react-hooks/exhaustive-deps
  return { done, pending: jobs.filter(j => done.get(j.id)?.key !== j.key).length };
}
