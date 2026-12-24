import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, LoaderCircle, Plus, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { ClipError, PERIODS, type Clip, type ClipSite, type Period } from '../../lib/clips/types';
import { stamp } from '../../lib/film/time';
import { Button, Segmented, cx } from '../ui';

interface Props {
  t: ToolProps['t']; lang: string; site: ClipSite; login: string; chosen: ReadonlySet<string>; className?: string;
  onToggle: (c: Clip) => void; onAll: (list: Clip[]) => void; onClose: () => void; onFail: (key: string) => void;
}

/** The most watched clips of a channel, to pick from. */
export function Channel({ t, lang, site, login, chosen, className, onToggle, onAll, onClose, onFail }: Props) {
  const [period, setPeriod] = useState<Period>('week'), [list, setList] = useState<Clip[]>([]), [next, setNext] = useState<string>(), [busy, setBusy] = useState(true), turn = useRef(0);
  const fail = useRef(onFail);
  fail.current = onFail;
  const more = useCallback(async (after?: string) => {
    const mine = ++turn.current;
    setBusy(true);
    if (!after) setList([]);
    try {
      const page = await site.top(login, period, after);
      if (mine !== turn.current) return;
      setList(all => [...all, ...page.clips.filter(c => !all.some(x => x.id === c.id))]);
      setNext(page.next);
    } catch (e) { if (mine === turn.current) fail.current(e instanceof ClipError ? e.key : 'net'); }
    if (mine === turn.current) setBusy(false);
  }, [site, login, period]);
  useEffect(() => { void more(); return () => { turn.current++; }; }, [more]);

  const views = new Intl.NumberFormat(lang, { notation: 'compact', maximumFractionDigits: 1 }), day = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', year: 'numeric' }), who = list[0];
  return (
    <section aria-label={who?.who || login} className={cx('space-y-5', className)}>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="flex min-w-0 items-center gap-3 text-xl font-semibold">{who?.picture && <img src={who.picture} alt="" className="size-10 rounded-full" />}<span className="truncate">{who?.who || login}</span></h2>
        <Segmented label={t.period} value={period} onChange={setPeriod} options={PERIODS.map(p => ({ value: p, label: t[`period_${p}`] }))} className="max-sm:order-last max-sm:w-full" />
        <span className="ms-auto flex gap-2">
          {list.length > 0 && <Button size="sm" onClick={() => onAll(list)}>{t.addAll}</Button>}
          <Button size="icon" variant="ghost" aria-label={t.ui.close} icon={<X />} onClick={onClose} />
        </span>
      </div>
      {!busy && !list.length && <p className="py-8 text-center text-ui-muted">{t.noClips}</p>}
      <ul className="grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4">
        {list.map(c => {
          const on = chosen.has(c.id);
          return (
            <li key={c.id}>
              <button type="button" aria-pressed={on} onClick={() => onToggle(c)} className="ui-focus group block w-full rounded-ui text-start cursor-pointer">
                <span className={cx('relative block aspect-video overflow-hidden rounded-ui bg-ui-fill', on && 'ring-3 ring-[var(--ui-accent)]')}>
                  {c.thumb && <img src={c.thumb} alt="" loading="lazy" className="size-full object-cover transition group-hover:scale-[1.03]" />}
                  <span className="absolute end-2 bottom-2 rounded-md bg-black/75 px-1.5 text-[13px] text-white tabular-nums">{stamp(c.seconds)}</span>
                  <span className={cx('absolute start-2 top-2 grid size-8 place-items-center rounded-full [&>svg]:size-4.5', on ? 'bg-acc text-acc-ink' : 'bg-black/65 text-white')}>{on ? <Check /> : <Plus />}</span>
                </span>
                <span className="mt-2 line-clamp-2 text-[15px] font-medium leading-snug">{c.title}</span>
                <span className="text-[13px] text-ui-muted">{t.views.replace('{n}', views.format(c.views))}, {c.date && day.format(new Date(c.date))}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {busy ? <LoaderCircle className="mx-auto my-6 size-6 animate-spin text-ui-muted" aria-label={t.ui.working} /> : next && <div className="text-center"><Button onClick={() => void more(next)}>{t.moreClips}</Button></div>}
    </section>
  );
}
