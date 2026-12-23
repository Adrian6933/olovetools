import React, { useEffect, useMemo, useState } from 'react';
import { Eye, Shuffle } from 'lucide-react';
import { Button, CopyButton, NumberInput, Segmented } from '../../../components/ui';
import { entries, gifts, teams } from '../lib/people';
import { ListBox } from './ListBox';
import type { Shared } from '../ListMixer';

export function Teams({ t, list, setList }: Shared) {
  const [kind, setKind] = useState<'count' | 'size' | 'gift'>('count'), [n, setN] = useState(2), [round, setRound] = useState(0), [groups, setGroups] = useState<string[][]>([]), [pairs, setPairs] = useState<Array<[string, string]>>([]), [seen, setSeen] = useState(''), [titles, setTitles] = useState<Record<number, string>>({}), names = useMemo(() => [...new Set(entries(list).map(e => e.name))], [list]), key = names.join('\n');
  useEffect(() => { setSeen(''); setGroups(kind === 'gift' || names.length < 2 ? [] : teams(names, kind === 'count' ? n : Math.ceil(names.length / Math.max(1, n)))); setPairs(kind === 'gift' && names.length > 2 ? gifts(names) : []); }, [key, kind, n, round]);
  const title = (i: number) => titles[i] ?? t.team.replace('{n}', String(i + 1)), text = groups.map((g, i) => `${title(i)}\n${g.map(x => `- ${x}`).join('\n')}`).join('\n\n');
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[21rem_minmax(0,1fr)] gap-5 items-start">
      <div className="space-y-4"><ListBox rows={11} value={list} onChange={setList} label={t.whoIsIn} hint={t.namesHint} count={names.length ? String(names.length) : ''} ui={t.ui} /></div>
      <div className="space-y-5"><div className="flex flex-wrap items-center gap-3"><Segmented label={t.splitBy} value={kind} onChange={v => { setKind(v); if (v !== 'gift') setN(v === 'count' ? 2 : 3); }} options={[{ value: 'count', label: t.byCount }, { value: 'size', label: t.bySize }, { value: 'gift', label: t.gift }]} />{kind !== 'gift' && <NumberInput label={kind === 'count' ? t.byCount : t.bySize} value={n} onChange={setN} min={kind === 'count' ? 2 : 1} max={100} className="w-20" />}<span className="flex gap-2 sm:ms-auto"><Button variant="primary" disabled={names.length < 2} icon={<Shuffle />} onClick={() => setRound(round + 1)}>{t.again}</Button>{groups.length > 0 && <CopyButton variant="secondary" text={text} label={t.ui.copy} />}</span></div>
        {kind !== 'gift' && (groups.length ? <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">{groups.map((g, i) => <section key={i} className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5"><input value={title(i)} onChange={e => setTitles({ ...titles, [i]: e.target.value })} aria-label={t.teamName} className="ui-focus w-full bg-transparent font-semibold text-xl text-acc-text rounded -mx-1 px-1" /><ul className="mt-2">{g.map((x, k) => <li key={k} className="py-2 border-t border-ui-border first:border-0 break-words">{x}</li>)}</ul></section>)}</div> : <p className="rounded-ui-xl bg-ui-surface shadow-ui-card p-10 text-center text-ui-muted">{t.teamsEmpty}</p>)}
        {kind === 'gift' && (pairs.length ? <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5 sm:p-7"><p className="text-ui-muted mb-4">{t.giftHint}</p><ul>{pairs.map(([a, b]) => <li key={a} className="flex items-center gap-3 min-h-14 border-t border-ui-border first:border-0"><b className="font-medium min-w-0 break-words">{a}</b><span className="ms-auto text-end">{seen === a ? <button type="button" onClick={() => setSeen('')} className="ui-focus rounded-ui-sm bg-acc text-acc-ink px-4 py-2 font-medium cursor-pointer">{t.givesTo.replace('{x}', b)}</button> : <Button variant="secondary" size="sm" icon={<Eye />} onClick={() => setSeen(a)}>{t.show}</Button>}</span></li>)}</ul></section> : <p className="rounded-ui-xl bg-ui-surface shadow-ui-card p-10 text-center text-ui-muted">{t.giftEmpty}</p>)}
      </div>
    </div>
  );
}
