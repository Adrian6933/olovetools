import React, { useCallback, useState } from 'react';
import type { ToolProps } from '../../sites/props';
import { Segmented, useHashMode } from '../../components/ui';
import { Calculator, DEFAULT_CALC, type CalcState } from './components/Calculator';
import { Framer } from './components/Framer';
import { PLATFORMS } from './lib/platforms';
import { simplifyRatio } from './lib/ratio';

export default function AspectRatio({ lang, t }: ToolProps) {
  const [view, setView] = useHashMode(['calc', 'image', 'sizes'] as const, 'calc');
  const [calc, setCalc] = useState<CalcState>(DEFAULT_CALC);
  const toImage = useCallback(() => setView('image'), [setView]);

  return (
    <div className="space-y-8">
      <Segmented role="tabs" idBase="ar" label={t.title} value={view} onChange={setView} options={[{ value: 'calc', label: t.tabCalc }, { value: 'image', label: t.tabImage }, { value: 'sizes', label: t.tabSizes }]} />

      <div role="tabpanel" id="ar-panel-calc" aria-labelledby="ar-tab-calc" hidden={view !== 'calc'}><Calculator t={t} state={calc} onChange={setCalc} /></div>
      <div role="tabpanel" id="ar-panel-image" aria-labelledby="ar-tab-image" hidden={view !== 'image'}><Framer t={t} lang={lang} onLoad={toImage} /></div>
      <div role="tabpanel" id="ar-panel-sizes" aria-labelledby="ar-tab-sizes" hidden={view !== 'sizes'}>
        <ul className="divide-y divide-ui-border border-y border-ui-border">
          {PLATFORMS.map(p => (
            <li key={p.brand} className="grid sm:grid-cols-[140px_minmax(0,1fr)] gap-3 py-5">
              <h2 className="text-[17px] font-semibold">{p.brand}</h2>
              <div className="flex flex-wrap items-end gap-x-6 gap-y-5">
                {p.items.map(i => {
                  const r = simplifyRatio(i.w, i.h, 40);
                  return (
                    <button key={i.key} type="button" title={t.useInCalc} onClick={() => { setCalc(c => ({ ...c, w: String(i.w), h: String(i.h) })); setView('calc'); }} className="ui-focus group text-start space-y-2 cursor-pointer rounded-ui-sm">
                      <span className="grid place-items-center rounded-md bg-ui-fill group-hover:bg-acc group-hover:text-acc-ink text-xs text-ui-muted tabular-nums transition-colors" style={{ aspectRatio: `${i.w} / ${i.h}`, height: Math.min(96, (170 * i.h) / i.w) }}>{r.exact ? `${r.w}:${r.h}` : r.decimal.toFixed(2)}</span>
                      <span className="block text-[13px] leading-snug"><span className="block font-medium">{t[i.key]}</span><span className="text-ui-subtle tabular-nums">{i.w} × {i.h}</span></span>
                    </button>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
