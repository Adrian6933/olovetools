import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, LoaderCircle, Play, RotateCw, SlidersHorizontal, X } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { TallView } from '../../../components/film/TallView';
import { Button, cx } from '../../../components/ui';
import { choose, shapeOf, type Look } from '../../../lib/clips/make';
import { isReady, lengthOf, type Entry, type ReadyEntry } from '../../../lib/clips/useClips';
import { stamp } from '../../../lib/film/time';
import { usePlayer } from '../../../lib/film/usePlayer';

interface Props {
  t: ToolProps['t']; entry: Entry; look: Look; place: { at: number; of: number }; /** 0–1 while it is being saved. */ progress?: number; busy: boolean; playing: boolean;
  onPlay: () => void; onEdit: () => void; onSave: () => void; onMove: (by: number) => void; onRemove: () => void; onRetry: () => void;
}

/** Plays inside its card, already in the shape it is going to come out. */
function Live({ t, entry, look }: { t: ToolProps['t']; entry: ReadyEntry; look: Look }) {
  const q = choose(entry.clip.qualities, 'best'), player = usePlayer(q.list ? { list: q.url } : { file: q.url }), shape = shapeOf(entry, look), tall = shape.kind !== 'full', begun = useRef(false);
  useEffect(() => { if (player.ready && !begun.current) { begun.current = true; player.play(entry.start, entry.end ?? entry.clip.seconds); } }, [player, entry]);
  return (
    <>
      <video ref={player.ref} playsInline poster={entry.clip.thumb || undefined} controls={!tall} className={cx('absolute inset-0 size-full object-contain', tall && 'opacity-0')} />
      {tall && <div className="absolute inset-0 grid place-items-center" onClick={player.toggle}><div className="h-full [&>canvas]:h-full [&>canvas]:w-auto"><TallView t={t} player={player} shape={shape} /></div></div>}
      {player.failed && <p role="alert" className="absolute inset-0 grid place-items-center bg-black/80 p-4 text-center text-[15px] text-white">{t.error_play}</p>}
    </>
  );
}

export function Card({ t, entry: e, look, place, progress, busy, playing, onPlay, onEdit, onSave, onMove, onRemove, onRetry }: Props) {
  const ready = isReady(e), [seen, setSeen] = useState(false);
  useEffect(() => { if (playing) setSeen(true); else setSeen(false); }, [playing]);
  return (
    <li className="group flex min-w-0 flex-col overflow-hidden rounded-ui-xl bg-ui-surface shadow-ui-card">
      <div className="relative aspect-video overflow-hidden bg-black">
        {ready && playing && seen ? <Live t={t} entry={e} look={look} /> : (
          <button type="button" disabled={!ready} aria-label={`${t.play}: ${e.clip?.title ?? e.id}`} onClick={onPlay} className="ui-focus absolute inset-0 cursor-pointer">
            {e.clip?.thumb && <img src={e.clip.thumb} alt="" className="size-full object-cover" />}
            {ready && <span className="absolute inset-0 m-auto grid size-13 place-items-center rounded-full bg-black/60 text-white"><Play className="size-6 fill-current" /></span>}
            {ready && <span className="absolute end-3 bottom-3 rounded-md bg-black/75 px-1.5 text-[13px] text-white tabular-nums">{stamp(lengthOf(e))}</span>}
            {e.state === 'wait' && <LoaderCircle className="absolute inset-0 m-auto size-7 animate-spin text-white" aria-label={t.reading} />}
          </button>
        )}
        <button type="button" aria-label={t.ui.remove} disabled={busy} onClick={onRemove} className="ui-focus absolute end-2 top-2 grid size-10 place-items-center rounded-full bg-black/60 text-white transition hover:bg-black/85 cursor-pointer disabled:opacity-40"><X className="size-5" /></button>
        {progress !== undefined && <span className="absolute inset-x-0 bottom-0 h-1.5 origin-left bg-acc transition-transform" style={{ transform: `scaleX(${progress})` }} />}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 font-medium leading-snug">{e.clip?.title ?? e.id}</h3>
          <p className="truncate pt-1 text-[15px] text-ui-muted">{ready || e.state === 'wait' ? [e.clip?.who, e.clip?.game].filter(Boolean).join(', ') : <span className="text-ui-danger">{t[`error_${e.state}`]}</span>}</p>
        </div>
        <div className="flex items-center gap-1">
          {ready || e.state === 'wait'
            ? <><Button size="sm" variant="primary" icon={<Download />} disabled={!ready || busy} onClick={onSave}>{t.ui.download}</Button><Button size="sm" icon={<SlidersHorizontal />} disabled={!ready || busy} onClick={onEdit}>{t.adjust}</Button></>
            : <Button size="sm" icon={<RotateCw />} onClick={onRetry}>{t.retry}</Button>}
          {place.of > 1 && <span className="ms-auto flex">
            <Button size="icon" variant="ghost" aria-label={t.up} icon={<ChevronLeft className="rtl:rotate-180" />} disabled={!place.at || busy} onClick={() => onMove(-1)} />
            <Button size="icon" variant="ghost" aria-label={t.down} icon={<ChevronRight className="rtl:rotate-180" />} disabled={place.at === place.of - 1 || busy} onClick={() => onMove(1)} />
          </span>}
        </div>
      </div>
    </li>
  );
}
