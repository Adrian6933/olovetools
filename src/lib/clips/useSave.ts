import { useCallback, useEffect, useRef, useState } from 'react';
import { downloadBlob } from '../download';
import { folderOut, zipOut } from '../zip/out';
import { fetchClip, filmClips, nameOf, soundClips, untouched, type Look } from './make';
import { lengthOf, type ReadyEntry } from './useClips';

/** Loose files, a ZIP, a folder or everything in a row in one video. */
export type Way = 'each' | 'zip' | 'folder' | 'one';
export interface Job { way: Way; total: number; done: number; /** 0–1 for every clip being worked on. */ at: Record<string, number> }
export interface Done { way: Way; list: ReadyEntry[]; failed: string[]; /** Only when it is a single file. */ blob?: Blob; name: string }

const AHEAD = 3, BYTES_A_SECOND = 1e6;

/** Downloads several at a time and makes the videos one after another, so the computer never has two on its hands. */
export function useSave(look: Look) {
  const [job, setJob] = useState<Job | null>(null), [last, setLast] = useState<Done | null>(null), stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), []);

  const run = useCallback(async (list: ReadyEntry[], way: Way, name: string): Promise<Done | null> => {
    if (!list.length || stop.current) return null;
    const { signal } = stop.current = new AbortController(), ext = look.sound ? 'mp3' : 'mp4', free = () => { stop.current = null; setJob(null); };
    const out = way === 'zip' ? await zipOut(`${name}.zip`, list.reduce((n, e) => n + lengthOf(e), 0) * BYTES_A_SECOND) : way === 'folder' ? await folderOut(name) : undefined;
    if (out === null) { free(); return null; }
    setLast(null);
    const at: Record<string, number> = {}, failed: string[] = [];
    let done = 0, drawn = 0;
    const show = (now = false) => { const t = performance.now(); if (now || t - drawn > 80) { drawn = t; setJob({ way, total: list.length, done, at: { ...at } }); } };
    const plain = (e: ReadyEntry) => way !== 'one' && untouched(e, look), tell = (e: ReadyEntry, from: number, size: number) => (f: number) => { at[e.id] = from + f * size; show(); };
    const got = new Map<string, Promise<Blob | null>>();
    const ask = (e: ReadyEntry | undefined) => { if (e && !got.has(e.id)) { at[e.id] = 0; got.set(e.id, fetchClip(e, look, tell(e, 0, plain(e) ? 1 : 0.5), signal).catch(() => null)); } };
    show(true);
    let blob: Blob | undefined;
    try {
      if (way === 'one') {
        const here: ReadyEntry[] = [], blobs: Blob[] = [];
        for (const [i, e] of list.entries()) { for (let k = 0; k < AHEAD; k++) ask(list[i + k]); const b = await got.get(e.id)!; signal.throwIfAborted(); if (b) { here.push(e); blobs.push(b); } else failed.push(e.id); }
        if (here.length) {
          const all = (f: number) => { for (const e of here) at[e.id] = 0.5 + f * 0.5; done = Math.floor(f * here.length); show(); };
          blob = await (look.sound ? soundClips(here, blobs, all, signal) : filmClips(here, blobs, look, all, signal));
          downloadBlob(blob, `${name}.${ext}`);
        }
      } else {
        const names = new Map<string, number>();
        for (const [i, e] of list.entries()) {
          for (let k = 0; k < AHEAD; k++) ask(list[i + k]);
          const raw = await got.get(e.id)!;
          got.set(e.id, Promise.resolve(null));
          signal.throwIfAborted();
          try {
            if (!raw) throw new Error('download');
            const half = tell(e, 0.5, 0.5), made = plain(e) ? raw : await (look.sound ? soundClips([e], [raw], half, signal) : filmClips([e], [raw], look, half, signal));
            const base = nameOf(e), n = (names.get(base) ?? 0) + 1, file = `${base}${n > 1 ? ` (${n})` : ''}.${ext}`;
            names.set(base, n);
            if (out) await out.add(file, new Uint8Array(await made.arrayBuffer())); else downloadBlob(made, file);
            if (list.length === 1) { blob = made; name = file.slice(0, -4); }
          } catch (err) { signal.throwIfAborted(); failed.push(e.id); }
          delete at[e.id];
          done++;
          show(true);
        }
        if (failed.length === list.length) await out?.abort(); else { const zip = await out?.finish(); if (zip) downloadBlob(zip, `${name}.zip`); }
      }
    } catch (e) {
      await out?.abort();
      free();
      if (signal.aborted) return null;
      const lost: Done = { way, list, failed: list.map(x => x.id), name };
      setLast(lost);
      return lost;
    }
    free();
    const end: Done = { way, list: list.filter(e => !failed.includes(e.id)), failed, blob, name: `${name}.${ext}` };
    setLast(end);
    return end;
  }, [look]);
  return { job, last, run, cancel: useCallback(() => stop.current?.abort(), []) };
}
export type Save = ReturnType<typeof useSave>;
