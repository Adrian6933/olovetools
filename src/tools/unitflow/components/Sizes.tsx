import React, { useState } from 'react';
import type { ToolProps } from '../../../sites/props';
import { Chip, Select, cx } from '../../../components/ui';
import { CHARTS, type Chart, type ChartId } from '../lib/sizes';

export function Sizes({ lang, t }: ToolProps) {
  const [id, setId] = useState<ChartId>('womenShoes'), [sys, setSys] = useState(0), [row, setRow] = useState(5), c: Chart = CHARTS[id], r = c.rows[row] ?? c.rows[0], s = sys < c.systems.length ? sys : 0, show = (v: string) => (/^[\d.]+$/.test(v) ? Number(v).toLocaleString(lang) : v), label = (x: string) => (x === 'cm' ? t[`cm_${id}`] ?? 'cm' : x === 'mm' ? t.cm_rings : x);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-center gap-2" role="group" aria-label={t.what}>{(Object.keys(CHARTS) as ChartId[]).map(k => <Chip key={k} active={k === id} onClick={() => { setId(k); setRow(CHARTS[k].start); setSys(0); }}>{t[`size_${k}`]}</Chip>)}</div>
      <section className="rounded-[2rem] bg-ui-surface shadow-ui-card p-6 sm:p-9"><div className="flex flex-wrap items-center justify-center gap-3 text-[17px]"><span>{t.mySize}</span><Select label={t.country} value={String(s)} onChange={v => setSys(Number(v))} options={c.systems.map((x, i) => ({ value: String(i), label: label(x) }))} className="[&_select]:min-h-11" /><Select label={t.mySize} value={String(row)} onChange={v => setRow(Number(v))} options={c.rows.map((x, i) => ({ value: String(i), label: show(x[s]) }))} className="[&_select]:min-h-11" /></div>
        <dl className="mt-8 flex flex-wrap justify-center gap-x-10 gap-y-6 text-center" role="status">{c.systems.map((x, i) => i !== s && <div key={x}><dd className="text-[clamp(2.2rem,7vw,3.8rem)] leading-none font-semibold tracking-[-0.04em] tabular-nums">{show(r[i])}</dd><dt className="mt-2 text-ui-muted">{label(x)}</dt></div>)}</dl></section>
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-3 sm:p-5 overflow-x-auto"><table className="w-full text-[15px] tabular-nums text-center"><thead><tr className="text-[13px] text-ui-muted">{c.systems.map(x => <th key={x} className="font-normal px-3 pb-2.5 whitespace-nowrap">{label(x)}</th>)}</tr></thead><tbody>{c.rows.map((x, i) => <tr key={i} onClick={() => setRow(i)} className={cx('cursor-pointer border-t border-ui-border transition-colors', i === row ? 'bg-acc/22 text-acc-text font-semibold' : 'hover:bg-ui-fill')}>{x.map((v, j) => <td key={j} className="px-3 py-2.5">{show(v)}</td>)}</tr>)}</tbody></table></section>
      <p className="text-[15px] text-ui-muted text-center">{t.sizeNote}</p>
    </div>
  );
}
