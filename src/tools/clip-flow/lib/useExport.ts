import { useCallback, useEffect, useRef, useState } from 'react';
import type { Shape } from '../../../lib/film/types';
import { film } from '../../../lib/film/film';
import { open, type Opened } from '../../../lib/film/media';
import { place } from '../../../lib/film/save';
import type { Cut, Source } from './types';
import { downloadBlob } from '../../../components/ui';
import { fileSafe, stamp } from '../../../lib/film/time';

export interface Task { /** A cut's id, or 'joined'. */ what: number | 'joined'; fraction: number }
interface Settings { quality: number; shape: Shape; exact: boolean }

/** Makes the videos one after another, so the computer never has two on its hands. */
export function useExport(source: Source, { quality, shape, exact }: Settings, onError: (e: unknown) => void) {
  const [task, setTask] = useState<Task | null>(null), [waiting, setWaiting] = useState<number[]>([]), [last, setLast] = useState<{ blob: Blob; name: string } | null>(null);
  const opened = useRef<{ key: string; media: Promise<Opened> } | null>(null), stop = useRef<AbortController | null>(null);

  const release = useCallback(() => { void opened.current?.media.then(m => m.input.dispose(), () => undefined); opened.current = null; }, []);
  useEffect(() => () => { stop.current?.abort(); release(); }, [release, source]);

  const media = useCallback(() => {
    const key = `${source.key}/${quality}`;
    if (opened.current?.key !== key) { release(); opened.current = { key, media: open(source.blob ?? { list: source.qualities![quality].url }) }; opened.current.media.catch(() => { opened.current = null; }); }
    return opened.current!.media;
  }, [source, quality, release]);

  const nameOf = useCallback((c: Cut) => fileSafe([source.who, c.name || `${source.title} ${stamp(c.start).replace(/:/g, '.')}`].filter(Boolean).join(' - ')), [source]);

  const make = useCallback(async (list: Cut[], name: string, what: Task['what'], signal: AbortSignal) => {
    const rate = source.qualities?.[quality]?.rate ?? (source.blob ? (source.blob.size * 8) / Math.max(1, source.seconds) : 8e6);
    const spot = await place(`${name}.mp4`, (list.reduce((n, c) => n + c.end - c.start, 0) * rate) / 8);
    setTask({ what, fraction: 0 });
    let shown = 0;
    try {
      const from = await media();
      await film({ parts: list.map(c => ({ from, start: c.start, end: c.end, shape })), exact, target: spot.target, streamed: spot.streamed, signal, onProgress: fraction => { const t = performance.now(); if (t - shown > 80) { shown = t; setTask({ what, fraction }); } } });
      const blob = await spot.done();
      if (blob) { downloadBlob(blob, `${name}.mp4`); setLast({ blob, name: `${name}.mp4` }); }
    } catch (e) { await spot.drop(); throw e; }
  }, [source, quality, shape, exact, media]);

  /** Each cut in its own file, or all of them in a row in one. */
  const run = useCallback(async (list: Cut[], joined = false) => {
    if (!list.length || stop.current) return;
    const { signal } = stop.current = new AbortController();
    try {
      if (joined) await make(list, `${nameOf({ ...list[0], name: '' })} (${list.length})`, 'joined', signal);
      else for (const [i, c] of list.entries()) { setWaiting(list.slice(i + 1).map(x => x.id)); await make([c], nameOf(c), c.id, signal); }
    } catch (e) {
      if (!signal.aborted && (e as Error).name !== 'AbortError') onError(e);
    }
    stop.current = null;
    setTask(null);
    setWaiting([]);
  }, [make, nameOf, onError]);

  return { task, waiting, last, run, cancel: useCallback(() => stop.current?.abort(), []) };
}
