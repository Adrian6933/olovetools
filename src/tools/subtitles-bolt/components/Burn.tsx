import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Progress, downloadBlob, toast } from '../../../components/ui';
import { convertVideo } from '../../../lib/video';
import { loadFont } from '../../../lib/studioFonts';
import { shown } from '../lib/edit';
import { drawLines, type Look } from '../lib/look';
import type { Cue } from '../lib/model';
import LookPanel from './LookPanel';

/** The video with its subtitles written for good. */
export default function Burn({ t, cues, look, onLook, file, video, name, onClose }: { t: ToolProps['t']; cues: Cue[]; look: Look; onLook: (l: Look) => void; file: File; video: { w: number; h: number; at: number }; name: string; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), canvas = useRef<HTMLCanvasElement>(null), stop = useRef<AbortController | null>(null), [busy, setBusy] = useState<number | null>(null), still = useRef<HTMLVideoElement | null>(null), sample = shown(cues, video.at)[0] ?? cues.find(c => c.start >= video.at) ?? cues[0];
  useEffect(() => { box.current?.showModal(); return () => stop.current?.abort(); }, []);
  useEffect(() => { const c = canvas.current!, k = Math.min(1, 960 / Math.max(video.w, video.h)); c.width = Math.round(video.w * k); c.height = Math.round(video.h * k); const x = c.getContext('2d')!, paint = () => { x.fillStyle = '#222'; x.fillRect(0, 0, c.width, c.height); if (still.current && still.current.readyState > 1) x.drawImage(still.current, 0, 0, c.width, c.height); drawLines(x, c.width, c.height, sample?.lines ?? [], look); }; paint(); void loadFont(look.font, 600, sample?.lines.join('')).then(paint); if (still.current) return; const v = still.current = document.createElement('video'), url = URL.createObjectURL(file); v.muted = true; v.preload = 'auto'; v.src = url; v.onseeked = () => { paint(); URL.revokeObjectURL(url); }; v.onloadedmetadata = () => { v.currentTime = ((sample?.start ?? 0) + (sample?.end ?? 0)) / 2000; }; }, [look, sample, video, file]);
  const save = async () => { const job = stop.current = new AbortController(); setBusy(0); try { await loadFont(look.font, 600, cues.slice(0, 60).flatMap(c => c.lines).join('')); const blob = await convertVideo(file, { format: 'mp4', signal: job.signal, onProgress: setBusy, paint: (c, w, h, s) => drawLines(c, w, h, shown(cues, s * 1000).flatMap(q => q.lines), look) }); downloadBlob(blob, `${name}.mp4`); toast(t.done, 'success'); } catch { if (!job.signal.aborted) toast(t.ui.failed, 'error'); } setBusy(null); };
  return (
    <dialog ref={box} aria-label={t.burn} onClose={onClose} className="m-auto w-[min(56rem,calc(100vw-1.5rem))] max-w-none max-h-[92dvh] rounded-ui-xl bg-ui-raised text-ui-text p-5 sm:p-6 shadow-ui-pop backdrop:bg-black/60">
      <div className="flex items-center justify-between mb-4"><h2 className="font-display text-[20px] font-semibold">{t.burn}</h2><Button size="icon" variant="ghost" icon={<X />} aria-label={t.ui.close} onClick={() => box.current?.close()} /></div>
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_17rem] gap-6 items-start"><canvas ref={canvas} role="img" aria-label={t.preview} className="max-w-full max-h-[40dvh] sm:max-h-[64dvh] mx-auto rounded-ui-lg" />
        <div className="space-y-5"><LookPanel t={t} look={look} onChange={onLook} />{busy === null ? <Button variant="primary" className="w-full" onClick={() => void save()}>{t.makeVideo}</Button> : <div className="space-y-2"><Progress label={t.ui.working} value={busy * 100} /><div className="flex items-center justify-between text-[13px] text-ui-muted tabular-nums">{Math.round(busy * 100)} %<Button variant="ghost" size="sm" onClick={() => stop.current?.abort()}>{t.cancel}</Button></div></div>}</div></div>
    </dialog>
  );
}
