import { useCallback, useEffect, useRef, useState } from 'react';
import { useUndo } from '../../../components/ui';
import { EMPTY, PHOTO, PIECE, nearest, newId, revive, tidy, total, type Film, type Piece, type Track } from './model';
import { forget, read, restore, stills, store, wave, type Shelf, type Source } from './shelf';

export type Pick = { kind: 'piece' | 'title' | 'track'; id: string } | null;

const pieceOf = (s: Source): Piece => ({ ...PIECE, id: newId(), src: s.id, kind: s.kind === 'image' ? 'image' : 'video', end: s.kind === 'image' ? PHOTO : s.seconds });
export const trackOf = (s: Source, at = 0, volume = 0.6): Track => ({ id: newId(), src: s.id, at, start: 0, end: s.seconds, volume, fadeIn: 0, fadeOut: volume < 1 ? 1.5 : 0, loop: false });

/** The film, its files and what is selected. Everything stays in this browser between visits. */
export function useProject(onBad: (name: string) => void) {
  const { value: film, set, undo, redo, reset, canUndo, canRedo } = useUndo<Film>(EMPTY);
  const [shelf, setShelf] = useState<Shelf>({}), [picked, setPicked] = useState<Pick>(null), [loading, setLoading] = useState(0), [ready, setReady] = useState(false);
  const bad = useRef(onBad), opening = useRef<Promise<void> | null>(null), now = useRef(film);
  bad.current = onBad;
  now.current = film;

  const edit = useCallback((change: (f: Film) => Film) => set(f => tidy(change(f))), [set]);
  const put = useCallback((list: Source[]) => {
    setShelf(all => ({ ...all, ...Object.fromEntries(list.map(s => [s.id, s])) }));
    for (const s of list) {
      const more = (extra: Partial<Source>) => setShelf(all => (all[s.id] ? { ...all, [s.id]: { ...all[s.id], ...extra } } : all));
      if (s.kind === 'video') void stills(s).then(strip => more({ strip }));
      if (s.kind === 'audio') void wave(s).then(w => more({ wave: w }));
    }
  }, []);

  /** Opens files and puts them on the shelf, in the order they came. */
  const load = useCallback(async (files: File[]): Promise<Source[]> => {
    setLoading(n => n + files.length);
    const got: Source[] = [];
    for (const f of files) { try { got.push(await read(f, f.name, newId())); } catch { bad.current(f.name); } setLoading(n => n - 1); }
    put(got);
    return got;
  }, [put]);

  /** Videos and photos go after `after`, or at the end; songs start at `at`. */
  const add = useCallback(async (files: File[], after?: string | null, at = 0) => {
    await opening.current;
    const got = await load(files), pieces = got.filter(s => s.kind !== 'audio').map(pieceOf), tracks = got.filter(s => s.kind === 'audio').map(s => trackOf(s, at));
    if (!got.length) return;
    edit(f => {
      const i = after ? f.pieces.findIndex(p => p.id === after) + 1 : 0, spot = i || f.pieces.length, first = got.find(s => s.kind !== 'audio');
      return { ...f, ratio: !f.pieces.length && first ? nearest(first.w, first.h) : f.ratio, pieces: [...f.pieces.slice(0, spot), ...pieces, ...f.pieces.slice(spot)], tracks: [...f.tracks, ...tracks] };
    });
    if (tracks[0]) setPicked({ kind: 'track', id: tracks[0].id }); else if (pieces.length === 1) setPicked({ kind: 'piece', id: pieces[0].id });
  }, [edit, load]);

  const clear = useCallback(() => {
    void forget().catch(() => undefined);
    setShelf(all => { Object.values(all).forEach(s => URL.revokeObjectURL(s.url)); return {}; });
    setPicked(null);
    reset(EMPTY);
  }, [reset]);

  useEffect(() => {
    let gone = false;
    opening.current = (async () => {
      const had = await restore().catch(() => null), f = had && revive(had.film);
      if (gone || !had || !f) return;
      const here = new Set(had.sources.map(s => s.id)), next = { ...f, pieces: f.pieces.filter(p => here.has(p.src)), tracks: f.tracks.filter(x => here.has(x.src)) };
      if (!next.pieces.length) return;
      put(had.sources);
      reset(next);
    })().finally(() => { if (!gone) setReady(true); });
    return () => { gone = true; };
  }, [put, reset]);

  useEffect(() => {
    if (!ready || (!film.pieces.length && !film.tracks.length)) return;
    const id = setTimeout(() => void store(film, shelf).catch(() => undefined), 800);
    return () => clearTimeout(id);
  }, [film, shelf, ready]);

  // Undoing may take away what was selected.
  const alive = picked && ({ piece: film.pieces, title: film.titles, track: film.tracks }[picked.kind] as { id: string }[]).some(x => x.id === picked.id) ? picked : null;
  return { film, edit, undo, redo, reset, canUndo, canRedo, shelf, load, add, clear, picked: alive, pick: setPicked, loading, ready, length: total(film), now };
}
export type Project = ReturnType<typeof useProject>;
