import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, Play, Square } from 'lucide-react';
import { Button, Select, Switch } from '../../../components/ui';
import { createMeter, type MeterHandle } from '../lib/audio';
import { ask, trouble, type CheckProps, type MediaTrouble } from '../lib/checks';
import { enumerate, onDeviceChange } from '../lib/devices';
import type { DeviceEntry } from '../lib/types';
import { Start, Verdict } from './bits';

type Heard = 'wait' | 'silent' | 'low' | 'loud' | 'good';
export default function MicCheck({ t, onMark }: CheckProps) {
  const canvas = useRef<HTMLCanvasElement>(null), live = useRef<MediaStream | null>(null), meter = useRef<MeterHandle | null>(null), rec = useRef<MediaRecorder | null>(null), player = useRef<HTMLAudioElement | null>(null), [stream, setStream] = useState<MediaStream | null>(null), [bad, setBad] = useState<MediaTrouble | null>(null), [list, setList] = useState<DeviceEntry[]>([]), [id, setId] = useState(''), [heard, setHeard] = useState<Heard>('wait'), [noisy, setNoisy] = useState(false), [raw, setRaw] = useState(false), [taking, setTaking] = useState(false), [clip, setClip] = useState<string | null>(null), [playing, setPlaying] = useState(false);
  const stop = useCallback(() => { if (rec.current?.state === 'recording') rec.current.stop(); live.current?.getTracks().forEach(x => x.stop()); live.current = null; void meter.current?.close(); meter.current = null; setStream(null); }, []);
  const start = useCallback(async (deviceId: string, plain: boolean) => { stop(); setBad(null); setHeard('wait'); setNoisy(false); try { const s = await ask({ audio: { deviceId: deviceId ? { exact: deviceId } : undefined, echoCancellation: !plain, noiseSuppression: !plain, autoGainControl: !plain } }); live.current = s; meter.current = await createMeter(s); setStream(s); setId(s.getAudioTracks()[0]?.getSettings().deviceId ?? deviceId); setList((await enumerate()).microphones); } catch (e) { setBad(trouble(e)); onMark(false, ''); } }, [onMark, stop]);
  useEffect(() => () => { stop(); player.current?.pause(); }, [stop]); useEffect(() => onDeviceChange(() => void enumerate().then(d => setList(d.microphones))), []); useEffect(() => () => { if (clip) URL.revokeObjectURL(clip); }, [clip]);
  useEffect(() => {
    const c = canvas.current; if (!c || !stream) return; const x = c.getContext('2d')!, k = Math.min(2, devicePixelRatio), hist: number[] = [], recent: number[] = []; let raf = 0, last = 0, told = 0, clipped = 0, marked = false; const t0 = performance.now(), css = getComputedStyle(c);
    const go = (now: number) => {
      raf = requestAnimationFrame(go); if (now - last < 33 || !meter.current) return; last = now; const m = meter.current.read(); hist.push(m.peak); recent.push(m.rms); if (recent.length > 120) recent.shift(); if (m.clipping) clipped = now;
      const w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); } x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h); const n = Math.floor(w / 6); if (hist.length > 400) hist.splice(0, hist.length - 400); x.fillStyle = css.getPropertyValue('--ui-accent'); hist.slice(-n).forEach((v, i, a) => { const y = Math.max(3, Math.min(1, Math.max(0, (v + 60) / 57)) ** 1.5 * h * 0.9); x.globalAlpha = 0.35 + (0.65 * i) / a.length; x.beginPath(); x.roundRect(w - (a.length - i) * 6, (h - y) / 2, 3.5, y, 2); x.fill(); }); x.globalAlpha = 1;
      if (now - told > 250) { told = now; const best = Math.max(...recent.slice(-75)), floor = [...recent].sort((a, b) => a - b)[Math.floor(recent.length * 0.1)], h0: Heard = now - clipped < 1500 && clipped ? 'loud' : best > -38 ? 'good' : best > -54 ? 'low' : now - t0 > 2500 ? 'silent' : 'wait'; setHeard(h0); setNoisy(recent.length > 90 && floor > -42 && best - floor < 14); if ((h0 === 'good' || h0 === 'loud') && !marked) { marked = true; onMark(true, live.current?.getAudioTracks()[0]?.label.replace(/\s*\([\da-f:]+\)$/i, '') ?? ''); } }
    }; raf = requestAnimationFrame(go); return () => cancelAnimationFrame(raf);
  }, [stream, onMark]);
  const take = () => { if (taking) return rec.current?.stop(); if (!live.current) return; player.current?.pause(); const r = rec.current = new MediaRecorder(live.current), bits: Blob[] = []; r.ondataavailable = e => bits.push(e.data); r.onstop = () => { setTaking(false); setClip(URL.createObjectURL(new Blob(bits, { type: r.mimeType }))); }; r.start(); setTaking(true); setTimeout(() => r.state === 'recording' && r.stop(), 15_000); }, listen = () => { if (playing) { player.current?.pause(); return setPlaying(false); } if (!clip) return; const a = player.current = new Audio(clip); a.onended = a.onpause = () => setPlaying(false); setPlaying(true); void a.play().catch(() => setPlaying(false)); };
  if (!stream) return <Start t={t} icon={<Mic />} text={t.micText} button={t.micOn} bad={bad} onStart={() => void start(id, raw)} />;
  return (
    <div className="flex-1 flex flex-col">
      <div className="flex-1 min-h-56 grid items-center px-4 sm:px-6"><canvas ref={canvas} role="img" aria-label={t.level} className="w-full h-44 sm:h-56" /></div>
      <div className="p-4 sm:p-5 space-y-4"><Verdict kind={heard === 'good' && !noisy ? 'good' : heard === 'wait' ? 'wait' : 'warn'}>{heard === 'good' && noisy ? t.noisy : t[`heard_${heard}`]}</Verdict>
        <div className="flex flex-wrap items-center gap-2">{list.length > 1 && <Select label={t.mic} value={id} onChange={v => void start(v, raw)} options={list.map((d, i) => ({ value: d.deviceId, label: d.label || `${t.mic} ${i + 1}` }))} className="max-w-full" />}<Button size="sm" icon={taking ? <Square className="fill-current" /> : <Mic />} onClick={take}>{taking ? t.stopRec : t.record}</Button>{clip && !taking && <Button size="sm" icon={playing ? <Square className="fill-current" /> : <Play className="fill-current" />} onClick={listen}>{playing ? t.stopRec : t.listenBack}</Button>}<Button size="sm" variant="ghost" className="sm:ms-auto" onClick={stop}>{t.turnOff}</Button></div>
        <label className="flex items-center gap-3 text-[15px]"><Switch label={t.rawSound} checked={raw} onChange={v => { setRaw(v); void start(id, v); }} />{t.rawSound}<span className="text-[13px] text-ui-muted max-sm:hidden">{t.rawHint}</span></label></div>
    </div>
  );
}
