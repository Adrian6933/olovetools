import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, LoaderCircle, RotateCw, Scissors, X } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import type { Clips, Entry } from '../../../lib/clips/useClips';
import { isReady, lengthOf } from '../../../lib/clips/useClips';
import type { Job } from '../../../lib/clips/useSave';
import { stamp } from '../../../lib/film/time';
import { Button, cx } from '../../../components/ui';

interface Props { t: ToolProps['t']; clips: Clips; active: string | null; job: Job | null; onActive: (id: string) => void }

/** The clips in a column, in the order they are going to be saved. */
export function Tray({ t, clips, active, job, onActive }: Props) {
  const { list, move, remove, retry } = clips, held = useRef<string | null>(null), [over, setOver] = useState<string | null>(null);
  const state = (e: Entry) => {
    if (e.state === 'wait') return <span className="flex items-center gap-1.5"><LoaderCircle className="size-3.5 animate-spin" />{t.reading}</span>;
    if (!isReady(e)) return <span className="text-ui-danger">{t[`error_${e.state}`]}</span>;
    return <span className="flex items-center gap-1.5 truncate"><span className="truncate">{e.clip.who}</span><span className="tabular-nums">{stamp(lengthOf(e))}</span>{(e.start > 0 || e.end !== null) && <Scissors className="size-3.5 shrink-0" aria-label={t.isCut} />}</span>;
  };
  return (
    <ol aria-label={t.list} className="space-y-1">
      {list.map((e, i) => {
        const f = job?.at[e.id];
        return (
          <li key={e.id} draggable={!job} onDragStart={ev => { held.current = e.id; ev.dataTransfer.effectAllowed = 'move'; }} onDragEnd={() => { held.current = null; setOver(null); }}
            onDragOver={ev => { if (held.current) { ev.preventDefault(); setOver(e.id); } }} onDrop={ev => { ev.preventDefault(); if (held.current) move(held.current, i); setOver(null); }}
            className={cx('group relative flex items-center gap-1 overflow-hidden rounded-ui pe-1', active === e.id ? 'bg-acc/15' : 'hover:bg-ui-fill', over === e.id && 'ring-2 ring-[var(--ui-accent)]')}>
            <button type="button" aria-current={active === e.id || undefined} onClick={() => onActive(e.id)} className="ui-focus flex min-w-0 flex-1 items-center gap-3 rounded-ui p-2 text-start cursor-pointer">
              <span className="relative aspect-video w-22 shrink-0 overflow-hidden rounded-ui-sm bg-ui-fill-strong">{e.clip?.thumb && <img src={e.clip.thumb} alt="" draggable={false} className="size-full object-cover" />}</span>
              <span className="min-w-0 flex-1"><span className="line-clamp-1 text-[15px] font-medium">{e.clip?.title ?? e.id}</span><span className="block truncate text-[13px] text-ui-muted">{state(e)}</span></span>
            </button>
            {e.state !== 'wait' && !isReady(e) && <Button size="icon" variant="ghost" aria-label={t.retry} icon={<RotateCw />} onClick={() => retry(e.id)} />}
            {list.length > 1 && active === e.id && !job && <span className="flex flex-col">
              <button type="button" aria-label={t.up} disabled={!i} onClick={() => move(e.id, i - 1)} className="ui-focus rounded-md p-1 text-ui-muted cursor-pointer disabled:opacity-30"><ArrowUp className="size-4" /></button>
              <button type="button" aria-label={t.down} disabled={i === list.length - 1} onClick={() => move(e.id, i + 1)} className="ui-focus rounded-md p-1 text-ui-muted cursor-pointer disabled:opacity-30"><ArrowDown className="size-4" /></button>
            </span>}
            <Button size="icon" variant="ghost" aria-label={t.ui.remove} icon={<X />} disabled={!!job} onClick={() => remove(e.id)} />
            {f !== undefined && <span className="absolute inset-x-0 bottom-0 h-1 origin-left bg-acc transition-transform" style={{ transform: `scaleX(${f})` }} />}
          </li>
        );
      })}
    </ol>
  );
}
