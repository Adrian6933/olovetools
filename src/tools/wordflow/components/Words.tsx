import React, { useState } from 'react';
import { CopyButton, Segmented, cx } from '../../../components/ui';
import type { PanelProps } from '../WordFlow';

export function Words({ lang, t, a, find, setFind }: PanelProps) {
  const [n, setN] = useState<'one' | 'two' | 'three'>('one'), rows = a.keywords[n].slice(0, 30), top = rows[0]?.count ?? 1, c = a.counts;
  return (
    <div className="space-y-4">
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5"><Segmented fill label={t.navWords} value={n} onChange={setN} options={[{ value: 'one', label: t.one }, { value: 'two', label: t.two }, { value: 'three', label: t.three }]} />
        {rows.length ? <ul className="mt-3">{rows.map(r => { const on = find.q === r.phrase; return <li key={r.phrase}><button type="button" aria-pressed={on} onClick={() => setFind({ q: on ? '' : r.phrase, strict: false, whole: true })} className={cx('ui-focus relative w-full flex items-center gap-3 min-h-10 px-3 rounded-ui text-start cursor-pointer overflow-hidden', on ? 'bg-acc text-acc-ink' : 'hover:bg-ui-fill')}>{!on && <i aria-hidden="true" className="absolute inset-y-1 start-0 rounded-ui-sm bg-acc/15" style={{ width: `${(r.count / top) * 100}%` }} />}<span className="relative flex-1 min-w-0 truncate">{r.phrase}</span><span className={cx('relative text-[13px] tabular-nums', !on && 'text-ui-muted')}>{r.density.toLocaleString(lang, { maximumFractionDigits: 1 })} %</span><span className="relative tabular-nums w-7 text-end">{r.count}</span></button></li>; })}</ul> : <p className="mt-4 text-ui-muted">{t.noWords}</p>}
        {rows.length > 0 && <CopyButton size="sm" variant="ghost" className="mt-2 -ms-2" text={a.keywords[n].map(r => `${r.phrase}\t${r.count}\t${r.density}`).join('\n')} label={t.ui.copy} />}</section>
      {c.words > 0 && <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5"><dl>{[[t.different, c.uniqueWords.toLocaleString(lang)], [t.onceOnly, c.hapax.toLocaleString(lang)], [t.longest, c.longestWord]].map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5 border-t border-ui-border first:border-0"><dt className="text-ui-muted">{k}</dt><dd className="font-medium break-all text-end">{v}</dd></div>)}</dl></section>}
    </div>
  );
}
