import React, { useEffect, useState } from 'react';
import { Check as Tick, TriangleAlert, X } from 'lucide-react';
import { CopyButton, cx } from '../../../components/ui';
import { checkMail, type Check, type Grade } from '../lib/mail';
import { registrable } from '../lib/registry';
import type { View } from '../WhoisBolt';

const ICON: Record<Grade, typeof Tick> = { good: Tick, fair: TriangleAlert, bad: X }, TONE: Record<Grade, string> = { good: 'bg-ui-success/15 text-ui-success', fair: 'bg-ui-warning/15 text-ui-warning', bad: 'bg-ui-danger/15 text-ui-danger' };
/** Will the messages sent from this domain be trusted? */
export function Mail({ t, host, round }: View) {
  const domain = registrable(host), [r, setR] = useState<{ checks: Check[]; provider: string } | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => { const stop = new AbortController(); setR(null); setFailed(false); checkMail(domain, stop.signal).then(x => { if (!stop.signal.aborted) setR(x); }, () => { if (!stop.signal.aborted) setFailed(true); }); return () => stop.abort(); }, [domain, round]);
  if (failed) return <p role="alert" className="rounded-ui-xl bg-ui-surface shadow-ui-card p-8 text-ui-danger">{t.noNetwork}</p>; if (!r) return <p role="status" className="rounded-ui-xl bg-ui-surface shadow-ui-card p-8 text-ui-muted animate-pulse">{t.ui.working}</p>;
  const worst: Grade = r.checks.some(c => c.grade === 'bad') ? 'bad' : r.checks.filter(c => c.grade === 'fair').length > 1 ? 'fair' : 'good';
  return (
    <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-6 sm:p-8">
      <h2 className="text-[clamp(1.5rem,4vw,2.25rem)] leading-tight font-semibold tracking-[-0.03em] max-w-[22ch]" role="status">{t[`mail_${worst}`]}</h2>{r.provider && <p className="mt-2 text-ui-muted">{t.mailAt}: {r.provider}</p>}
      <ul className="mt-5">{r.checks.map(c => { const I = ICON[c.grade]; return <li key={c.id} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-4 py-5 border-t border-ui-border"><span className={cx('w-9 h-9 rounded-full grid place-items-center', TONE[c.grade])}><I className="w-5 h-5" aria-hidden="true" /></span><div><h3 className="font-semibold">{t[`chk_${c.id}`]}</h3><p className="mt-0.5 text-ui-muted">{t[`note_${c.note}`]}</p>{c.record && <p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere] text-[15px]">{c.record}</p>}{c.fix && <div className="mt-3 rounded-ui-lg bg-ui-fill p-4"><p className="text-[13px] text-ui-muted">{t.addTxt.replace('{name}', c.fix.name)}</p><div className="flex items-start gap-3"><p className="flex-1 min-w-0 [overflow-wrap:anywhere] pt-1">{c.fix.value}</p><CopyButton size="sm" variant="secondary" text={c.fix.value} label={t.ui.copy} /></div></div>}</div></li>; })}</ul>
    </section>
  );
}
