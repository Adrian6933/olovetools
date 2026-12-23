import React, { useState } from 'react';
import type { ToolProps } from '../../../sites/props';
import { CopyButton } from '../../../components/ui';
import { ZoneSelect } from '../../../lib/ZoneSelect';
import { between } from '../lib/between';
import { detect } from '../lib/detect';
import { nsToMs } from '../lib/epochs';
import { dateToWallClock } from '../lib/format';

export function Between({ lang, t, zone, setZone, now }: ToolProps & { zone: string; setZone: (z: string) => void; now: number }) {
  const [a, setA] = useState(''), [b, setB] = useState(''), one = (s: string) => { if (!s.trim()) return now; const f = detect(s, zone, lang, now); return f ? nsToMs(f.ns) : null; }, A = one(a), B = one(b), g = A !== null && B !== null ? between(A, B, zone) : null;
  const unit = (n: number, u: string) => new Intl.NumberFormat(lang, { style: 'unit', unit: u, unitDisplay: 'long', maximumFractionDigits: 0 }).format(n), main = g && (g.parts.length ? new Intl.ListFormat(lang, { type: 'conjunction' }).format(g.parts.slice(0, 4).map(([u, n]) => unit(n, u))) : t.sameTime);
  const field = (label: string, v: string, set: (s: string) => void, at: number | null) => <div className="grid gap-2 min-w-0"><span className="text-[15px] text-ui-muted">{label}</span><input value={v} onChange={e => set(e.target.value)} placeholder={t.nowWord} aria-label={label} aria-invalid={at === null || undefined} className="ui-focus h-14 rounded-ui-sm bg-ui-fill px-4 font-mono text-lg min-w-0" /><input type="datetime-local" step={1} aria-label={`${label}: ${t.pickDate}`} value={at === null ? '' : dateToWallClock(new Date(at), zone)} onChange={e => e.target.value && set(e.target.value.replace('T', ' '))} className="ui-focus h-10 rounded-ui-sm bg-ui-fill px-4 text-[15px] min-w-0" /></div>;
  return (
    <div className="space-y-6">
      <section className="rounded-[1.75rem] bg-ui-surface shadow-ui-card p-5 sm:p-7 grid grid-cols-1 sm:grid-cols-2 gap-6">{field(t.from, a, setA, A)}{field(t.to, b, setB, B)}<div className="sm:col-span-2 flex flex-wrap items-center gap-3 text-[15px] text-ui-muted"><span className="me-auto">{t.betweenHint}</span><ZoneSelect lang={lang} value={zone} onChange={setZone} label={t.zone} mine={t.mine} className="max-w-52" /></div></section>
      {g ? <section className="text-center py-4"><p className="text-[clamp(1.9rem,5.6vw,3.6rem)] leading-[1.12] font-semibold tracking-tight text-balance" role="status">{main}</p><dl className="mt-8 grid grid-cols-2 lg:grid-cols-5 gap-y-6 rounded-ui-xl bg-ui-surface shadow-ui-card p-5 text-start">{([[t.days, Math.floor(g.ms / 864e5)], [t.workdays, g.workdays], [t.hours, Math.floor(g.ms / 36e5)], [t.minutes, Math.floor(g.ms / 6e4)], [t.seconds, Math.floor(g.ms / 1000)]] as const).map(([k, v]) => <div key={k} className="px-2"><dt className="text-[13px] text-ui-muted">{k}</dt><dd className="flex items-center gap-1 text-xl font-semibold tabular-nums">{v.toLocaleString(lang)}<CopyButton size="icon-sm" variant="ghost" text={String(v)} /></dd></div>)}</dl></section> : <p className="text-center text-ui-danger">{t.bad}</p>}
    </div>
  );
}
