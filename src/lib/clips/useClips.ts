import { useCallback, useEffect, useRef, useState } from 'react';
import type { Shape } from '../film/types';
import { ClipError, type Clip, type ClipFault, type ClipSite, type ReadyClip } from './types';

/** A clip in the list, with what has been changed on it. */
export interface Entry {
  id: string;
  state: 'wait' | 'ready' | ClipFault;
  clip?: Clip;
  /** Seconds. `end` is null until it is cut. */
  start: number;
  end: number | null;
  /** Null: the same as the rest. */
  shape: Shape | null;
}
export type ReadyEntry = Entry & { state: 'ready'; clip: ReadyClip };
export const isReady = (e: Entry): e is ReadyEntry => e.state === 'ready';
export const lengthOf = (e: ReadyEntry): number => (e.end ?? e.clip.seconds) - e.start;

const AT_ONCE = 4;
const read = (key: string): Entry[] => {
  try {
    const list = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(list) ? list.filter(x => typeof x?.id === 'string').map(x => ({ id: x.id, state: 'wait' as const, start: Number(x.start) || 0, end: typeof x.end === 'number' ? x.end : null, shape: x.shape ?? null })) : [];
  } catch { return []; }
};

/** The list of clips. It is still there after closing the page; the addresses of the videos expire, so they are asked for again. */
export function useClips(site: ClipSite, key: string) {
  const [list, setList] = useState<Entry[]>([]), [ready, setReady] = useState(false), busy = useRef(new Set<string>());
  useEffect(() => { setList(now => [...read(key), ...now].filter((e, i, all) => all.findIndex(x => x.id === e.id) === i)); setReady(true); }, [key]);
  useEffect(() => { if (ready) try { localStorage.setItem(key, JSON.stringify(list.map(({ id, start, end, shape }) => ({ id, start, end, shape })))); } catch { /* full or blocked: the work goes on */ } }, [list, key, ready]);

  const change = useCallback((id: string, next: Partial<Entry>) => setList(all => all.map(e => (e.id === id ? { ...e, ...next } : e))), []);
  useEffect(() => {
    for (const e of list) {
      if (busy.current.size >= AT_ONCE) return;
      if (e.state !== 'wait' || busy.current.has(e.id)) continue;
      busy.current.add(e.id);
      site.load(e.id).then(clip => ({ clip, state: 'ready' as const }), err => ({ state: err instanceof ClipError ? err.key : ('net' as const) })).then(next => { busy.current.delete(e.id); change(e.id, next); });
    }
  }, [list, site, change]);

  /** Returns how many were not there yet. */
  const add = useCallback((ids: string[], known: Clip[] = []): number => {
    const fresh = ids.filter(id => !list.some(e => e.id === id));
    setList(all => [...all, ...fresh.filter(id => !all.some(e => e.id === id)).map(id => ({ id, state: 'wait' as const, clip: known.find(c => c.id === id), start: 0, end: null, shape: null }))]);
    return fresh.length;
  }, [list]);
  const move = useCallback((id: string, to: number) => setList(all => {
    const from = all.findIndex(e => e.id === id);
    if (from < 0 || to < 0 || to >= all.length || from === to) return all;
    const next = [...all];
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
  }), []);
  return { list, add, change, move, set: setList, retry: useCallback((id: string) => change(id, { state: 'wait' }), [change]), remove: useCallback((id: string) => setList(all => all.filter(e => e.id !== id)), []) };
}
export type Clips = ReturnType<typeof useClips>;
