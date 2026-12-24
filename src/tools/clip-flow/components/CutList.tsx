import { useState } from 'react';
import { ArrowDown, Play, X } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, NextSteps, Progress, cx } from '../../../components/ui';
import type { Cut } from '../lib/types';
import type { useExport } from '../lib/useExport';
import { stamp, unstamp } from '../../../lib/film/time';

interface Props {
  t: ToolProps['t']; lang: string; cuts: Cut[]; active: number | null; out: ReturnType<typeof useExport>;
  onActive: (c: Cut) => void; onPlay: (c: Cut) => void; onChange: (id: number, next: Partial<Cut>) => void; onRemove: (id: number) => void;
}

export function CutList({ t, lang, cuts, active, out, onActive, onPlay, onChange, onRemove }: Props) {
  const total = cuts.reduce((n, c) => n + c.end - c.start, 0), busy = !!out.task;
  return (
    <section className="rounded-ui-xl bg-ui-surface p-4 shadow-ui-card space-y-4">
      <h3 className="flex items-baseline justify-between text-[17px] font-semibold">{t.cuts}{cuts.length > 0 && <span className="text-[13px] font-normal text-ui-muted tabular-nums">{cuts.length} – {stamp(total)}</span>}</h3>
      {!cuts.length && <p className="text-[15px] leading-relaxed text-ui-muted">{t.noCuts}</p>}
      <ul className="space-y-2 lg:max-h-[42vh] lg:overflow-y-auto [scrollbar-width:thin]">
        {cuts.map((c, i) => {
          const going = out.task?.what === c.id;
          return (
            <li key={c.id} className={cx('rounded-ui p-3 space-y-2 transition', c.id === active ? 'bg-acc/15' : 'bg-ui-fill')}>
              <div className="flex items-center gap-1">
                <Button size="icon" variant="ghost" aria-label={`${t.play} ${c.name || i + 1}`} icon={<Play className="fill-current" />} onClick={() => onPlay(c)} />
                <input type="text" aria-label={t.cutName} placeholder={`${t.cut} ${i + 1}`} value={c.name} onFocus={() => onActive(c)} onChange={e => onChange(c.id, { name: e.target.value })} className="ui-focus min-w-0 flex-1 rounded-md bg-transparent px-1.5 py-1 text-[15px] font-medium placeholder:text-ui-text" />
                <Button size="icon" variant="ghost" aria-label={`${t.ui.remove} ${c.name || i + 1}`} icon={<X />} onClick={() => onRemove(c.id)} disabled={going} />
              </div>
              <div className="flex items-center gap-1.5">
                <TimeBox label={t.start} value={c.start} onChange={start => onChange(c.id, { start })} /><span className="text-ui-muted">–</span><TimeBox label={t.end} value={c.end} onChange={end => onChange(c.id, { end })} />
                <span className="ms-auto text-[13px] text-ui-muted tabular-nums">{(c.end - c.start).toLocaleString(lang, { maximumFractionDigits: 1 })} s</span>
                <Button size="icon" variant="primary" aria-label={`${t.ui.download} ${c.name || i + 1}`} icon={<ArrowDown />} disabled={busy} onClick={() => void out.run([c])} />
              </div>
              {going && <Progress label={t.ui.working} value={out.task!.fraction * 100} />}
              {out.waiting.includes(c.id) && <p className="text-[13px] text-ui-muted">{t.waiting}</p>}
            </li>
          );
        })}
      </ul>
      {busy ? (
        <div className="flex items-center gap-3">{out.task!.what === 'joined' && <Progress className="flex-1" label={t.ui.working} value={out.task!.fraction * 100} />}<Button variant="ghost" className="ms-auto" onClick={out.cancel}>{t.cancel}</Button></div>
      ) : cuts.length > 1 && (
        <div className="grid grid-cols-2 gap-2"><Button variant="primary" className="h-13" onClick={() => void out.run(cuts)}>{t.saveAll}</Button><Button className="h-13" onClick={() => void out.run(cuts, true)}>{t.join}</Button></div>
      )}
      {out.last && !busy && <NextSteps t={t} lang={lang} from="clip-flow" steps={[['subtitles-bolt', 'nextSubtitles'], ['gif-bolt', 'nextGif']]} getResult={async () => out.last} />}
    </section>
  );
}

function TimeBox({ label, value, onChange }: { label: string; value: number; onChange: (s: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  const done = () => { const s = text === null ? null : unstamp(text); if (s !== null) onChange(s); setText(null); };
  return <input type="text" inputMode="decimal" aria-label={label} value={text ?? stamp(value, true)} onFocus={e => { setText(stamp(value, true)); e.target.select(); }} onChange={e => setText(e.target.value)} onBlur={done}
    onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const s = value + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 1 : 0.1); onChange(s); setText(stamp(s, true)); } }}
    className="ui-focus w-21 rounded-md bg-ui-surface px-2 py-1.5 text-center text-[15px] tabular-nums" />;
}
