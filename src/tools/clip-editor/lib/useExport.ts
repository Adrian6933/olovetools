import { useCallback, useEffect, useRef, useState } from 'react';
import { downloadBlob } from '../../../lib/download';
import { place } from '../../../lib/film/save';
import { fileSafe } from '../../../lib/film/time';
import { zipOut } from '../../../lib/zip/out';
import { lengthOf, sheetOf, type Film } from './model';
import { copy, rateOf, render, smoothest, sound, type Tell } from './render';
import type { Shelf } from './shelf';

export type What = 'video' | 'copy' | 'sound' | 'pieces';
export interface Quality { short: number; /** 0: as smooth as the originals. */ fps: number }
export interface Made { what: What; name: string; bytes: number; blob?: Blob }

export const sizeOf = (f: Film, shelf: Shelf, q: Quality, seconds: number): number => { const { width, height } = sheetOf(f.ratio, q.short); return ((rateOf(width, height, q.fps || smoothest(f, shelf)) + 192_000) / 8) * seconds; };

export function useExport(film: Film, shelf: Shelf, name: string) {
  const [job, setJob] = useState<{ what: What; at: number; left: number | null } | null>(null), [made, setMade] = useState<Made | null>(null), [failed, setFailed] = useState(false), stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), []);
  // What was saved stops being the film as soon as the film changes.
  useEffect(() => { setMade(null); setFailed(false); }, [film]);

  const run = useCallback(async (what: What, q: Quality, seconds: number) => {
    if (stop.current) return;
    const { signal } = stop.current = new AbortController(), from = performance.now(), file = fileSafe(name) || 'video', fps = q.fps || smoothest(film, shelf);
    let shown = 0;
    const tell = (base: number, part: number): Tell => ({ signal, onProgress: f => { const at = base + f * part, now = performance.now(); if (now - shown < 100 && at < 1) return; shown = now; setJob({ what, at, left: at > 0.03 ? ((now - from) / 1000) * (1 / at - 1) : null }); } });
    setFailed(false);
    setMade(null);
    setJob({ what, at: 0, left: null });
    try {
      if (what === 'sound') {
        const blob = await sound(film, shelf, tell(0, 1));
        downloadBlob(blob, `${file}.mp3`);
        setMade({ what, name: `${file}.mp3`, bytes: blob.size, blob });
      } else if (what === 'pieces') {
        const { BufferTarget } = await import('mediabunny'), out = await zipOut(`${file}.zip`, sizeOf(film, shelf, q, seconds));
        if (!out) return;
        try {
          let done = 0;
          const whole = film.pieces.reduce((n, p) => n + lengthOf(p), 0);
          for (const [i, p] of film.pieces.entries()) {
            const target = new BufferTarget(), part = lengthOf(p) / whole;
            await render({ film: { ...film, pieces: [{ ...p, join: 'cut' }], titles: [], tracks: [] }, shelf, short: q.short, fps, target, ...tell(done, part) });
            done += part;
            await out.add(`${String(i + 1).padStart(2, '0')} ${fileSafe(shelf[p.src]?.name ?? '')}.mp4`, new Uint8Array(target.buffer!));
          }
        } catch (e) { await out.abort(); throw e; }
        const zip = await out.finish();
        if (zip) downloadBlob(zip, `${file}.zip`);
        setMade({ what, name: `${file}.zip`, bytes: zip?.size ?? 0 });
      } else {
        const to = await place(`${file}.mp4`, what === 'copy' ? shelf[film.pieces[0].src].blob.size : sizeOf(film, shelf, q, seconds));
        try { await (what === 'copy' ? copy(film, shelf, to.target, to.streamed, tell(0, 1)) : render({ film, shelf, short: q.short, fps, target: to.target, streamed: to.streamed, ...tell(0, 1) })); } catch (e) { await to.drop(); throw e; }
        const blob = await to.done();
        if (blob) downloadBlob(blob, `${file}.mp4`);
        setMade({ what, name: `${file}.mp4`, bytes: blob?.size ?? 0, blob: blob ?? undefined });
      }
    } catch (e) {
      // Closing the browser's own dialog is not a failure.
      if (!signal.aborted && (e as Error)?.name !== 'AbortError') { console.error(e); setFailed(true); }
    } finally { stop.current = null; setJob(null); }
  }, [film, shelf, name]);
  return { job, made, failed, run, cancel: useCallback(() => stop.current?.abort(), []) };
}
