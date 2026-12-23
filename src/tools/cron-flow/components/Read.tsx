import React, { useMemo, useState } from 'react';
import type { ToolProps } from '../../../sites/props';
import { Button, TextPane, cx, useDebounced } from '../../../components/ui';
import { parseCrontab } from '../lib/crontab';
import { describe, describeError } from '../lib/describe';
import { hourHistogram, nextOccurrences } from '../lib/schedule';

const SAMPLE = '# m h dom mon dow command\nCRON_TZ=Europe/Madrid\n0 3 * * * /usr/bin/backup.sh\n*/15 9-18 * * 1-5 /opt/sync --fast\n30 6 1 * * /opt/invoices --send\n0 0 * * 7 certbot renew\n5 25 * * * /opt/broken.sh';
export function Read({ lang, t, zone, now, onOpen }: ToolProps & { zone: string; now: number; onOpen: (expression: string) => void }) {
  const [text, setText] = useState(''), late = useDebounced(text, 120), doc = useMemo(() => parseCrontab(late), [late]), tz = doc.timezone || zone, rows = doc.lines.filter(l => l.kind === 'job' || l.kind === 'invalid'), minute = Math.floor(now / 6e4), next = useMemo(() => new Map(doc.jobs.filter(j => j.cron).map(j => [j.number, nextOccurrences(j.cron!, now, tz, 1)[0]?.ts])), [doc, tz, minute]), fmt = new Intl.DateTimeFormat(lang, { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return (
    <div className="space-y-5">
      <TextPane ui={t.ui as unknown as Record<string, string>} accept title={t.yourFile} value={text} onChange={setText} rows={9} maxBytes={1_000_000} placeholder={t.fileHint} actions={!text && <Button size="sm" variant="secondary" onClick={() => setText(SAMPLE)}>{t.ui.tryExample}</Button>} />
      {rows.length > 0 && <ul className="rounded-[1.75rem] bg-ui-surface shadow-ui-card px-5 sm:px-7 divide-y divide-ui-border">{rows.map(l => { const hours = l.cron ? hourHistogram(l.cron) : null, top = hours ? Math.max(...hours, 1) : 1, at = next.get(l.number); return (
        <li key={l.number} className="py-5 grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_16rem] gap-x-6 gap-y-3 items-center"><div className="min-w-0"><p className={cx('text-[17px] font-medium first-letter:uppercase', !l.cron && 'text-ui-danger')}>{l.cron ? describe(l.cron, t) : l.error ? describeError(l.error, t) : t.notALine}</p><p className="mt-1 font-mono text-[13px] text-ui-muted truncate" title={l.raw}>{l.expression ? <><span className="text-acc-text">{l.expression}</span> {l.command}</> : l.raw}</p></div>
          {l.cron ? <div><div className="flex gap-px h-6 items-end" aria-hidden="true">{hours!.map((n, i) => <span key={i} className={cx('flex-1 rounded-[2px]', n ? 'bg-acc' : 'bg-ui-fill')} style={{ height: n ? `${35 + (n / top) * 65}%` : '14%' }} />)}</div><p className="mt-1.5 flex items-center gap-2 text-[13px] text-ui-muted"><span className="flex-1">{at ? fmt.format(at) : t.empty_never}</span><button type="button" className="ui-focus rounded text-acc-text font-medium cursor-pointer hover:underline" onClick={() => onOpen(l.expression!)}>{t.open}</button></p></div> : <p className="text-[13px] text-ui-muted">{t.lineN.replace('{n}', String(l.number))}</p>}</li>); })}</ul>}
      {doc.timezone && <p className="text-[15px] text-ui-muted">{t.fileZone.replace('{zone}', doc.timezone)}</p>}
    </div>
  );
}
