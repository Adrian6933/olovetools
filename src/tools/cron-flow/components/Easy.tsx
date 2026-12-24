import React from 'react';
import type { ToolProps } from '../../../sites/props';
import { Segmented, Select, cx } from '../../../components/ui';
import { fromCron, toCron, type Easy as Plan } from '../lib/easy';
import type { Cron } from '../lib/cron';

const FIELD = 'ui-focus h-11 rounded-ui-sm bg-ui-fill px-3.5 text-[17px] tabular-nums', START: Record<Plan['every'], Plan> = { minutes: { every: 'minutes', n: 5 }, hours: { every: 'hours', n: 1, minute: 0 }, week: { every: 'week', days: [1, 2, 3, 4, 5], time: '09:00' }, month: { every: 'month', day: 1, time: '09:00' } };
export function Easy({ cron, lang, t, onChange }: { cron: Cron | null; lang: string; t: ToolProps['t']; onChange: (s: string) => void }) {
  const e = cron && fromCron(cron), set = (p: Plan) => onChange(toCron(p)), num = (values: number[]) => values.map(n => ({ value: String(n), label: String(n) })), first = lang === 'en' || lang === 'pt' || lang === 'ja' || lang === 'hi' ? 0 : 1, name = (d: number, weekday: 'short' | 'long') => new Intl.DateTimeFormat(lang, { weekday, timeZone: 'UTC' }).format(Date.UTC(2023, 0, 1 + d)), time = (p: Extract<Plan, { time: string }>) => <label className="inline-flex items-center gap-2.5">{t.at}<input type="time" value={p.time} onChange={x => x.target.value && set({ ...p, time: x.target.value })} className={FIELD} /></label>;
  const steps = (all: number[], n: number) => num([...new Set([...all, n])].sort((a, b) => a - b));
  return (
    <div className="space-y-5">
      <Segmented label={t.repeat} value={(e?.every ?? 'custom') as Plan['every']} onChange={k => set(START[k])} options={(['minutes', 'hours', 'week', 'month'] as const).map(value => ({ value, label: t[`every_${value}`] }))} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 text-[17px] min-h-11">
        {!e ? <p className="text-[15px] text-ui-muted">{t.customHint}</p> : e.every === 'minutes' ? <label className="inline-flex items-center gap-2.5">{t.eachMinutes}<Select label={t.eachMinutes} value={String(e.n)} onChange={v => set({ ...e, n: Number(v) })} options={steps([1, 2, 5, 10, 15, 20, 30], e.n)} className="[&_select]:min-h-11" /></label>
          : e.every === 'hours' ? <><label className="inline-flex items-center gap-2.5">{t.eachHours}<Select label={t.eachHours} value={String(e.n)} onChange={v => set({ ...e, n: Number(v) })} options={steps([1, 2, 3, 4, 6, 8, 12], e.n)} className="[&_select]:min-h-11" /></label><label className="inline-flex items-center gap-2.5">{t.onMinute}<Select label={t.onMinute} value={String(e.minute)} onChange={v => set({ ...e, minute: Number(v) })} options={steps([0, 5, 10, 15, 20, 30, 45], e.minute)} className="[&_select]:min-h-11" /></label></>
          : e.every === 'week' ? <><div className="flex gap-1 sm:gap-1.5" role="group" aria-label={t.days}>{[0, 1, 2, 3, 4, 5, 6].map(i => (i + first) % 7).map(d => { const on = e.days.includes(d); return <button key={d} type="button" aria-pressed={on} aria-label={name(d, 'long')} onClick={() => { const days = on ? e.days.filter(x => x !== d) : [...e.days, d]; if (days.length) set({ ...e, days }); }} className={cx('ui-focus w-10 sm:w-11 h-11 rounded-full text-[13px] font-medium cursor-pointer transition-colors', on ? 'bg-acc text-acc-ink' : 'bg-ui-fill text-ui-muted hover:text-ui-text')}>{name(d, 'short').replace('.', '').slice(0, 3)}</button>; })}</div>{time(e)}</>
          : <><label className="inline-flex items-center gap-2.5">{t.onDay}<Select label={t.onDay} value={String(e.day)} onChange={v => set({ ...e, day: v === 'L' ? 'L' : Number(v) })} options={[...num(Array.from({ length: 31 }, (_, i) => i + 1)), { value: 'L', label: t.lastOne }]} className="[&_select]:min-h-11" /></label>{time(e)}</>}
      </div>
    </div>
  );
}
