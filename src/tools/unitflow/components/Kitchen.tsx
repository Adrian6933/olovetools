import React, { useState } from 'react';
import type { ToolProps } from '../../../sites/props';
import { NumberInput, Select } from '../../../components/ui';
import { FOODS, OVEN, SPOONS, grams, type Food, type Spoon } from '../lib/kitchen';

const FRACTIONS: Array<[string, number]> = [['1', 1], ['¾', 0.75], ['⅔', 2 / 3], ['½', 0.5], ['⅓', 1 / 3], ['¼', 0.25]];
export function Kitchen({ lang, t }: ToolProps) {
  const [food, setFood] = useState<Food>('flour'), [n, setN] = useState(2), [spoon, setSpoon] = useState<Spoon>('cup'), num = (v: number, d = v < 10 ? 1 : 0) => v.toLocaleString(lang, { maximumFractionDigits: d }), g = grams(food, SPOONS[spoon] * n), foods = (Object.keys(FOODS) as Food[]).map(value => ({ value, label: t[`food_${value}`] as string })).sort((a, b) => a.label.localeCompare(b.label, lang)), big = '[&_select]:min-h-13 [&_select]:text-lg';
  return (
    <div className="space-y-5">
      <section className="rounded-[2rem] bg-ui-surface shadow-ui-card p-6 sm:p-9 text-center"><div className="flex flex-wrap justify-center items-center gap-3"><NumberInput label={t.howMany} value={n} onChange={setN} min={0} max={1000} step={0.5} className="w-24 h-13 text-lg" /><Select label={t.measure} value={spoon} onChange={setSpoon} options={(Object.keys(SPOONS) as Spoon[]).map(value => ({ value, label: t[`spoon_${value}`] }))} className={big} /><Select label={t.ingredient} value={food} onChange={setFood} options={foods} className={big} /></div><p className="mt-7 text-[clamp(3.4rem,12vw,6.5rem)] leading-none font-semibold tracking-[-0.045em] tabular-nums" role="status">{num(g)} <span className="text-[0.4em] tracking-normal font-medium text-ui-muted">g</span></p><p className="mt-3 text-ui-muted">{num(g / 28.3495, 1)} oz, {num(SPOONS[spoon] * n)} ml</p></section>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
        <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-6"><h2 className="font-semibold">{t[`food_${food}`]}</h2><p className="text-[13px] text-ui-muted mb-3">{t.levelled}</p><dl>{[...FRACTIONS.map(([k, f]) => [`${k} ${t.spoon_cup}`, SPOONS.cup * f] as const), [`1 ${t.spoon_tbsp}`, SPOONS.tbsp] as const, [`1 ${t.spoon_tsp}`, SPOONS.tsp] as const].map(([k, ml]) => <div key={k} className="flex justify-between gap-4 py-2.5 border-t border-ui-border"><dt className="text-ui-muted">{k}</dt><dd className="font-medium tabular-nums">{num(grams(food, ml))} g</dd></div>)}</dl></section>
        <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-6"><h2 className="font-semibold">{t.oven}</h2><p className="text-[13px] text-ui-muted mb-3">{t.ovenHint}</p><div className="overflow-x-auto"><table className="w-full text-[15px] tabular-nums"><thead><tr className="text-ui-muted text-[13px]">{[t.normalOven, t.fanOven, '°F', t.gas].map(h => <th key={h} className="font-normal text-start pb-2 pe-3">{h}</th>)}</tr></thead><tbody>{OVEN.map(r => <tr key={r[0]} className="border-t border-ui-border"><td className="py-2.5 pe-3 font-medium">{r[0]} °C</td><td className="pe-3">{r[1]} °C</td><td className="pe-3 font-medium">{r[2]} °F</td><td>{r[3]}</td></tr>)}</tbody></table></div></section>
      </div>
    </div>
  );
}
