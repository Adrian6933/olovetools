import React, { useEffect, useMemo, useState } from 'react';
import { CircleAlert, CircleCheck, Eye, EyeOff } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, TextInput, cx } from '../../../components/ui';
import { commonPasswords } from '../lib/common';
import { SCENARIOS, estimateBits } from '../lib/entropy';
import { timesLeaked } from '../lib/leaks';
import { allWords } from '../lib/lists';
import { Meter, howLong } from './Strength';

export function Check({ lang, t }: ToolProps) {
  const [text, setText] = useState(''), [seen, setSeen] = useState(false), [words, setWords] = useState<ReadonlySet<string>>(), [leak, setLeak] = useState<number | 'busy' | 'fail' | null>(null);
  useEffect(() => { void allWords().then(setWords); }, []); useEffect(() => setLeak(null), [text]);
  const e = useMemo(() => estimateBits(text, commonPasswords(), words), [text, words]), leaked = typeof leak === 'number' && leak > 0, bits = leaked ? Math.min(e.bits, 10) : e.bits, ask = async () => { setLeak('busy'); try { setLeak(await timesLeaked(text)); } catch { setLeak('fail'); } };
  return (
    <div className="space-y-5">
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5 sm:p-8 space-y-6"><label className="block"><span className="block font-medium mb-3">{t.yours}</span><span className="relative block"><TextInput type={seen ? 'text' : 'password'} value={text} autoComplete="off" spellCheck={false} onChange={x => setText(x.target.value)} className="w-full h-14! text-xl! pe-14 font-mono" /><Button size="icon-sm" variant="ghost" className="absolute! end-2.5 top-1/2 -translate-y-1/2" aria-label={seen ? t.hide : t.show} title={seen ? t.hide : t.show} icon={seen ? <EyeOff /> : <Eye />} onClick={() => setSeen(!seen)} /></span><span className="block text-[13px] text-ui-muted mt-2">{t.staysHere}</span></label>
        {text && <Meter bits={bits} t={t} />}
        {text && e.weaknesses.length > 0 && <ul className="space-y-2">{e.weaknesses.map(w => <li key={w.key} className="flex gap-2.5 text-[15px]"><CircleAlert className="w-5 h-5 shrink-0 text-ui-warning" />{t[w.key]}</li>)}</ul>}</section>
      {text && <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5 sm:p-8"><h2 className="font-medium mb-1">{t.leakTitle}</h2><p className="text-[15px] text-ui-muted">{t.leakText}</p>{leak === null || leak === 'busy' ? <Button variant="secondary" className="mt-4" disabled={leak === 'busy'} onClick={() => void ask()}>{leak === 'busy' ? t.ui.working : t.leakAsk}</Button> : <p role="status" className={cx('flex gap-2.5 mt-4 text-lg font-medium', leak === 'fail' ? 'text-ui-muted' : leaked ? 'text-ui-danger' : 'text-ui-success')}>{leak !== 'fail' && (leaked ? <CircleAlert className="w-6 h-6 shrink-0 mt-0.5" /> : <CircleCheck className="w-6 h-6 shrink-0 mt-0.5" />)}{leak === 'fail' ? t.leakFail : leaked ? t.leakYes.replace('{n}', leak.toLocaleString(lang)) : t.leakNo}</p>}</section>}
      {text && <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5 sm:p-8"><h2 className="font-medium mb-3">{t.timeTitle}</h2><dl>{SCENARIOS.map(s => <div key={s.id} className="grid sm:grid-cols-[minmax(0,1fr)_auto] gap-x-6 py-3 border-t border-ui-border first:border-0"><dt className="text-ui-muted text-[15px]">{t[s.key]}</dt><dd className="font-medium sm:text-end">{howLong(bits, s.guessesPerSecond, t, lang)}</dd></div>)}</dl></section>}
    </div>
  );
}
