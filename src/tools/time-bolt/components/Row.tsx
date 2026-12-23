import React from 'react';
import { Moon, Sun, X } from 'lucide-react';
import { Button, cx } from '../../../components/ui';
import type { City } from '../../../lib/cities';
import type { Cell, Day } from '../lib/plan';

const FILL = { work: 'bg-acc text-acc-ink', edge: 'bg-acc/25 text-ui-text', night: 'bg-ui-fill text-ui-subtle' };
interface Props { city: City; base: boolean; diff: string; time: string; date: string; note?: string; night: boolean; cells: Cell[]; day: Day; at: number; live: boolean; h12: boolean; onAt: (at: number) => void; onBase: () => void; onRemove?: () => void; removeLabel: string; baseLabel: string }
export function Row({ city, base, diff, time, date, note, night, cells, day, at, live, h12, onAt, onBase, onRemove, removeLabel, baseLabel }: Props) {
  const span = day.hours * 36e5, spot = ((at - day.start) / span) * 100, Icon = night ? Moon : Sun;
  return (
    <li className="grid grid-cols-1 lg:grid-cols-[21rem_minmax(0,1fr)] gap-x-5 gap-y-2.5 items-center py-4 group">
      <div className="flex items-center gap-3 min-w-0"><Icon className={cx('w-5 h-5 shrink-0', night ? 'text-ui-subtle' : 'text-acc-text')} aria-hidden="true" /><button type="button" onClick={onBase} aria-pressed={base} title={baseLabel} className="ui-focus rounded-ui-sm text-start min-w-0 flex-1 cursor-pointer"><span className={cx('block truncate text-[17px]', base ? 'font-semibold' : 'font-medium')}>{city.name}</span><span className="block truncate text-[13px] text-ui-muted">{[date, diff].filter(Boolean).join(', ')}</span></button><span className="text-[1.7rem] font-semibold tracking-tight tabular-nums whitespace-nowrap">{time}</span>{onRemove ? <Button size="icon-sm" variant="ghost" icon={<X />} aria-label={`${removeLabel}: ${city.name}`} onClick={onRemove} /> : <span className="w-8" />}</div>
      <div className="relative">
        <div className="flex h-11 rounded-ui-sm overflow-hidden" aria-hidden="true">{cells.map((c, i) => <span key={i} className={cx('flex-1 min-w-0 grid place-items-center text-xs tabular-nums', FILL[c.part], c.hour === 0 && i > 0 && 'border-s-2 border-ui-bg')}><span className={cx('relative z-10 whitespace-nowrap', c.hour % 3 && 'max-md:hidden')}>{h12 ? c.hour % 12 || 12 : c.hour}</span></span>)}</div>
        <span aria-hidden="true" className="absolute -inset-y-1.5 w-[3px] -translate-x-1/2 rounded-full bg-ui-text shadow-[0_0_0_2px_var(--color-ui-bg)] pointer-events-none" style={{ insetInlineStart: `${spot}%` }} />
        <input type="range" min={0} max={day.hours * 60 - 15} step={live ? 1 : 15} value={Math.round((at - day.start) / 6e4)} onChange={e => onAt(day.start + Math.round(Number(e.target.value) / 15) * 9e5)} aria-label={city.name} aria-valuetext={`${date}, ${time}`} className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize touch-pan-y focus-visible:opacity-100 focus-visible:bg-transparent accent-[var(--ui-accent)]" />
      </div>
      {note && <p className="lg:col-start-2 text-[13px] text-ui-warning">{note}</p>}
    </li>
  );
}
