import React, { useEffect, useRef, useState } from 'react';
import { Check, Clock } from 'lucide-react';
import { Row, Segmented, Switch, TextInput, cx, toast } from '../../../components/ui';
import { compareResolvers, resolverById, resolversAgree } from '../lib/doh';
import { unquote } from '../lib/providers';
import type { RecordType, ResolverView } from '../types';
import type { View } from '../WhoisBolt';

const TYPES: RecordType[] = ['A', 'AAAA', 'CNAME', 'MX', 'NS', 'TXT'];
/** Has the change arrived everywhere? */
export function Spread({ t, host, round }: View) {
  const [type, setType] = useState<RecordType>('A'), [want, setWant] = useState(''), [views, setViews] = useState<ResolverView[] | null>(null), [watch, setWatch] = useState(false), [tick, setTick] = useState(0), done = useRef(false), wanted = want.trim().toLowerCase().replace(/\.$/, '');
  useEffect(() => { setViews(null); done.current = false; }, [host, type, round]);
  useEffect(() => { const stop = new AbortController(); void compareResolvers(host, type, stop.signal).then(v => { if (!stop.signal.aborted) setViews(v); }); return () => stop.abort(); }, [host, type, round, tick]);
  const has = (v: ResolverView) => !wanted || v.values.some(x => unquote(x).toLowerCase().replace(/\.$/, '').includes(wanted)), reached = views?.filter(v => v.status !== 'error') ?? [], ready = !!views && reached.length > 0 && (wanted ? reached.every(has) : resolversAgree(views));
  useEffect(() => { if (!watch || (ready && wanted)) return; const id = window.setInterval(() => setTick(x => x + 1), 30_000); return () => clearInterval(id); }, [watch, ready, wanted]);
  useEffect(() => { if (ready && wanted && watch && !done.current) { done.current = true; toast(t.arrived); } }, [ready, wanted, watch]);
  return (
    <div className="space-y-5">
      <Segmented fill label={t.recordKind} value={type} onChange={setType} options={TYPES.map(value => ({ value, label: value }))} />
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-6 sm:p-8">
        <h2 role="status" className="text-[clamp(1.5rem,4vw,2.25rem)] leading-tight font-semibold tracking-[-0.03em]">{!views ? t.ui.working : !reached.length ? t.noNetwork : ready ? (wanted ? t.arrived : t.agree) : t.waiting}</h2>
        <ul className="mt-5">{(views ?? []).map(v => <li key={v.resolverId} className="flex gap-4 py-4 border-t border-ui-border"><span className={cx('w-9 h-9 shrink-0 rounded-full grid place-items-center', v.status === 'error' ? 'bg-ui-fill text-ui-muted' : has(v) && (wanted || ready) ? 'bg-ui-success/15 text-ui-success' : 'bg-ui-warning/15 text-ui-warning')}>{v.status !== 'error' && has(v) && (wanted || ready) ? <Check className="w-5 h-5" aria-hidden="true" /> : <Clock className="w-5 h-5" aria-hidden="true" />}</span><div className="min-w-0"><h3 className="font-semibold">{resolverById(v.resolverId).label}</h3>{v.values.length ? v.values.map((x, i) => <p key={i} className="[overflow-wrap:anywhere]">{unquote(x)}</p>) : <p className="text-ui-muted">{v.status === 'error' ? t.noAnswer : v.status === 'nxdomain' ? t.notThere : t.noneOfKind}</p>}</div></li>)}</ul>
      </section>
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card overflow-hidden"><Row label={t.want} hint={t.wantHint}><TextInput value={want} onChange={e => { setWant(e.target.value); done.current = false; }} aria-label={t.want} placeholder={type === 'A' ? '192.0.2.10' : ''} className="w-40 sm:w-64" /></Row><Row label={t.watch}><Switch label={t.watch} checked={watch} onChange={setWatch} /></Row></section>
    </div>
  );
}
