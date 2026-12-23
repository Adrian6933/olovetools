import { useState } from 'react';
import { Pin as PinIcon, X } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Select } from '../../../components/ui';
import type { Pin } from '../lib/edit';
import { cueText, type Cue } from '../lib/model';
import { FRAME_RATES } from '../lib/timing';

const JUMPS = [-1, -0.5, -0.1, 0.1, 0.5, 1];
/** Three ways of putting late or early subtitles in their place. */
export default function Sync({ t, cue, pins, cues, onPin, onUnpin, onShift, onSpeed, onTap }: { t: ToolProps['t']; cue: Cue | null; pins: Pin[]; cues: Cue[]; onPin: () => void; onUnpin: (uid: number) => void; onShift: (ms: number) => void; onSpeed: (from: number, to: number) => void; onTap: () => void }) {
  const [from, setFrom] = useState('25'), [to, setTo] = useState('23.976'), fps = FRAME_RATES.map(v => ({ value: String(v), label: `${v} fps` }));
  return (
    <div className="space-y-5">
      <div><p className="text-[15px] font-medium mb-2">{t.moveAll}</p><div className="grid grid-cols-6 gap-1.5">{JUMPS.map(s => <button key={s} type="button" onClick={() => onShift(s * 1000)} className="ui-focus h-10 rounded-ui-sm bg-ui-fill hover:bg-ui-fill-strong text-[13px] tabular-nums cursor-pointer">{s > 0 ? `+${s}` : s}</button>)}</div><p className="text-[13px] text-ui-muted mt-1.5">{t.moveHint}</p></div>
      <div><p className="text-[15px] font-medium">{t.byEar}</p><p className="text-[13px] text-ui-muted text-pretty mt-1 mb-2">{pins.length === 1 ? t.byEarSecond : t.byEarHint}</p>{pins.map(p => { const c = cues.find(x => x.uid === p.uid); return <p key={p.uid} className="flex items-center gap-2 text-[13px] mb-1.5"><PinIcon className="w-4 h-4 text-acc-text shrink-0" aria-hidden="true" /><span className="flex-1 truncate">{c ? cueText(c).replace(/\n/g, ' ') : ''}</span><Button size="icon" variant="ghost" icon={<X />} aria-label={t.ui.remove} onClick={() => onUnpin(p.uid)} /></p>; })}<Button className="w-full" disabled={!cue} onClick={onPin}>{t.saidNow}</Button>{cue && <p className="text-[13px] text-ui-subtle truncate mt-1.5">{cueText(cue).replace(/\n/g, ' ')}</p>}</div>
      <div><p className="text-[15px] font-medium mb-2">{t.speedFix}</p><div className="flex items-center gap-2"><Select label={t.madeFor} value={from} onChange={setFrom} options={fps} className="flex-1 min-w-0" /><Select label={t.playedAt} value={to} onChange={setTo} options={fps} className="flex-1 min-w-0" /><Button disabled={from === to} onClick={() => onSpeed(+from, +to)}>{t.apply}</Button></div><p className="text-[13px] text-ui-muted text-pretty mt-1.5">{t.speedHint}</p></div>
      <div><p className="text-[15px] font-medium">{t.tapTitle}</p><p className="text-[13px] text-ui-muted text-pretty mt-1 mb-2">{t.tapHint}</p><Button className="w-full" onClick={onTap}>{t.tapStart}</Button></div>
    </div>
  );
}
