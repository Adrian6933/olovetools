import React from 'react';
import { CalendarPlus } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, CopyButton, Select, TextInput, downloadBlob } from '../../../components/ui';
import { buildIcs, googleUrl } from '../lib/ics';

const LENGTHS = ['15', '30', '45', '60', '90', '120'] as const;
export function Meeting({ t, name, setName, at, lines, link, length, setLength }: { t: ToolProps['t']; name: string; setName: (s: string) => void; at: number; lines: string[]; link: () => string; length: string; setLength: (s: string) => void }) {
  const m = { startMs: at, durationMinutes: Number(length), title: name || t.meeting, lines }, text = [name, ...lines].filter(Boolean).join('\n');
  return (
    <section className="rounded-[1.75rem] bg-ui-surface shadow-ui-card p-5 sm:p-7 grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="space-y-3"><h2 className="text-xl font-semibold tracking-tight">{t.tell}</h2><p className="text-[15px] text-ui-muted">{t.tellHint}</p><div className="flex gap-2"><TextInput value={name} onChange={e => setName(e.target.value)} placeholder={t.namePlaceholder} aria-label={t.namePlaceholder} maxLength={120} className="flex-1 min-w-0" /><Select label={t.length} value={length} onChange={setLength} className="w-28 shrink-0 [&_select]:min-h-11" options={LENGTHS.map(value => ({ value, label: `${value} min` }))} /></div>
        <div className="flex flex-wrap gap-2 pt-1"><CopyButton variant="primary" text={link} label={t.copyLink} /><Button variant="secondary" icon={<CalendarPlus />} onClick={() => downloadBlob(new Blob([buildIcs(m)], { type: 'text/calendar' }), 'meeting.ics')}>{t.calendar}</Button><a href={googleUrl(m)} target="_blank" rel="noopener noreferrer" className="ui-focus inline-flex items-center h-11 px-5 rounded-full bg-ui-fill hover:bg-ui-fill-hover text-[15px] font-medium">Google Calendar</a></div></div>
      <div className="rounded-ui-lg bg-ui-fill p-4 flex flex-col gap-3 min-w-0"><pre className="whitespace-pre-wrap break-words font-sans text-[15px] leading-relaxed flex-1">{text}</pre><div className="flex flex-wrap gap-2"><CopyButton size="sm" variant="secondary" text={text} label={t.copyText} /><CopyButton size="sm" variant="secondary" text={`<t:${Math.floor(at / 1000)}:F> (<t:${Math.floor(at / 1000)}:R>)`} label={t.copyDiscord} /></div></div>
    </section>
  );
}
