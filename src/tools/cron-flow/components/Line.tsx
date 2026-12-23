import React, { useRef, useState } from 'react';
import type { ToolProps } from '../../../sites/props';
import { cx } from '../../../components/ui';
import type { Cron, CronError, FieldKind } from '../lib/cron';

const KINDS: Record<number, FieldKind[]> = { 5: ['minute', 'hour', 'day', 'month', 'weekday'], 6: ['second', 'minute', 'hour', 'day', 'month', 'weekday'], 7: ['second', 'minute', 'hour', 'day', 'month', 'weekday', 'year'] }, RANGE: Record<FieldKind, string> = { second: '0-59', minute: '0-59', hour: '0-23', day: '1-31', month: '1-12, JAN-DEC', weekday: '0-7, SUN-SAT', year: '1970-2199' };
/** The expression itself. Moving the cursor shows what the part under it means and what it accepts. */
export function Line({ value, cron, error, message, t, onChange }: { value: string; cron: Cron | null; error: CronError | null; message: string; t: ToolProps['t']; onChange: (s: string) => void }) {
  const [at, setAt] = useState(-1), input = useRef<HTMLInputElement>(null), parts = [...value.matchAll(/\S+/g)], kinds = value.trim().startsWith('@') ? null : KINDS[parts.length] ?? KINDS[5], look = () => { const p = input.current?.selectionStart ?? 0; setAt(parts.findIndex(m => p >= m.index && p <= m.index + m[0].length)); }, on = kinds?.[at];
  const choose = (i: number) => { const m = parts[i], el = input.current; if (!el) return; el.focus(); if (m) el.setSelectionRange(m.index, m.index + m[0].length); else el.setSelectionRange(value.length, value.length); setAt(i); };
  return (
    <div>
      <input ref={input} value={value} onChange={e => { onChange(e.target.value); requestAnimationFrame(look); }} onSelect={look} onBlur={() => setAt(-1)} aria-label={t.expression} aria-invalid={!!error || undefined} aria-describedby="cron-say" spellCheck={false} autoCapitalize="off" autoComplete="off" className={cx('ui-focus w-full h-24 rounded-ui-xl bg-ui-surface shadow-ui-card text-center font-mono font-medium text-[clamp(1.7rem,7vw,3.4rem)] tracking-tight px-4', error && 'text-ui-danger')} />
      {kinds && <div className="mt-3 flex flex-wrap justify-center gap-1">{kinds.map((k, i) => <button key={k} type="button" onMouseDown={e => e.preventDefault()} onClick={() => choose(i)} className={cx('ui-focus px-3 min-h-9 rounded-full text-[14px] cursor-pointer transition-colors', i === at ? 'bg-acc text-acc-ink' : 'text-ui-muted hover:text-ui-text hover:bg-ui-fill')}>{t[`field_${k}`]}</button>)}</div>}
      <div className="min-h-12 mt-2 text-center text-[15px]">{error ? <p role="alert" className="text-ui-danger">{message}</p> : on ? <p className="text-ui-muted"><code className="font-mono text-ui-text">{RANGE[on]}</code><span className="mx-3"><code className="font-mono text-ui-text">*</code> {t.sym_all}</span><span className="me-3"><code className="font-mono text-ui-text">,</code> {t.sym_list}</span><span className="me-3"><code className="font-mono text-ui-text">-</code> {t.sym_range}</span><span><code className="font-mono text-ui-text">/</code> {t.sym_step}</span></p> : <p className="text-ui-subtle">{t.tapPart}</p>}</div>
    </div>
  );
}
