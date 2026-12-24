import { useCallback, useEffect, useRef, useState } from 'react';
import type { Asset } from '../types';
import { fetchAsset } from './socialApi';

/** Files kept so that saving, sharing and cutting do not download twice. */
const KEEP = 8;

/** Downloads with progress and a small memory of the last files. */
export function useGrab() {
  /** 0–1 while a file comes down; -1 when its size is unknown. */
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [ready, setReady] = useState<string[]>([]);
  const kept = useRef(new Map<string, Blob>());
  const going = useRef(new Map<string, Promise<Blob>>());
  const stop = useRef(new AbortController());

  useEffect(() => {
    if (stop.current.signal.aborted) stop.current = new AbortController();
    return () => stop.current.abort();
  }, []);

  const get = useCallback((asset: Asset, name: string): Promise<Blob> => {
    const key = asset.url;
    const had = kept.current.get(key);
    if (had) return Promise.resolve(had);
    const already = going.current.get(key);
    if (already) return already;
    let last = 0;
    const job = fetchAsset(asset, name, {
      signal: stop.current.signal,
      onProgress: (got, total) => {
        const now = performance.now();
        if (now - last < 80) return;
        last = now;
        const size = total || asset.bytes || 0;
        setProgress(p => ({ ...p, [key]: size ? Math.min(1, got / size) : -1 }));
      },
    }).then(blob => {
      kept.current.set(key, blob);
      if (kept.current.size > KEEP) kept.current.delete(kept.current.keys().next().value!);
      setReady([...kept.current.keys()]);
      return blob;
    }).finally(() => {
      going.current.delete(key);
      setProgress(({ [key]: _, ...rest }) => rest);
    });
    going.current.set(key, job);
    setProgress(p => ({ ...p, [key]: -1 }));
    return job;
  }, []);

  const peek = useCallback((asset: Asset) => kept.current.get(asset.url), []);
  return { get, peek, progress, ready };
}

export type Grab = ReturnType<typeof useGrab>;
