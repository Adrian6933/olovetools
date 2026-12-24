import { useEffect, useRef, useState } from 'react';
import { AudioLines, Play, Plus } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Progress, toast } from '../../../components/ui';
import type { Cut, Moment, Source } from '../lib/types';
import { loudest } from '../lib/loud';
import { stamp } from '../../../lib/film/time';

interface Props { t: ToolProps['t']; lang: string; source: Source; moments: Moment[]; cuts: Cut[]; onMoments: (m: Moment[]) => void; onPlay: (m: Moment) => void; onAdd: (m: Moment) => void }

/** Where to look first: what viewers clipped of a broadcast, or the loudest of a file. */
export function Moments({ t, lang, source, moments, cuts, onMoments, onPlay, onAdd }: Props) {
  const [heard, setHeard] = useState<number | null>(null), stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), []);
  const listen = async () => {
    const job = stop.current = new AbortController();
    setHeard(0);
    try { const found = await loudest(source.blob!, setHeard, job.signal); onMoments(found); if (!found.length) toast(t.noMoments); } catch { if (!job.signal.aborted) toast(t.ui.failed, 'error'); }
    setHeard(null);
  };
  if (heard !== null) return <div className="flex items-center gap-3"><Progress className="flex-1" label={t.listening} value={heard * 100} /><Button variant="ghost" onClick={() => stop.current?.abort()}>{t.cancel}</Button></div>;
  if (!moments.length) return source.blob ? <Button variant="ghost" icon={<AudioLines />} onClick={() => void listen()}>{t.findLoud}</Button> : null;
  return (
    <section className="space-y-3">
      <h3 className="text-[17px] font-semibold">{source.blob ? t.loudTitle : t.crowdTitle}</h3>
      <ul className="flex gap-3 overflow-x-auto pb-3 [scrollbar-width:thin]">
        {moments.slice(0, 40).map(m => {
          const taken = cuts.some(c => c.start === m.start && c.end === m.end);
          return (
            <li key={m.start} className="w-52 shrink-0 space-y-2 rounded-ui bg-ui-surface p-2 shadow-ui-card">
              <button type="button" onClick={() => onPlay(m)} aria-label={`${t.play} ${m.title || stamp(m.start)}`} className="ui-focus relative grid aspect-video w-full place-items-center overflow-hidden rounded-ui-sm bg-ui-fill cursor-pointer">
                {m.thumb && <img src={m.thumb} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />}
                <Play className="relative size-9 rounded-full bg-black/60 fill-white p-2.5 text-white" aria-hidden />
              </button>
              <div className="flex items-center gap-1 ps-1">
                <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{m.title || stamp(m.start)}</span><span className="block truncate text-[13px] text-ui-muted tabular-nums">{m.views !== undefined ? `${t.views}: ${m.views.toLocaleString(lang)}` : `${Math.round(m.end - m.start)} s`}</span></span>
                <Button size="icon" aria-label={t.takeIt} icon={<Plus />} disabled={taken} onClick={() => onAdd(m)} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
