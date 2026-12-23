import React, { useEffect, useRef, useState } from 'react';
import { Button, Segmented, TextInput, cx, usePersisted } from '../../../components/ui';
import type { ToolProps } from '../../../sites/props';
import { Switches } from './Switches';

type Kind = 'make' | 'read' | 'hex';
export function Practice({ t }: ToolProps) {
  const [kind, setKind] = useState<Kind>('make'), [level, setLevel] = useState<'4' | '6' | '8'>('4'), [goal, setGoal] = useState(0), [bits, setBits] = useState('0000'), [answer, setAnswer] = useState(''), [row, setRow] = useState(0), [best, setBest] = usePersisted('binary:best', 0), [state, setState] = useState<'' | 'right' | 'wrong'>(''), wait = useRef(0), n = +level;
  const next = (k = kind, size = n) => { clearTimeout(wait.current); setState(''); setAnswer(''); setGoal(old => { let v = old; while (v === old || v === 0) v = 1 + Math.floor(Math.random() * (2 ** size - 1)); if (k !== 'make') setBits(v.toString(2).padStart(size, '0')); return v; }); if (k === 'make') setBits('0'.repeat(size)); };
  useEffect(() => { next(kind, n); return () => clearTimeout(wait.current); }, [kind, n]);
  const good = () => { setState('right'); setRow(r => { const v = r + 1; if (v > best) setBest(v); return v; }); wait.current = window.setTimeout(() => next(), 900); };
  const flip = (i: number) => { if (state === 'right') return; const b = [...bits].map((x, k) => (k === i ? (x === '1' ? '0' : '1') : x)).join(''); setBits(b); if (parseInt(b, 2) === goal) good(); };
  const check = (e: React.FormEvent) => { e.preventDefault(); if (state === 'right' || !answer.trim()) return; if (parseInt(answer.trim(), kind === 'hex' ? 16 : 10) === goal) good(); else { setState('wrong'); setRow(0); } };
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><Segmented label={t.navPractice} value={kind} onChange={setKind} options={[{ value: 'make', label: t.p_make }, { value: 'read', label: t.p_read }, { value: 'hex', label: t.p_hex }]} /><Segmented label={t.level} value={level} onChange={v => { setRow(0); setLevel(v); }} options={(['4', '6', '8'] as const).map(value => ({ value, label: `${value} bits` }))} /></div>
      <section className={cx('rounded-ui-xl bg-ui-surface shadow-ui-card p-6 sm:p-10 transition-shadow', state === 'right' && 'shadow-[0_0_0_3px_var(--color-ui-success)]!')}>
        <p className="text-ui-muted text-center">{kind === 'make' ? t.ask_make : kind === 'read' ? t.ask_read : t.ask_hex}</p>
        {kind === 'make' && <p className="text-center text-[clamp(4rem,14vw,8rem)] leading-none font-semibold tracking-[-0.05em] tabular-nums my-6">{goal || '\u00a0'}</p>}
        <div className={cx('mx-auto', n < 8 && 'max-w-xl', kind !== 'make' && 'my-8')}><Switches bits={bits} label={t.b_bin} onFlip={kind === 'make' ? flip : undefined} worth={kind !== 'hex'} /></div>
        {kind !== 'make' && <form onSubmit={check} className="flex gap-2 max-w-xs mx-auto"><TextInput value={answer} onChange={e => { setAnswer(e.target.value); if (state === 'wrong') setState(''); }} aria-label={t.yourAnswer} placeholder={t.yourAnswer} inputMode={kind === 'hex' ? 'text' : 'numeric'} autoComplete="off" className="h-14 text-2xl! text-center tabular-nums w-full" /><Button type="submit" variant="primary" className="h-14">{t.check}</Button></form>}
        <p role="status" className={cx('mt-6 min-h-7 text-center font-medium', state === 'right' ? 'text-ui-success' : 'text-ui-danger')}>{state === 'right' ? t.right : state === 'wrong' ? t.wrong : ''}</p>
        <div className="flex items-center justify-between text-ui-muted"><span>{t.streak} <b className="text-ui-text tabular-nums">{row}</b></span><Button variant="ghost" size="sm" onClick={() => { setRow(0); next(); }}>{t.skip}</Button><span>{t.best} <b className="text-ui-text tabular-nums">{best}</b></span></div>
      </section>
    </div>
  );
}
