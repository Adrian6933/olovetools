import React, { useMemo, useState } from 'react';
import { CopyButton, Segmented, TextInput } from '../../../components/ui';
import type { ToolProps } from '../../../sites/props';
import { bitsToFloat, decompose, exactDecimal, fieldOfBit, floatToBits, type Precision } from '../lib/floats';
import { fraction } from '../lib/learn';
import { Switches } from './Switches';

const TONE = { sign: '#e5484d', exponent: '#2f7bf6', mantissa: '#2a9d5c' };
export function Decimals({ t }: ToolProps) {
  const [text, setText] = useState('0.1'), [bits, setBits] = useState<'32' | '64'>('32'), p = +bits as Precision, clean = text.trim().replace(',', '.'), n = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(clean) ? Number(clean) : NaN, bad = Number.isNaN(n) && !/^(nan|[+-]?infinity)$/i.test(clean), raw = useMemo(() => floatToBits(bad ? 0 : Number(clean), p), [clean, p, bad]), parts = decompose(raw, p), stored = exactDecimal(parts.value), base2 = fraction(clean, 2);
  const flip = (i: number) => { const v = bitsToFloat(raw ^ (1n << BigInt(p - 1 - i)), p); setText(Number.isNaN(v) ? 'NaN' : p === 32 ? String(Number(v.toPrecision(9))) : String(v)); }, exact = !bad && Number.isFinite(n) && stored.replace(/^-/, '') === clean.replace(/^[+-]/, '').replace(/^0+(?=\d)/, '').replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '').replace(/^\./, '0.');
  return (
    <div className="space-y-5">
      <TextInput value={text} onChange={e => setText(e.target.value)} aria-label={t.b_dec} aria-invalid={bad} inputMode="decimal" spellCheck={false} className="h-20 text-4xl! font-semibold tabular-nums w-full" />{bad ? <p role="alert" className="text-ui-danger">{t.badDecimal}</p> : <>
      {base2 && <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5 sm:p-7"><div className="flex justify-between gap-3"><h2 className="text-ui-muted">{t.b_bin}</h2><CopyButton size="icon-sm" variant="ghost" text={base2} /></div><p className="text-2xl font-medium tabular-nums [overflow-wrap:anywhere]">{base2}</p>{base2.includes('(') && <p className="mt-2 text-ui-muted">{t.repeats}</p>}</section>}
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5 sm:p-7"><div className="flex flex-wrap items-center justify-between gap-3 mb-5"><h2 className="text-lg font-semibold">{t.inside}</h2><Segmented label={t.inside} value={bits} onChange={setBits} options={[{ value: '32', label: '32 bits' }, { value: '64', label: '64 bits' }]} /></div>
        <Switches bits={raw.toString(2).padStart(p, '0')} label={t.inside} worth={false} tone={i => TONE[fieldOfBit(i, p)]} onFlip={flip} />
        <ul className="mt-5 flex flex-wrap gap-x-7 gap-y-2">{([['sign', parts.sign ? '−' : '+'], ['exponent', parts.kind === 'normal' || parts.kind === 'subnormal' ? `2^${parts.exponent}` : String(parts.rawExponent)], ['mantissa', parts.kind === 'normal' ? (1 + Number(parts.rawMantissa) / 2 ** parts.mantissaBits).toPrecision(8).replace(/0+$/, '').replace(/\.$/, '') : parts.rawMantissa.toString()]] as const).map(([k, v]) => <li key={k} className="flex items-center gap-2"><i aria-hidden="true" className="w-3 h-3 rounded-full" style={{ background: TONE[k] }} /><span className="text-ui-muted">{t[`f_${k}`]}</span><b className="font-medium tabular-nums">{v}</b></li>)}</ul>
        <div className="mt-5 pt-5 border-t border-ui-border"><div className="flex justify-between gap-3"><h3 className="text-ui-muted">{t.reallyIs}</h3><CopyButton size="icon-sm" variant="ghost" text={stored} /></div><p className="text-lg font-medium tabular-nums [overflow-wrap:anywhere]">{stored}</p>{Number.isFinite(n) && <p className="mt-1 text-ui-muted">{exact ? t.isExact : t.isNear}</p>}<p className="mt-4 text-ui-muted">{t.b_hex} <span className="text-ui-text font-medium ms-2">{raw.toString(16).toUpperCase().padStart(p / 4, '0')}</span></p></div></section></>}
    </div>
  );
}
