import React, { useEffect, useMemo, useState } from 'react';
import type { ToolProps } from '../../sites/props';
import { Chip, CopyButton, Toaster, useHashMode } from '../../components/ui';
import { ZoneSelect } from '../../lib/ZoneSelect';
import { Easy } from './components/Easy';
import { Line } from './components/Line';
import { Read } from './components/Read';
import { Ship } from './components/Ship';
import { When } from './components/When';
import { parseCron } from './lib/cron';
import { describe, describeError } from './lib/describe';
import { localTimezone } from './lib/schedule';

const EXAMPLES = [['every5', '*/5 * * * *'], ['workdays', '0 9 * * 1-5'], ['office', '*/15 9-17 * * 1-5'], ['twice', '0 8,20 * * *'], ['monday', '0 9 * * 1'], ['monthly', '0 0 1 * *'], ['quarterly', '0 0 1 1,4,7,10 *'], ['lastDay', '0 18 L * *'], ['friday3', '0 9 * * FRI#3'], ['yearly', '@yearly']] as const;
export default function CronFlow({ lang, t }: ToolProps) {
  const [mode, setMode] = useHashMode(['create', 'read'] as const, 'create'), [text, setText] = useState('0 9 * * 1-5'), [zone, setZone] = useState('UTC'), [now, setNow] = useState(0);
  useEffect(() => { setZone(localTimezone()); setNow(Date.now()); const q = new URLSearchParams(location.search), e = q.get('e'), z = q.get('z'); if (e) setText(e.slice(0, 200)); if (z) try { new Intl.DateTimeFormat('en', { timeZone: z }); setZone(z); } catch { /* unknown zone */ } const id = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(id); }, []);
  const parsed = useMemo(() => parseCron(text), [text]), cron = parsed.error ? null : parsed.cron, link = () => `${location.origin}${location.pathname}?${new URLSearchParams({ e: text.trim(), z: zone })}`;
  if (mode === 'read') return <><Toaster closeLabel={t.ui.close} /><Read lang={lang} t={t} zone={zone} now={now || 1} onOpen={e => { setText(e); setMode('create'); scrollTo({ top: 0 }); }} /></>;
  return (
    <div className="space-y-6">
      <Toaster closeLabel={t.ui.close} />
      <p id="cron-say" role="status" className="text-center text-[clamp(1.7rem,4.6vw,3rem)] leading-[1.14] font-semibold tracking-tight text-balance min-h-[2.3em] grid place-items-center first-letter:uppercase">{cron ? describe(cron, t) : <span className="text-ui-subtle">{t.notYet}</span>}</p>
      <Line value={text} cron={cron} error={parsed.error} message={parsed.error ? describeError(parsed.error, t) : ''} t={t} onChange={setText} />
      <section className="rounded-[1.75rem] bg-ui-surface shadow-ui-card p-5 sm:p-7"><Easy cron={cron} lang={lang} t={t} onChange={setText} /><div className="mt-6 pt-5 border-t border-ui-border flex flex-wrap items-center gap-3"><span className="text-[15px] text-ui-muted">{t.zone}</span><ZoneSelect lang={lang} value={zone} onChange={setZone} label={t.zone} mine={t.mine} className="max-w-60 me-auto" /><CopyButton text={text.trim()} label={t.copyLine} /><CopyButton variant="secondary" text={link} label={t.copyLink} /></div></section>
      <div className="flex flex-wrap justify-center gap-2" role="group" aria-label={t.examples}>{EXAMPLES.map(([k, e]) => <Chip key={k} active={text === e} onClick={() => setText(e)}>{t[`ex_${k}`]}</Chip>)}</div>
      {cron && now > 0 ? <><When cron={cron} zone={zone} now={now} lang={lang} t={t} /><Ship cron={cron} zone={zone} t={t} /></> : <div className="min-h-[30rem]" />}
    </div>
  );
}
