import React, { useEffect, useMemo, useState } from 'react';
import { Download, ExternalLink, ShieldCheck } from 'lucide-react';
import { Button, CopyButton, cx, downloadBlob } from '../../../components/ui';
import { toUnicodeHost } from '../../url-bolt/lib/punycode';
import { lookup, resolverById } from '../lib/doh';
import { providers, service, unquote } from '../lib/providers';
import { register, registrable, type RegistryAnswer } from '../lib/registry';
import { TYPE_ORDER, type LookupResults, type RecordType } from '../types';
import type { View } from '../WhoisBolt';

const DAY = 864e5, RECORDS: RecordType[] = ['PTR', 'A', 'AAAA', 'CNAME', 'MX', 'NS', 'TXT', 'CAA', 'SRV', 'HTTPS', 'SOA'];
const span = (days: number, lang: string): string => { const n = Math.abs(days), [v, unit] = n >= 730 ? [Math.floor(n / 365.25), 'year'] : n >= 60 ? [Math.floor(n / 30.44), 'month'] : [Math.round(n), 'day']; return new Intl.NumberFormat(lang, { style: 'unit', unit, unitDisplay: 'long' }).format(v as number); };
/** Created, today and expiry on one line, at their real distances. */
function Life({ created, expires, lang, t }: { created: string | null; expires: string | null; lang: string; t: Record<string, string> }) {
  const [now, setNow] = useState(0), a = created ? Date.parse(created) : NaN, b = expires ? Date.parse(expires) : NaN, date = (x: number) => new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeZone: 'UTC' }).format(x); useEffect(() => setNow(Date.now()), []);
  if (!now || (Number.isNaN(a) && Number.isNaN(b))) return null; const left = Math.round((b - now) / DAY), soon = left < 45, at = Number.isNaN(a) || Number.isNaN(b) ? 50 : Math.min(97, Math.max(3, ((now - a) / (b - a)) * 100));
  return (
    <div className="mt-6">
      <div className="relative h-2 rounded-full bg-ui-fill" aria-hidden="true"><i className={cx('absolute inset-y-0 start-0 rounded-full', soon ? 'bg-ui-danger' : 'bg-acc')} style={{ width: `${at}%` }} /><i className={cx('absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-5 rounded-full border-4 border-ui-surface', soon ? 'bg-ui-danger' : 'bg-acc')} style={{ insetInlineStart: `${at}%` }} /></div>
      <div className="mt-3 flex justify-between gap-6">{!Number.isNaN(a) && <p><span className="block text-ui-muted text-[13px]">{t.born}</span><b className="font-medium">{date(a)}</b><span className="block text-[13px] text-ui-muted">{t.ago.replace('{x}', span((now - a) / DAY, lang))}</span></p>}{!Number.isNaN(b) && <p className="text-end ms-auto"><span className="block text-ui-muted text-[13px]">{t.ends}</span><b className="font-medium">{date(b)}</b><span className={cx('block text-[13px]', soon ? 'text-ui-danger' : 'text-ui-muted')}>{(left < 0 ? t.ago : t.left).replace('{x}', span(left, lang))}</span></p>}</div>
    </div>
  );
}
const STATUS: Array<[RegExp, string]> = [[/transferprohibited/, 'st_locked'], [/(client|server)hold/, 'st_hold'], [/pendingdelete|redemption/, 'st_leaving'], [/pendingtransfer/, 'st_moving']];
export function Look({ lang, t, host, ip, round, goFree }: View) {
  const [found, setFound] = useState<LookupResults | null>(null), [reg, setReg] = useState<RegistryAnswer | null>(null), [failed, setFailed] = useState(false), base = ip ? '' : registrable(host);
  useEffect(() => {
    const stop = new AbortController(); setFound(null); setReg(null); setFailed(false); if (!host) return;
    void (async () => { const types: RecordType[] = ip ? ['PTR'] : TYPE_ORDER; let r = await lookup(host, types, resolverById('google'), stop.signal); if (Object.values(r).every(x => x.status === 'error')) r = await lookup(host, types, resolverById('cloudflare'), stop.signal); if (stop.signal.aborted) return; setFound(r); setFailed(Object.values(r).every(x => x.status === 'error')); })();
    if (base) void register(base, stop.signal).then(r => { if (!stop.signal.aborted) setReg(r); }); return () => stop.abort();
  }, [host, round]);
  const who = useMemo(() => (found ? providers(found) : null), [found]), all = found ? RECORDS.flatMap(type => (found[type]?.answers ?? []).map(a => ({ ...a, type, data: type === 'TXT' ? unquote(a.data) : a.data }))) : [], gone = !!found && Object.values(found).some(r => r.status === 'nxdomain') && !all.length, signed = found && Object.values(found).some(r => r.authenticated && r.answers.length), data = reg?.kind === 'found' ? reg.data : null, zone = all.map(a => `${a.name}\t${a.TTL}\tIN\t${a.type}\t${a.data}`).join('\n'), states = data ? [...new Set(data.statuses.map(s => STATUS.find(([re]) => re.test(s.toLowerCase().replace(/\s/g, '')))?.[1]).filter((x): x is string => !!x))] : [];
  const life = (s: number) => { const u = s >= 86400 ? ['day', s / 86400] : s >= 3600 ? ['hour', s / 3600] : s >= 60 ? ['minute', s / 60] : ['second', s]; return new Intl.NumberFormat(lang, { style: 'unit', unit: u[0] as string, unitDisplay: 'short', maximumFractionDigits: 0 }).format(u[1] as number); };
  if (gone && (reg?.kind === 'free' || !reg || reg.kind === 'failed')) return <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-8 text-center"><h2 className="text-3xl font-semibold tracking-[-0.03em] break-words">{toUnicodeHost(host)}</h2><p className="mt-2 text-lg text-ui-muted">{ip ? t.noPtr : reg?.kind === 'free' ? t.seemsFree : t.notThere}</p>{!ip && <Button variant="primary" className="mt-5" onClick={goFree}>{t.seeEndings}</Button>}</section>;
  const fact = (label: string, value: React.ReactNode) => <div className="py-3 border-t border-ui-border first:border-0 sm:[&:nth-child(2)]:border-0"><dt className="text-[13px] text-ui-muted">{label}</dt><dd className="font-medium break-words">{value}</dd></div>;
  return (
    <div className="space-y-5">
      {!ip && <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-6 sm:p-8" aria-busy={!reg}>
        <h2 className="text-[clamp(1.75rem,5vw,2.75rem)] leading-tight font-semibold tracking-[-0.035em] break-words">{toUnicodeHost(base)}</h2>
        {!reg && <p role="status" className="mt-2 text-ui-muted animate-pulse">{t.asking}</p>}
        {data && <Life created={data.created} expires={data.expires} lang={lang} t={t} />}
        {reg?.kind === 'closed' && <p className="mt-2 text-ui-muted">{t.closed} {reg.url && <a className="text-acc-text underline underline-offset-4" href={reg.url} target="_blank" rel="noopener noreferrer">{t.askThere}<ExternalLink className="inline w-4 h-4 ms-1 -mt-0.5" aria-hidden="true" /></a>}</p>}
        {reg?.kind === 'failed' && <p className="mt-2 text-ui-muted">{t.registryFailed}</p>}
        <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-8">{data && fact(t.registrar, data.registrar ?? t.notSaid)}{who?.web && fact(t.webAt, who.web)}{who?.dns && fact(t.dnsAt, who.dns)}{who?.mail && fact(t.mailAt, who.mail)}{found && fact(t.signed, signed || data?.dnssec ? <span className="inline-flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-ui-success" aria-hidden="true" />{t.yes}</span> : t.no)}{states.length > 0 && fact(t.state, states.map(s => t[s]).join(', '))}</dl>
        {data && <div className="mt-4"><Button variant="ghost" size="sm" className="-ms-3" icon={<Download />} onClick={() => downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `${base}.json`)}>{t.saveRegistry}</Button></div>}
      </section>}
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-6 sm:p-8" aria-busy={!found}>
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold tracking-[-0.02em]">{ip ? t.nameOfIp : t.records}</h2>{all.length > 0 && <span className="flex gap-2"><CopyButton size="sm" variant="secondary" text={zone} label={t.ui.copy} /><Button size="sm" variant="secondary" icon={<Download />} onClick={() => downloadBlob(new Blob([`${zone}\n`], { type: 'text/plain;charset=utf-8' }), `${host}.txt`)}>{t.ui.download}</Button></span>}</div>
        {!found && <p role="status" className="mt-3 text-ui-muted animate-pulse">{t.ui.working}</p>}{failed && <p role="alert" className="mt-3 text-ui-danger">{t.noNetwork}</p>}{found && !failed && !all.length && <p className="mt-3 text-ui-muted">{ip ? t.noPtr : t.noRecords}</p>}
        {RECORDS.filter(type => all.some(a => a.type === type)).map(type => <div key={type} className="mt-6 grid grid-cols-1 md:grid-cols-[11rem_minmax(0,1fr)] gap-x-6"><h3 className="md:pt-2.5"><b className="font-semibold">{type}</b><span className="block text-[13px] text-ui-muted">{t[`rec_${type}`]}</span></h3><ul>{all.filter(a => a.type === type).map((a, i) => <li key={i} className="flex items-start gap-3 py-2 border-t border-ui-border"><span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere] pt-1">{type === 'TXT' && service(a.data) && <b className="font-medium me-2 text-acc-text">{service(a.data)}</b>}{a.data}</span><span className="text-[13px] text-ui-muted whitespace-nowrap pt-1.5" title={`TTL ${a.TTL}`}>{life(a.TTL)}</span><CopyButton size="icon-sm" variant="ghost" text={a.data} /></li>)}</ul></div>)}
      </section>
    </div>
  );
}
