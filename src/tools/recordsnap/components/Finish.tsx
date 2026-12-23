import React, { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, RotateCcw } from 'lucide-react';
import { Button, Menu, MenuItem, NextSteps, Progress, Trim, clock, downloadBlob, formatBytes, toast } from '../../../components/ui';
import { convertVideo, thumbnails, videoFrames, type VideoFormat } from '../../../lib/video';
import { encodeGif } from '../../../lib/encode';
import type { RecordingResult } from '../types';

/** What comes after stopping: watch it, cut the ends, save it in the format you need. */
export function Finish({ result, name, t, lang, onAgain }: { result: RecordingResult; name: string; t: Record<string, any>; lang: string; onAgain: () => void }) {
  const ui = t.ui;
  const video = useRef<HTMLVideoElement>(null);
  const [dur, setDur] = useState(result.duration);
  const [cut, setCut] = useState<[number, number]>([0, result.duration]);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [strip, setStrip] = useState<string[]>([]);
  const [busy, setBusy] = useState<number | null>(null);
  const trimmed = cut[0] > 0.05 || cut[1] < dur - 0.05;

  useEffect(() => { void thumbnails(result.blob, 14).then(setStrip).catch(() => undefined); }, [result.blob]);
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    // MediaRecorder files often say "Infinity" until the player has seeked to the end once.
    const meta = () => { if (Number.isFinite(v.duration) && v.duration > 0) { setDur(v.duration); setCut(c => [c[0], c[1] > v.duration || c[1] === result.duration ? v.duration : c[1]]); } };
    v.addEventListener('durationchange', meta);
    return () => v.removeEventListener('durationchange', meta);
  }, [result]);
  useEffect(() => {
    if (!playing) return;
    let id = 0;
    const step = () => { const v = video.current; if (v) { setTime(v.currentTime); if (v.currentTime >= cut[1]) { v.pause(); } } id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [playing, cut]);

  const seek = (s: number) => { if (video.current) video.current.currentTime = s; setTime(s); };
  const toggle = () => { const v = video.current; if (!v) return; if (v.paused) { if (v.currentTime < cut[0] || v.currentTime >= cut[1] - 0.05) v.currentTime = cut[0]; void v.play(); } else v.pause(); };
  const run = async (job: () => Promise<Blob>, ext: string) => {
    setBusy(0);
    try { downloadBlob(await job(), `${name}.${ext}`); } catch { toast.error(ui.failed); } finally { setBusy(null); }
  };
  const range = { start: cut[0], end: cut[1] };
  const save = (format: VideoFormat) => (format === result.ext && !trimmed ? downloadBlob(result.blob, `${name}.${format}`) : void run(() => convertVideo(result.blob, { format, cut: trimmed ? range : undefined, onProgress: p => setBusy(p * 100) }), format));
  const gif = () => void run(async () => encodeGif({ ...(await videoFrames(result.blob, { cut: { start: cut[0], end: Math.min(cut[1], cut[0] + 30) }, width: Math.min(640, result.width), fps: 12 })), onProgress: p => setBusy(p * 100) }), 'gif');

  return (
    <div className="space-y-5">
      <video ref={video} src={result.url} playsInline onClick={toggle} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} className="block w-full max-h-[62vh] rounded-[1.75rem] bg-black object-contain" />
      <div className="flex items-center gap-3">
        <Button size="icon" variant="primary" aria-label={playing ? ui.pause : ui.play} icon={playing ? <Pause /> : <Play />} onClick={toggle} />
        <Trim className="flex-1" duration={dur} start={cut[0]} end={cut[1]} time={time} onChange={(a, b) => setCut([a, b])} onSeek={seek} startLabel={t.cutStart} endLabel={t.cutEnd}>
          <div className="flex h-full">{strip.map((s, i) => <img key={i} src={s} alt="" className="h-full flex-1 min-w-0 object-cover" />)}</div>
        </Trim>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" icon={<Download />} disabled={busy !== null} onClick={() => save(result.ext as VideoFormat)}>{trimmed ? t.downloadCut : t.downloadBtn}</Button>
        <Menu align="start" trigger={p => <Button {...p} disabled={busy !== null}>{t.otherFormats}</Button>}>
          {(['mp4', 'webm'] as const).filter(f => f !== result.ext).map(f => <MenuItem key={f} hint={t.formatVideo} onClick={() => save(f)}>{f.toUpperCase()}</MenuItem>)}
          <MenuItem hint={t.formatGif} onClick={gif}>GIF</MenuItem>
          <MenuItem hint={t.formatAudio} onClick={() => save('m4a')}>M4A</MenuItem>
          <MenuItem hint={t.formatAudio} onClick={() => save('wav')}>WAV</MenuItem>
        </Menu>
        <Button variant="ghost" icon={<RotateCcw />} onClick={onAgain}>{t.recordAgainBtn}</Button>
        <span className="ms-auto text-[13px] text-ui-muted tabular-nums">{clock(cut[1] - cut[0])}, {result.width} × {result.height}, {formatBytes(result.bytes)}</span>
      </div>
      {busy !== null && <Progress label={ui.working} value={busy} />}
      <NextSteps t={t} lang={lang} from="recordsnap" steps={[['gif-bolt', 'nextGif'], ['framesnap', 'nextFrames'], ['subtitles-bolt', 'nextSubs']]} getResult={async () => ({ blob: result.blob, name: `${name}.${result.ext}` })} />
    </div>
  );
}
