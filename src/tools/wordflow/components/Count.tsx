import React from 'react';
import { NumberInput, Select, Segmented, cx } from '../../../components/ui';
import { READING_WPM, SPEAKING_WPM, secondsFor } from '../lib/analyze';
import { LIMITS, sms } from '../lib/limits';
import type { PanelProps } from '../WordFlow';

export interface Goal { n: number; unit: 'words' | 'chars'; kind: 'min' | 'max' }
export function Count({ lang, t, text, a, goal, setGoal }: PanelProps) {
  const c = a.counts, num = (n: number) => n.toLocaleString(lang), time = (s: number) => { const m = Math.floor(s / 60), r = Math.round(s % 60); return s < 1 ? '0:00' : m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} h` : `${m}:${String(r).padStart(2, '0')} min`; }, message = sms(text);
  const line = (label: string, value: string) => <div className="flex items-baseline justify-between gap-4 py-2.5 border-t border-ui-border first:border-0"><dt className="text-ui-muted">{label}</dt><dd className="font-medium tabular-nums">{value}</dd></div>;
  return (
    <div className="space-y-4">
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5"><dl>{line(t.chars, num(c.chars))}{line(t.noSpaces, num(c.charsNoSpaces))}{line(t.sentences, num(c.sentences))}{line(t.paragraphs, num(c.paragraphs))}{line(t.pages, num(Math.ceil(c.words / 275)))}{line(t.toRead, time(secondsFor(c.words, READING_WPM[a.lang])))}{line(t.toSay, time(secondsFor(c.words, SPEAKING_WPM[a.lang])))}</dl></section>
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5 space-y-3"><h2 className="font-semibold">{t.goal}</h2><Segmented fill label={t.goal} value={goal.kind} onChange={kind => setGoal({ ...goal, kind })} options={[{ value: 'min', label: t.atLeast }, { value: 'max', label: t.atMost }]} /><div className="grid grid-cols-2 gap-2"><NumberInput label={t.goal} value={goal.n} onChange={n => setGoal({ ...goal, n })} min={0} max={1e6} /><Select label={t.unit} value={goal.unit} onChange={unit => setGoal({ ...goal, unit })} options={[{ value: 'words', label: t.words }, { value: 'chars', label: t.chars }]} /></div></section>
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5"><h2 className="font-semibold mb-1">{t.fits}</h2><ul>{LIMITS.map(l => { const used = l.count(text), left = l.max - used; return <li key={l.id} className="py-2.5 border-t border-ui-border first:border-0"><div className="flex justify-between gap-3"><span>{l.id === 'bio' ? t.lim_bio : l.id === 'yt' ? t.lim_yt : l.id === 'title' ? t.lim_title : l.id === 'meta' ? t.lim_meta : l.name}</span><span className={cx('tabular-nums', left < 0 ? 'text-ui-danger font-medium' : 'text-ui-muted')}>{num(left)}</span></div><i aria-hidden="true" className="block h-1 mt-1.5 rounded-full bg-ui-fill overflow-hidden"><i className={cx('block h-full rounded-full', left < 0 ? 'bg-ui-danger' : 'bg-acc')} style={{ width: `${Math.min(100, (used / l.max) * 100)}%` }} /></i></li>; })}<li className="pt-2.5 border-t border-ui-border"><div className="flex justify-between gap-3"><span>SMS</span><span className="text-ui-muted tabular-nums">{t.smsParts.replace('{n}', String(message.parts))}</span></div>{!message.plain && <p className="text-[13px] text-ui-muted">{t.smsSpecial}</p>}</li></ul></section>
    </div>
  );
}
