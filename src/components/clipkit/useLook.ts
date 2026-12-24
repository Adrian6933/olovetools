import { useCallback, useMemo, useState } from 'react';
import { LABEL, type Label } from '../../lib/film/label';
import { SHAPE, type Shape } from '../../lib/film/types';
import type { Look } from '../../lib/clips/make';
import type { Clips, ReadyEntry } from '../../lib/clips/useClips';
import { usePersisted } from '../ui';

type Kept = Omit<Look, 'label'> & { label: Omit<Label, 'logo'> };
const START: Kept = { want: 'best', shape: SHAPE, known: {}, sound: false, label: LABEL };
const valid = (v: unknown): boolean => { const k = v as Kept; return !!k?.shape?.cam && !!k.known && typeof k.label?.text === 'string' && typeof k.label.font === 'string'; };

/** How everything is going to come out. It stays the same for the next visit. */
export function useLook(key: string, clips: Clips) {
  const [kept, setKept] = usePersisted<Kept>(key, START, valid), [logo, setLogo] = useState<ImageBitmap>();
  const look = useMemo<Look>(() => ({ ...kept, label: { ...kept.label, logo } }), [kept, logo]);
  const set = useCallback((next: Partial<Omit<Look, 'label'>>) => setKept(k => ({ ...k, ...next })), [setKept]);
  const setLabel = useCallback((next: Partial<Label>) => {
    if ('logo' in next) setLogo(next.logo);
    const { logo: _, ...rest } = next;
    setKept(k => ({ ...k, label: { ...k.label, ...rest } }));
  }, [setKept]);
  /** The kind is for all of them; where to look, for that clip and the next ones of its channel. */
  const setShape = useCallback((next: Shape, e?: ReadyEntry) => {
    if (e && next.kind !== 'full') clips.change(e.id, { shape: next });
    setKept(k => ({ ...k, shape: e ? { ...k.shape, kind: next.kind } : next, known: e && next.kind !== 'full' ? { ...k.known, [e.clip.login]: next } : k.known }));
  }, [setKept, clips.change]);
  return { look, set, setLabel, setShape };
}
