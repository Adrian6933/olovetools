import React, { useEffect, useRef, useState } from 'react';
import { Mic, Pause, Play } from 'lucide-react';
import { Button, Chip, Select, clock, cx, toast } from '../../../components/ui';

/** Records the microphone with a live trace of the level, then hands over the file. */
export function Recorder({ onDone, t }: { onDone: (f: File) => void; t: Record<string, any> }) {
  const [state, setState] = useState<'idle' | 'live' | 'paused'>('idle');
  const [seconds, setSeconds] = useState(0);
  const [levels, setLevels] = useState<number[]>([]);
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [mic, setMic] = useState('');
  const [clean, setClean] = useState(true);
  const rec = useRef<MediaRecorder | null>(null), stop = useRef<() => void>(() => undefined), paused = useRef(false);
  useEffect(() => () => stop.current(), []);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: clean, noiseSuppression: clean, autoGainControl: clean, ...(mic ? { deviceId: { exact: mic } } : {}) } });
      setMics((await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId));
      const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(m => MediaRecorder.isTypeSupported(m));
      const r = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 192000 }), chunks: Blob[] = [];
      const ctx = new AudioContext(), an = ctx.createAnalyser(), data = new Float32Array(2048);
      an.fftSize = 2048; ctx.createMediaStreamSource(stream).connect(an);
      let elapsed = 0, last = performance.now();
      const id = window.setInterval(() => {
        const now = performance.now();
        if (!paused.current) { elapsed += (now - last) / 1000; setSeconds(elapsed); an.getFloatTimeDomainData(data); let m = 0; for (const v of data) m = Math.max(m, Math.abs(v)); setLevels(l => [...l.slice(-119), m]); }
        last = now;
      }, 60);
      const release = () => { clearInterval(id); stream.getTracks().forEach(x => x.stop()); void ctx.close(); stop.current = () => undefined; };
      r.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      r.onstop = () => { release(); setState('idle'); onDone(new File(chunks, `audio-${new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-')}.webm`, { type: r.mimeType })); };
      rec.current = r; stop.current = () => { r.onstop = null; release(); };
      paused.current = false; setLevels([]); setSeconds(0); setState('live'); r.start(250);
    } catch { toast.error(t.error_mic); }
  };
  const pause = () => { const r = rec.current!; if (paused.current) r.resume(); else r.pause(); paused.current = !paused.current; setState(paused.current ? 'paused' : 'live'); };
  const on = state !== 'idle';
  return (
    <div className="rounded-ui-xl bg-ui-surface shadow-ui-card p-6 sm:p-10 flex flex-col items-center gap-6 min-h-[24rem] justify-center">
      <div aria-hidden="true" className="flex items-center justify-center gap-[3px] h-28 w-full max-w-2xl overflow-hidden">
        {on ? levels.map((l, i) => <span key={i} className="shrink-0 w-[3px] rounded-full bg-acc" style={{ height: `${Math.max(3, Math.pow(l, 0.7) * 100)}%`, opacity: 0.25 + (i / levels.length) * 0.75 }} />) : <Mic className="w-14 h-14 text-ui-subtle" strokeWidth={1.25} />}
      </div>
      <p role="timer" className={cx('text-5xl font-semibold tracking-tight tabular-nums', !on && 'text-ui-subtle')}>{clock(seconds)}</p>
      <div className="flex items-center gap-4">
        {on && <Button size="icon" aria-label={state === 'paused' ? t.btn_resume_record : t.btn_pause_record} title={state === 'paused' ? t.btn_resume_record : t.btn_pause_record} icon={state === 'paused' ? <Play /> : <Pause />} onClick={pause} />}
        <button type="button" data-rec onClick={() => (on ? rec.current!.stop() : void start())} aria-label={on ? t.btn_stop_record : t.btn_record} className="ui-focus w-20 h-20 rounded-full border-[3px] border-ui-text/80 grid place-items-center cursor-pointer active:scale-95 transition-transform"><span className={cx('bg-[#ff3b30] transition-all duration-200', on ? 'w-7 h-7 rounded-lg' : 'w-[62px] h-[62px] rounded-full')} /></button>
        {on && <span className="w-11" />}
      </div>
      {!on && <div className="flex flex-wrap justify-center gap-2">{mics.length > 1 && <Select label={t.micLabel} value={mic} onChange={setMic} options={[{ value: '', label: t.micDefault }, ...mics.map(m => ({ value: m.deviceId, label: m.label || t.micLabel }))]} />}<Chip active={clean} onClick={() => setClean(!clean)}>{t.cleanMic}</Chip></div>}
      <p className="text-sm text-ui-muted text-center text-balance max-w-md">{on ? '' : clean ? t.cleanOn : t.cleanOff}</p>
    </div>
  );
}
