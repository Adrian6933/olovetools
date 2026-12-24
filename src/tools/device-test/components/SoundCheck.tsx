import { useEffect, useRef, useState } from 'react';
import { Button, Select, Slider, cx } from '../../../components/ui';
import { playTone, steadyTone } from '../lib/audio';
import type { CheckProps } from '../lib/checks';
import { enumerate, onDeviceChange } from '../lib/devices';
import type { DeviceEntry } from '../lib/types';
import { Question } from './bits';

type Side = 'left' | 'right' | 'both';
export default function SoundCheck({ t, lang, onMark }: CheckProps) {
  const [on, setOn] = useState<Side | null>(null), [list, setList] = useState<DeviceEntry[]>([]), [id, setId] = useState(''), [step, setStep] = useState(63.6), [tone, setTone] = useState(false), [tried, setTried] = useState(false), playing = useRef<{ stop: () => void } | null>(null), long = useRef<{ set: (hz: number) => void; stop: () => void } | null>(null), hz = Math.round(20 * 1000 ** (step / 100));
  useEffect(() => { const look = () => void enumerate().then(d => setList(d.speakers.filter(s => s.label))); look(); const off = onDeviceChange(look); return () => { off(); playing.current?.stop(); long.current?.stop(); }; }, []);
  const play = async (s: Side) => { playing.current?.stop(); setOn(s); setTried(true); playing.current = await playTone(523, s, 1.1, id); setTimeout(() => setOn(q => q === s ? null : q), 1100); }, sweep = async () => { if (long.current) { long.current.stop(); long.current = null; return setTone(false); } setTone(true); long.current = await steadyTone(hz, id); };
  const speaker = (s: 'left' | 'right') => <button type="button" onClick={() => void play(s)} className="ui-focus group flex flex-col items-center gap-4 rounded-ui-lg p-3 cursor-pointer"><svg viewBox="0 0 120 120" aria-hidden="true" className={cx('w-28 sm:w-40 transition-transform', (on === s || on === 'both') ? 'text-acc-text scale-105' : 'text-ui-subtle group-hover:text-ui-muted')}><circle cx="60" cy="60" r="56" fill="none" stroke="currentColor" strokeWidth="3" /><circle cx="60" cy="60" r="40" fill="currentColor" opacity=".14" className={cx((on === s || on === 'both') && 'motion-safe:animate-pulse')} /><circle cx="60" cy="60" r="40" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="60" cy="60" r="15" fill="currentColor" /></svg><span className="text-[17px] font-medium">{t[s]}</span></button>;
  return (
    <div className="flex-1 flex flex-col p-4 sm:p-6 gap-6">
      <div className="flex-1 flex flex-col items-center justify-center gap-2"><div className="flex items-start justify-center gap-4 sm:gap-14">{speaker('left')}{speaker('right')}</div><Button onClick={() => void play('both')}>{t.bothSides}</Button></div>
      {tried && <Question text={t.soundAsk} yes={t.soundYes} no={t.soundNo} onYes={() => onMark(true, t.stereo)} onNo={() => onMark(false, '')} />}
      <div className="border-t border-ui-border pt-4 space-y-2"><div className="flex items-center justify-between gap-3"><p className="text-[15px] font-medium">{t.hearing}</p><span className="text-[15px] tabular-nums text-ui-muted">{hz.toLocaleString(lang)} Hz</span></div><div className="flex items-center gap-3"><Slider label={t.hearing} min={0} max={100} step={0.2} value={step} onChange={v => { setStep(v); long.current?.set(20 * 1000 ** (v / 100)); }} className="flex-1" /><Button size="sm" onClick={() => void sweep()}>{tone ? t.stopRec : t.playTone}</Button></div><p className="text-[13px] text-ui-muted text-pretty">{t.hearingHint}</p></div>
      {list.length > 1 && <Select label={t.output} value={id || list[0].deviceId} onChange={setId} options={list.map(d => ({ value: d.deviceId, label: d.label }))} className="max-w-full" />}
    </div>
  );
}
