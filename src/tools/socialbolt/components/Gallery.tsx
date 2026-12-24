import { useEffect, useRef, useState } from 'react';
import { ArrowDown, Check, Clapperboard } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Progress, cx, downloadBlob, toast } from '../../../components/ui';
import { canEncodeMp4 } from '../../../lib/encode';
import type { Asset, ResolvedMedia } from '../types';
import type { Grab } from '../lib/useGrab';
import { filenameFor } from '../lib/socialApi';
import { photosToVideo } from '../lib/make';
import { zipOf } from '../lib/zip';
import { Picture } from './Picture';

/** Photos of a carousel: all are chosen at first, tapping one leaves it out. */
export function Gallery({ t, media, photos, song, grab }: { t: ToolProps['t']; media: ResolvedMedia; photos: Asset[]; song?: Asset; grab: Grab }) {
  const [out, setOut] = useState<string[]>([]), [busy, setBusy] = useState<number | null>(null), [films, setFilms] = useState(false);
  const stop = useRef<AbortController | null>(null);
  useEffect(() => { setFilms(canEncodeMp4()); return () => stop.current?.abort(); }, []);
  const chosen = photos.filter(p => !out.includes(p.id));
  const nameOf = (a: Asset) => filenameFor(media, a, photos.length > 1 ? String(photos.indexOf(a) + 1).padStart(2, '0') : '');

  const work = async (job: (signal: AbortSignal) => Promise<void>) => {
    const { signal } = stop.current = new AbortController();
    setBusy(0);
    try { await job(signal); } catch { if (!signal.aborted) toast(t.err_download_failed, 'error'); }
    setBusy(null);
  };
  const files = async (share: number) => {
    let done = 0;
    return Promise.all(chosen.map(async a => { const blob = await grab.get(a, nameOf(a)); setBusy((++done / chosen.length) * share); return { name: nameOf(a), blob }; }));
  };
  const save = () => work(async () => { const all = await files(1); downloadBlob(all.length > 1 ? await zipOf(all) : all[0].blob, all.length > 1 ? nameOf(chosen[0]).replace(/( \(\d+\))?\.\w+$/, '.zip') : all[0].name); });
  const film = () => work(async signal => {
    const all = await files(0.2), music = song ? await grab.get(song, 'song.mp3').catch(() => null) : null;
    downloadBlob(await photosToVideo(all.map(f => f.blob), music, p => setBusy(0.2 + p * 0.8), signal), nameOf(chosen[0]).replace(/( \(\d+\))?\.\w+$/, '.mp4'));
  });
  return (
    <div className="space-y-5">
      <ul className={cx('grid gap-2', photos.length === 1 ? 'grid-cols-1' : 'grid-cols-3 sm:grid-cols-4')}>
        {photos.map((a, i) => {
          const on = !out.includes(a.id);
          if (photos.length === 1) return <li key={a.id}><Picture url={a.url} className="mx-auto max-h-[60vh] rounded-ui-lg bg-ui-fill" /></li>;
          return (
            <li key={a.id}>
              <button type="button" aria-pressed={on} aria-label={`${t.assetPhoto} ${i + 1}`} onClick={() => setOut(o => (on ? [...o, a.id] : o.filter(x => x !== a.id)))} className="ui-focus relative block w-full aspect-[3/4] overflow-hidden rounded-ui bg-ui-fill cursor-pointer">
                <Picture url={a.thumb || a.url} className={cx('size-full object-cover transition', !on && 'opacity-35')} />
                <span className={cx('absolute end-2 top-2 grid size-6 place-items-center rounded-full', on ? 'bg-acc text-acc-ink' : 'bg-black/40')}>{on && <Check className="size-4" strokeWidth={3} />}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {busy === null
        ? <div className="flex flex-wrap gap-2">
            <Button variant="primary" className="h-13 grow px-6" icon={<ArrowDown />} disabled={!chosen.length} onClick={() => void save()}>{photos.length === 1 ? t.savePhoto : t.savePhotos.replace('{n}', String(chosen.length))}</Button>
            {films && photos.length > 1 && <Button className="h-13 grow px-6" icon={<Clapperboard />} disabled={!chosen.length} onClick={() => void film()}>{song ? t.filmSong : t.film}</Button>}
          </div>
        : <div className="flex items-center gap-3"><Progress className="flex-1" label={t.ui.working} value={busy * 100} /><Button variant="ghost" onClick={() => stop.current?.abort()}>{t.cancel}</Button></div>}
    </div>
  );
}
