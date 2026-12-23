import React, { useState } from 'react';
import { CopyButton, Disclosure, NumberInput, Segmented, cx } from '../../../components/ui';
import { clampBase, fit, group, groupSizeFor, parseInBase, toBaseString, toBits, toggleBit } from '../lib/convert';
import { divisions } from '../lib/learn';
import type { ToolProps } from '../../../sites/props';
import type { Width } from '../types';
import { Switches } from './Switches';

type Size = 'auto' | '8' | '16' | '32' | '64';
/** One number, every way of writing it. Type in any row and the others follow. */
export function Numbers({ lang, t }: ToolProps) {
  const [value, setValue] = useState(42n), [draft, setDraft] = useState<{ base: number; text: string } | null>(null), [size, setSize] = useState<Size>('auto'), [other, setOther] = useState(36);
  const need: Width = value < 0n ? (value >= -128n ? 8 : value >= -32768n ? 16 : value >= -2147483648n ? 32 : value >= -(1n << 63n) ? 64 : 0) : value < 256n ? 8 : value < 65536n ? 16 : value < 1n << 32n ? 32 : value < 1n << 64n ? 64 : 0, width: Width = size === 'auto' ? need : (+size as Width), f = fit(value, width), bits = width ? toBits(f.raw, width) : '', bad = draft ? parseInBase(draft.text, draft.base).error : '';
  const show = (base: number) => (base === 10 ? group(value.toString(), 3, '\u2009') : group(toBaseString(width ? f.raw : value, base).toUpperCase(), groupSizeFor(base) === 8 ? 4 : groupSizeFor(base)));
  const type = (base: number, text: string) => { setDraft({ base, text }); const p = parseInBase(text, base); if (!p.error) setValue(p.value); else if (p.error === 'empty') setValue(0n); };
  const row = (base: number, name: React.ReactNode, key: string) => { const mine = draft?.base === base, wrong = mine && bad && bad !== 'empty'; return (
    <div key={key} className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[9rem_minmax(0,1fr)_auto] items-center gap-x-4 px-5 sm:px-7 py-3 border-t border-ui-border first:border-0 focus-within:bg-ui-fill/50"><span className="text-ui-muted max-sm:col-span-2 text-[15px] flex items-center gap-2">{name}</span><input value={mine ? draft.text : show(base)} onFocus={() => setDraft({ base, text: show(base) })} onBlur={() => setDraft(null)} onChange={e => type(base, e.target.value)} aria-label={t[`b_${key}`]} aria-invalid={!!wrong} inputMode={base <= 10 ? 'numeric' : 'text'} autoCapitalize="none" autoComplete="off" spellCheck={false} className={cx('w-full min-w-0 bg-transparent outline-none text-xl sm:text-2xl font-medium tabular-nums', wrong && 'text-ui-danger')} /><CopyButton size="icon-sm" variant="ghost" text={toBaseString(base === 10 || !width ? value : f.raw, base)} /></div>); };
  const steps = value > 0n ? divisions(value, 2) : [], on = value > 0n && value < 1n << 16n ? [...value.toString(2)].map((b, i, all) => (b === '1' ? 1 << (all.length - 1 - i) : 0)).filter(Boolean) : [];
  return (
    <div className="space-y-5">
      {bits ? <Switches bits={bits} label={t.b_bin} onFlip={i => { setDraft(null); const raw = toggleBit(f.raw, width, i, width); setValue(value < 0n ? fit(raw, width).signed : raw); }} /> : <p className="rounded-ui-xl bg-ui-surface shadow-ui-card p-6 text-ui-muted">{t.tooBig}</p>}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2"><Segmented label={t.size} value={size} onChange={setSize} options={[{ value: 'auto', label: t.ui.auto }, ...(['8', '16', '32', '64'] as const).map(v => ({ value: v, label: v }))]} /><p className="text-ui-muted" role="status">{f.overflow ? <span className="text-ui-danger">{t.noFit.replace('{n}', String(width))}</span> : bits[0] === '1' && width && value >= 0n ? t.asSigned.replace('{x}', f.signed.toLocaleString(lang)) : value < 0n ? t.complement : ''}</p></div>
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card overflow-hidden">{row(10, t.b_dec, 'dec')}{row(2, t.b_bin, 'bin')}{row(16, t.b_hex, 'hex')}{row(8, t.b_oct, 'oct')}{row(other, <>{t.b_other}<NumberInput label={t.b_other} value={other} onChange={n => { setDraft(null); setOther(clampBase(n)); }} min={2} max={36} className="w-16" /></>, 'other')}</section>
      {bad === 'fraction' && <p role="alert" className="text-ui-muted px-2">{t.hasFraction} <a href="#decimals" className="text-acc-text underline underline-offset-4">{t.navDecimals}</a></p>}{(bad === 'digit' || bad === 'range') && <p role="alert" className="text-ui-danger px-2">{t.badDigit}</p>}
      {steps.length > 0 && <Disclosure pad title={t.workings}><div className="grid grid-cols-1 md:grid-cols-2 gap-8"><div><p className="text-ui-muted mb-2">{t.divide}</p><table className="tabular-nums"><tbody>{steps.map((s, i) => <tr key={i}><td className="text-end pe-2 py-0.5">{s.from.toLocaleString(lang)}</td><td className="text-ui-muted pe-2">÷ 2 =</td><td className="text-end pe-4">{s.to.toLocaleString(lang)}</td><td><b className="inline-grid place-items-center w-7 h-7 rounded-ui-sm bg-acc/20 text-acc-text">{s.rest.toString()}</b></td></tr>)}</tbody></table></div>{on.length > 0 && <div><p className="text-ui-muted mb-2">{t.addUp}</p><p className="text-lg leading-relaxed tabular-nums">{on.map(n => n.toLocaleString(lang)).join(' + ')} = <b>{value.toLocaleString(lang)}</b></p></div>}</div></Disclosure>}
    </div>
  );
}
