import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, toast } from '../../../components/ui';
import { stamp } from '../../../lib/film/time';

/** Records the voice while the film plays, and leaves it where it began. */
export function Voice({ t, onStart, onDone, onClose }: { t: ToolProps['t']; onStart: () => void; onDone: (f: File) => void; onClose: () => void }) {
  const [time, setTime] = useState<number | null>(null), rec = useRef<MediaRecorder | null>(null), free = useRef<() => void>(() => undefined);
  useEffect(() => () => { if (rec.current) rec.current.onstop = null; free.current(); }, []);
  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), type = ['audio/webm;codecs=opus', 'audio/mp4'].find(m => MediaRecorder.isTypeSupported(m));
      const r = rec.current = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 160_000 }), bits: Blob[] = [], from = performance.now(), id = setInterval(() => setTime((performance.now() - from) / 1000), 100);
      free.current = () => { clearInterval(id); stream.getTracks().forEach(x => x.stop()); };
      r.ondataavailable = e => { if (e.data.size) bits.push(e.data); };
      r.onstop = () => { free.current(); onDone(new File(bits, `${t.voice}.${r.mimeType.includes('mp4') ? 'm4a' : 'webm'}`, { type: r.mimeType })); };
      r.start(500);
      setTime(0);
      onStart();
    } catch { toast(t.noMic, 'error'); onClose(); }
  };
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-ui-lg bg-ui-fill p-3">
      <p className="min-w-0 flex-1 text-[14px]">{time === null ? t.voiceHint : <span className="flex items-center gap-2 font-medium tabular-nums"><i className="size-2.5 animate-pulse rounded-full bg-red-500" />{stamp(time, true)}</span>}</p>
      {time === null ? <><Button size="sm" onClick={onClose}>{t.ui.close}</Button><Button size="sm" variant="primary" icon={<Mic />} onClick={() => void start()}>{t.record}</Button></> : <Button size="sm" variant="primary" icon={<Square />} onClick={() => rec.current?.stop()}>{t.stop}</Button>}
    </div>
  );
}
