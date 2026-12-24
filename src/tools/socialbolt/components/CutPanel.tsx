import { useEffect, useRef, useState } from 'react';
import type { ToolProps } from '../../../sites/props';
import { Button, Progress, Segmented, Trim, clock, downloadBlob, toast } from '../../../components/ui';
import { thumbnails } from '../../../lib/video';
import { cutVideo, type CutFormat } from '../lib/make';

const LONGEST_GIF = 20;

/** A stretch of the video as video, as a GIF or only its sound. */
export function CutPanel({ t, lang, blob, name, onClose }: { t: ToolProps['t']; lang: string; blob: Blob; name: string; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null), stop = useRef<AbortController | null>(null);
  const [src, setSrc] = useState(''), [length, setLength] = useState(0), [cut, setCut] = useState({ start: 0, end: 0 }), [now, setNow] = useState(0);
  const [strip, setStrip] = useState<string[]>([]), [format, setFormat] = useState<CutFormat>('mp4'), [busy, setBusy] = useState<number | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(blob);
    let live = true;
    setSrc(url);
    void thumbnails(blob, 12, 56).then(s => live && setStrip(s)).catch(() => undefined);
    return () => { live = false; URL.revokeObjectURL(url); stop.current?.abort(); };
  }, [blob]);

  const seek = (at: number) => { if (video.current) video.current.currentTime = at; setNow(at); };
  const long = format === 'gif' && cut.end - cut.start > LONGEST_GIF;
  const make = async () => {
    const job = stop.current = new AbortController();
    const whole = cut.start < 0.05 && length - cut.end < 0.05, tag = whole ? '' : ` (${cut.start.toFixed(1)}-${cut.end.toFixed(1)}s)`;
    setBusy(0);
    video.current?.pause();
    try {
      downloadBlob(await cutVideo(blob, { start: cut.start, end: long ? cut.start + LONGEST_GIF : cut.end }, format, name, setBusy, job.signal), `${name}${tag}.${format}`);
    } catch { if (!job.signal.aborted) toast(t.ui.failed, 'error'); }
    setBusy(null);
  };
  return (
    <div className="space-y-5">
      <video ref={video} src={src || undefined} controls playsInline className="mx-auto max-h-[50vh] w-full rounded-ui-lg bg-black object-contain"
        onLoadedMetadata={e => { const d = e.currentTarget.duration; setLength(d); setCut({ start: 0, end: d }); }}
        onTimeUpdate={e => { const v = e.currentTarget; setNow(v.currentTime); if (!v.paused && v.currentTime >= cut.end) { v.pause(); seek(cut.start); } }} />
      {length > 0 && (
        <Trim duration={length} start={cut.start} end={cut.end} time={now} min={0.3} startLabel={t.start} endLabel={t.end} onSeek={seek} onChange={(start, end) => setCut({ start, end })}>
          <div className="flex h-full w-full">{strip.map((s, i) => <img key={i} src={s} alt="" className="h-full min-w-0 flex-1 object-cover" />)}</div>
        </Trim>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Segmented label={t.ui.format} value={format} onChange={setFormat} options={[{ value: 'mp4', label: t.assetVideo }, { value: 'gif', label: 'GIF' }, { value: 'mp3', label: 'MP3' }]} />
        <span className="text-[15px] text-ui-muted tabular-nums">{clock(cut.start)} – {clock(cut.end)}</span>
      </div>
      {long && <p className="text-[15px] text-ui-warning">{t.gifShort.replace('{n}', LONGEST_GIF.toLocaleString(lang))}</p>}
      {busy === null
        ? <div className="flex gap-2"><Button variant="primary" className="flex-1 h-13" onClick={() => void make()}>{t.saveCut}</Button><Button className="h-13" onClick={onClose}>{t.back}</Button></div>
        : <div className="flex items-center gap-3"><Progress className="flex-1" label={t.ui.working} value={busy * 100} /><Button variant="ghost" onClick={() => stop.current?.abort()}>{t.cancel}</Button></div>}
    </div>
  );
}
