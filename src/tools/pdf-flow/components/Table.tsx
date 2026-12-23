import React, { useMemo, useRef } from 'react';
import { Check, RotateCw, Scissors, Trash2 } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { cx } from '../../../components/ui';
import type { Deck, Source } from '../types';
import { turned } from '../lib/geometry';
import { PageFace } from './Sheet';
import { useDrag } from './useDrag';

interface Props { t: ToolProps['t']; deck: Deck; change: (f: (d: Deck) => Deck) => void; sources: Map<string, Source>; picked: Set<string>; setPicked: (s: Set<string>) => void; open: (id: string) => void; size: number }
const TINY = 'ui-focus absolute grid place-items-center w-8 h-8 rounded-full shadow-ui-knob cursor-pointer transition-opacity duration-150 active:scale-90 [&_svg]:w-4 [&_svg]:h-4';

/** Every page on the table: drag to order, touch to open, cut between two. */
export function Table({ t, deck, change, sources, picked, setPicked, open, size }: Props) {
  const box = useRef<HTMLUListElement>(null), last = useRef(-1), { sheets } = deck, several = useMemo(() => new Set(sheets.map(s => s.source)).size > 1, [sheets]);
  const move = (ids: string[], to: number) => change(d => { const take = new Set(ids), before = d.sheets.slice(0, to).filter(s => !take.has(s.id)), mine = d.sheets.filter(s => take.has(s.id)), after = d.sheets.slice(to).filter(s => !take.has(s.id)), next = [...before, ...mine, ...after]; return next.every((s, i) => s === d.sheets[i]) ? d : { ...d, sheets: next }; });
  const { drag, start, dragged } = useDrag(box, id => (picked.has(id) ? sheets.filter(s => picked.has(s.id)).map(s => s.id) : [id]), move);
  const pick = (i: number, range: boolean) => { const next = new Set(picked), id = sheets[i].id; if (range && last.current >= 0) { const [a, b] = [last.current, i].sort((x, y) => x - y); for (let k = a; k <= b; k++) next.add(sheets[k].id); } else if (!next.delete(id)) next.add(id); last.current = i; setPicked(next); };
  const keys = (e: React.KeyboardEvent, i: number) => {
    const s = sheets[i], go = (n: number) => { e.preventDefault(); requestAnimationFrame(() => box.current?.querySelectorAll<HTMLElement>('[data-page]')[n]?.focus()); }, step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step && e.altKey) { const n = i + step; if (n >= 0 && n < sheets.length) { move([s.id], step > 0 ? i + 2 : i - 1); go(n); } } else if (step) go(Math.max(0, Math.min(sheets.length - 1, i + step))); else if (e.key === ' ') { e.preventDefault(); pick(i, e.shiftKey); }
  };
  let no = 0;
  return (
    <>
      <ul ref={box} aria-label={t.pages} className="grid gap-x-5 gap-y-6 sm:gap-x-7 select-none" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(${size}px, 42%), 1fr))` }}>
        {sheets.map((s, i) => { const src = sources.get(s.source ?? ''), on = picked.has(s.id), held = drag?.ids.includes(s.id), label = `${t.page} ${i + 1}`; no++; const mine = no; if (s.cut) no = 0; return (
          <li key={s.id} data-card className="group relative flex flex-col items-center">
            {drag && (drag.to === i || (drag.to === sheets.length && i === sheets.length - 1)) && <span aria-hidden="true" className={cx('absolute -top-1 bottom-6 w-1 rounded-full bg-acc z-10', drag.to === i ? '-start-3 sm:-start-4' : '-end-3 sm:-end-4')} />}
            <div className={cx('relative w-full flex-1 flex items-end justify-center transition-opacity', held && 'opacity-30')}>
              <div className="relative" style={{ width: `${Math.min(1, ((s.turn % 180 ? s.h / s.w : s.w / s.h) * 1.38)) * 100}%` }}>
                <button type="button" data-page aria-label={label} title={t.openPage} onPointerDown={start(s.id)} onContextMenu={e => { if (dragged()) e.preventDefault(); }} onKeyDown={e => keys(e, i)} onClick={e => { if (dragged()) return; if (e.shiftKey || e.metaKey || e.ctrlKey) pick(i, e.shiftKey); else open(s.id); }} className={cx('ui-focus block w-full cursor-grab active:cursor-grabbing rounded-[3px] shadow-[0_1px_2px_rgba(0,0,0,.18),0_6px_18px_rgba(0,0,0,.14)] transition-[box-shadow,transform] duration-150', !drag && 'hover:-translate-y-0.5', on && 'outline-3 outline-(--ui-accent) outline-offset-3')} style={{ touchAction: 'manipulation', WebkitTouchCallout: 'none' }}>
                  <PageFace sheet={s} source={src} dots={size * 1.6} answers={deck.answers[s.source ?? '']} className="rounded-[3px]" />
                </button>
                <button type="button" data-still role="checkbox" aria-checked={on} aria-label={`${t.pick} ${label}`} onClick={e => pick(i, e.shiftKey)} className={cx(TINY, 'top-1.5 start-1.5', on ? 'bg-acc text-acc-ink' : 'bg-white/90 text-transparent ring-1 ring-black/25', !on && !picked.size && 'pointer-fine:opacity-0 group-hover:opacity-100 focus-visible:opacity-100')}><Check strokeWidth={3} /></button>
                <span data-still className="hidden pointer-fine:flex gap-1 absolute top-1.5 end-1.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  <button type="button" aria-label={`${t.rotate} ${label}`} title={t.rotate} onClick={() => change(d => ({ ...d, sheets: d.sheets.map(x => (x.id === s.id ? { ...x, turn: turned(x.turn + 90) } : x)) }))} className={cx(TINY, '!static bg-white/90 text-black')}><RotateCw /></button>
                  <button type="button" aria-label={`${t.ui.remove} ${label}`} title={t.ui.remove} onClick={() => change(d => ({ ...d, sheets: d.sheets.filter(x => x.id !== s.id) }))} className={cx(TINY, '!static bg-white/90 text-black')}><Trash2 /></button>
                </span>
              </div>
            </div>
            <p className="mt-2 h-4 max-w-full text-xs leading-4 text-ui-muted tabular-nums truncate">{mine}{several && src && s.page === 0 ? <span className="ms-1.5 text-ui-text">{src.name}</span> : null}</p>
            {i < sheets.length - 1 && <button type="button" aria-pressed={s.cut} aria-label={`${s.cut ? t.uncut : t.cut} ${i + 1}`} title={s.cut ? t.uncut : t.cut} onClick={() => change(d => ({ ...d, sheets: d.sheets.map(x => (x.id === s.id ? { ...x, cut: !x.cut } : x)) }))} className={cx('ui-focus absolute top-0 bottom-6 z-[5] w-6 -end-[22px] sm:-end-[26px] rounded-full cursor-pointer grid place-items-center transition-opacity', s.cut ? 'text-acc-text' : 'text-ui-muted opacity-0 pointer-fine:hover:opacity-100 focus-visible:opacity-100')}>
              <span aria-hidden="true" className="absolute inset-y-0 left-1/2 border-s-2 border-dashed border-current" /><span className="relative grid place-items-center w-6 h-6 rounded-full bg-ui-bg"><Scissors className="w-4 h-4 -rotate-90" aria-hidden="true" /></span></button>}
          </li>); })}
      </ul>
      {drag && <div aria-hidden="true" className="fixed z-50 pointer-events-none w-24 -rotate-3" style={{ left: drag.x - 48, top: drag.y - 40 }}>{drag.ids.slice(0, 3).reverse().map((id, k, all) => { const s = sheets.find(x => x.id === id)!; return <div key={id} className={cx('shadow-ui-pop', k < all.length - 1 && 'absolute inset-0')} style={{ transform: `rotate(${(all.length - 1 - k) * 5}deg)` }}><PageFace eager sheet={s} source={sources.get(s.source ?? '')} dots={size * 1.6} /></div>; })}{drag.ids.length > 1 && <span className="absolute -top-3 -end-3 min-w-7 h-7 px-2 grid place-items-center rounded-full bg-acc text-acc-ink text-sm font-semibold tabular-nums">{drag.ids.length}</span>}</div>}
    </>
  );
}
