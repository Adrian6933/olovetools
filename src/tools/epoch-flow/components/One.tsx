import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Code, type CodeLang, CopyButton, Disclosure, Select, usePersisted } from '../../../components/ui';
import { ZoneSelect } from '../../../lib/ZoneSelect';
import { SNIPPETS } from '../lib/code';
import { READINGS, detect, type Reading } from '../lib/detect';
import { formatStamp, nsToMs, subMs } from '../lib/epochs';
import { dateToWallClock, isoIn, relative } from '../lib/format';

export function One({ lang, t, zone, setZone, now }: ToolProps & { zone: string; setZone: (z: string) => void; now: number }) {
  const [text, setText] = useState(''), [as, setAs] = useState<Reading | 'auto'>('auto'), [code, setCode] = usePersisted('epoch:code', 'JavaScript');
  useEffect(() => { const v = new URLSearchParams(location.search).get('t'); if (v) setText(v.slice(0, 100)); }, []);
  const found = text.trim() ? detect(text, zone, lang, now, as) : { ns: BigInt(Math.floor(now / 1000)) * 1_000_000_000n, kind: 'now' as const, number: false }, bad = !found, ns = found?.ns ?? 0n, at = nsToMs(ns), date = new Date(at), sub = subMs(ns), ok = found && Number.isFinite(date.getTime()), secs = formatStamp(ns, 'unix', 's');
  const say = (tz: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang, { timeZone: tz, ...o }).format(date), fine = at % 1000 || sub.us || sub.ns ? `.${String(((at % 1000) + 1000) % 1000).padStart(3, '0')}${sub.us || sub.ns ? String(sub.us).padStart(3, '0') : ''}${sub.ns ? String(sub.ns).padStart(3, '0') : ''}` : '';
  const row = ([name, value]: readonly [string, string]) => <div key={name} className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[11rem_minmax(0,1fr)_auto] items-center gap-x-3 min-h-12 py-2 sm:py-1 border-t border-ui-border first:border-0"><dt className="text-[13px] sm:text-[15px] text-ui-muted">{name}</dt><dd className="max-sm:row-start-2 min-w-0 truncate font-mono text-[15px] tabular-nums" title={value}>{value}</dd><CopyButton className="max-sm:row-span-2 max-sm:col-start-2 max-sm:row-start-1" size="icon-sm" variant="ghost" text={value} /></div>;
  const pickCode = SNIPPETS.find(s => s[0] === code) ?? SNIPPETS[0];
  return (
    <div className="space-y-5">
      <section className="rounded-[1.75rem] bg-ui-surface shadow-ui-card p-4 sm:p-6 space-y-4">
        <div className="relative"><input value={text} onChange={e => { setText(e.target.value); setAs('auto'); }} placeholder={String(Math.floor(now / 1000))} aria-label={t.inputLabel} aria-invalid={bad || undefined} spellCheck={false} autoComplete="off" className="ui-focus w-full h-20 rounded-ui-lg bg-ui-fill px-5 pe-14 font-mono text-[clamp(1.35rem,5vw,2.4rem)] tracking-tight tabular-nums placeholder:text-ui-text" />{text && <Button size="icon-sm" variant="ghost" icon={<X />} aria-label={t.ui.clear} className="absolute end-4 top-6" onClick={() => setText('')} />}</div>
        <div className="flex flex-wrap items-center gap-3"><p className="text-[15px] text-ui-muted me-auto">{bad ? <span className="text-ui-danger">{t.bad}</span> : !text.trim() ? t.liveHint : found.number ? t.readAs : t.readKind.replace('{kind}', t[`kind_${found.kind}`])}</p>{found?.number && <Select label={t.readAs} value={found.kind as Reading} onChange={v => setAs(v as Reading)} options={READINGS.map(value => ({ value, label: t[`kind_${value}`] }))} />}<input type="datetime-local" step={1} aria-label={t.pickDate} title={t.pickDate} value={ok ? dateToWallClock(date, zone) : ''} onChange={e => { if (e.target.value) { setText(e.target.value.replace('T', ' ')); setAs('auto'); } }} className="ui-focus h-9 rounded-ui-sm bg-ui-fill px-3 text-[15px] min-w-0" /><ZoneSelect lang={lang} value={zone} onChange={setZone} label={t.zone} mine={t.mine} className="max-w-44" /></div>
      </section>
      {ok && <section className="text-center py-5 sm:py-8" aria-live={text ? 'polite' : 'off'}><p className="text-[clamp(2rem,6.4vw,4rem)] leading-[1.08] font-semibold tracking-tight first-letter:uppercase text-balance">{say(zone, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p><p className="mt-2 text-[clamp(1.6rem,4.6vw,2.75rem)] font-mono tabular-nums text-acc-text">{say(zone, { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })}<span className="text-[0.55em]">{fine}</span></p><p className="mt-3 text-ui-muted">{text ? `${relative(at - now, lang)}. ` : ''}{zone !== 'UTC' && t.inUtc.replace('{time}', say('UTC', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }))}</p></section>}
      {ok && <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5"><h2 className="font-semibold mb-2">{t.asDate}</h2><dl>{([['ISO 8601', date.toISOString()], [t.withZone, isoIn(date, zone)], ['SQL', dateToWallClock(date, zone).replace('T', ' ')], [t.email, date.toUTCString().replace('GMT', '+0000')], ['HTTP', date.toUTCString()], ['Discord', `<t:${secs}:F>`]] as const).map(row)}</dl></section>
        <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5"><h2 className="font-semibold mb-2">{t.asNumber}</h2><dl>{([[t.kind_s, secs], [t.kind_ms, formatStamp(ns, 'unix', 'ms')], [t.kind_us, formatStamp(ns, 'unix', 'us')], [t.kind_ns, formatStamp(ns, 'unix', 'ns')]] as const).map(row)}</dl><Disclosure title={t.others} className="-mx-4 shadow-none!"><dl className="px-4">{(['excel', 'filetime', 'dotnet', 'cocoa', 'julian'] as const).map(k => row([t[`kind_${k}`], formatStamp(ns, k, 's')]))}</dl></Disclosure></section>
      </div>}
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5"><div className="flex items-center gap-3 mb-3"><h2 className="font-semibold me-auto">{t.inCode}</h2><Select label={t.inCode} value={pickCode[0] as string} onChange={setCode} options={SNIPPETS.map(s => ({ value: s[0] as string, label: s[0] }))} /><CopyButton size="icon-sm" variant="secondary" text={pickCode[2](secs)} /></div><div className="overflow-x-auto rounded-ui-sm bg-ui-fill p-4"><Code lang={pickCode[1] as CodeLang} code={pickCode[2](text ? secs : '1767225600')} /></div></section>
    </div>
  );
}
