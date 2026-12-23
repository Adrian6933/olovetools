import React, { useState } from 'react';
import { AlertTriangle, Check, X } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Code, type CodeLang, CopyButton, Select, TextInput, cx, downloadBlob, usePersisted } from '../../../components/ui';
import type { Cron } from '../lib/cron';
import { EXPORTS, EXPORT_FILENAME, generate, type ExportId } from '../lib/exporters';
import { checkPlatform, type PlatformId } from '../lib/platforms';
import { frequency } from '../lib/schedule';

const NAME: Record<ExportId, string> = { crontab: 'Linux (crontab)', github: 'GitHub Actions', k8s: 'Kubernetes', systemd: 'systemd', aws: 'AWS', nodecron: 'Node.js', spring: 'Spring', jenkins: 'Jenkins' }, RULE: Record<ExportId, PlatformId | null> = { crontab: 'vixie', github: 'github', k8s: 'k8s', systemd: null, aws: 'aws', nodecron: 'nodecron', spring: 'spring', jenkins: 'jenkins' }, LANG: Record<ExportId, CodeLang> = { crontab: 'bash', github: 'yaml', k8s: 'yaml', systemd: 'bash', aws: 'bash', nodecron: 'javascript', spring: 'typescript', jenkins: 'javascript' };
export function Ship({ cron, zone, t }: { cron: Cron; zone: string; t: ToolProps['t'] }) {
  const [id, setId] = usePersisted<ExportId>('cron:target', 'crontab', v => EXPORTS.includes(v as ExportId)), [name, setName] = useState(''), [command, setCommand] = useState(''), even = frequency(cron, new Date().getUTCFullYear()).evenInterval, look = (x: ExportId) => { const p = RULE[x]; return p ? checkPlatform(x === 'aws' || x === 'spring' ? { ...cron } : cron, p, even).notes.filter(n => !(x === 'aws' && /fieldCount|needsQuestion|awsWeekday/.test(n.key)) && !(x === 'spring' && n.key === 'plat_fieldCount' && cron.order.length === 5)) : []; }, notes = look(id), code = generate(id, { cron, timezone: zone, command, name: name || 'my-job' });
  return (
    <section className="rounded-[1.75rem] bg-ui-surface shadow-ui-card p-5 sm:p-7"><h2 className="text-xl font-semibold tracking-tight">{t.where}</h2><p className="text-[15px] text-ui-muted mt-1">{t.whereHint}</p>
      <div className="mt-4 flex flex-wrap gap-2 max-sm:hidden" role="radiogroup" aria-label={t.where}>{EXPORTS.map(x => { const bad = look(x).some(n => n.level === 'error'); return <button key={x} type="button" role="radio" aria-checked={x === id} onClick={() => setId(x)} className={cx('ui-focus inline-flex items-center gap-2 px-4 h-10 rounded-full text-[15px] font-medium cursor-pointer transition-colors', x === id ? 'bg-acc text-acc-ink' : 'bg-ui-fill hover:bg-ui-fill-hover')}>{NAME[x]}{bad && <X className={cx('w-3.5 h-3.5', x !== id && 'text-ui-danger')} aria-label={t.wontWork} />}</button>; })}</div>
      <Select label={t.where} value={id} onChange={setId} options={EXPORTS.map(value => ({ value, label: NAME[value] }))} className="mt-4 w-full sm:hidden [&_select]:min-h-11" />
      <ul className="mt-4 space-y-2 text-[15px]">{notes.length ? notes.map(n => <li key={n.key} className="flex gap-2.5">{n.level === 'error' ? <X className="w-4 h-4 mt-1 shrink-0 text-ui-danger" /> : <AlertTriangle className="w-4 h-4 mt-1 shrink-0 text-ui-warning" />}<span>{Object.entries(n.data ?? {}).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, String(v)), t[n.key] as string)}</span></li>) : <li className="flex gap-2.5"><Check className="w-4 h-4 mt-1 shrink-0 text-ui-success" />{t.plat_clean}</li>}</ul>
      <div className="mt-5 grid grid-cols-1 sm:grid-cols-[14rem_minmax(0,1fr)] gap-3"><TextInput value={name} onChange={e => setName(e.target.value)} placeholder={t.jobName} aria-label={t.jobName} /><TextInput value={command} onChange={e => setCommand(e.target.value)} placeholder={t.command} aria-label={t.command} className="font-mono" spellCheck={false} /></div>
      <div className="mt-3 rounded-ui-lg bg-ui-fill p-4 overflow-x-auto"><Code lang={LANG[id]} code={code} /></div><div className="mt-3 flex gap-2"><CopyButton text={code} label={t.ui.copy} /><Button variant="secondary" onClick={() => downloadBlob(new Blob([code]), EXPORT_FILENAME[id])}>{t.ui.download}</Button></div>
    </section>
  );
}
