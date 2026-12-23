import React, { useMemo, useState } from 'react';
import { CopyButton, Row, Switch } from '../../../components/ui';
import { compare } from '../lib/people';
import { ListBox } from './ListBox';
import type { Shared } from '../ListMixer';

export function CompareLists({ lang, t, list, setList }: Shared) {
  const [other, setOther] = useState(''), [strict, setStrict] = useState(false), r = useMemo(() => compare(list, other, strict), [list, other, strict]), ready = !!list.trim() && !!other.trim();
  const column = (title: string, items: string[]) => <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5"><div className="flex items-start justify-between gap-2"><div><p className="text-4xl font-semibold tracking-[-0.035em] tabular-nums">{items.length.toLocaleString(lang)}</p><h2 className="text-ui-muted">{title}</h2></div>{items.length > 0 && <CopyButton size="icon-sm" variant="ghost" text={items.join('\n')} />}</div><ul className="mt-3 max-h-80 overflow-auto">{items.slice(0, 1000).map((x, i) => <li key={i} className="py-1.5 border-t border-ui-border break-words">{x}</li>)}</ul></section>;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5"><ListBox rows={9} value={list} onChange={setList} label={t.first} hint={t.listHint} count="" ui={t.ui} /><ListBox rows={9} value={other} onChange={setOther} label={t.second} hint={t.secondHint} count="" ui={t.ui} /></div>
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card overflow-hidden"><Row label={t.strict} hint={t.strictHint}><Switch label={t.strict} checked={strict} onChange={setStrict} /></Row></section>
      {ready && <div className="grid grid-cols-1 md:grid-cols-3 gap-5" role="status">{column(t.onlyFirst, r.onlyA)}{column(t.inBoth, r.both)}{column(t.onlySecond, r.onlyB)}</div>}
    </div>
  );
}
