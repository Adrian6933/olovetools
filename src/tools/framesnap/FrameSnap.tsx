import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, Film, Maximize2, Pause, Play, Sparkles, Trash2, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, DropZone, Field, Group, Menu, MenuItem, NextSteps, NumberInput, Progress, Row, Segmented, Select, Slider, Toaster, ZoomPan, clock, cx, downloadBlob, formatBytes, toast, usePersisted, useShortcuts } from '../../components/ui';
import { useHandoffIntake } from '../../lib/useHandoff';
import { resolveVideoDuration } from '../../lib/videoDuration';
import { thumbnails } from '../../lib/video';
import { DEFAULT_BATCH, DEFAULT_CAPTURE, DEFAULT_SCENES, type BatchOptions, type CaptureOptions, type CapturedFrame, type SceneScan } from './types';
import { formatTimecode, frameIndexAt, hasRvfc, measureFps, seekExact, stepFrames } from './lib/video';
import { frameFilename, grabFrame, releaseFrames, totalBytes } from './lib/capture';
import { batchTimes, runBatch, scanScenes } from './lib/batch';
import { ACCEPT_ATTRIBUTE, baseNameOf, classifyVideo, copyImage } from './lib/io';
import { contactSheet, seekSharpest } from './lib/extras';

type Panel = 'single' | 'batch' | 'scenes';
const isCapture = (v: unknown): v is CaptureOptions => !!v && typeof (v as CaptureOptions).quality === 'number' && /^image\//.test((v as CaptureOptions).format);

export default function FrameSnap({ lang, t }: ToolProps) {
  const ui = t.ui;
  const video = useRef<HTMLVideoElement>(null), stage = useRef<HTMLDivElement>(null), strip = useRef<HTMLDivElement>(null), stop = useRef(false);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [duration, setDuration] = useState(0);
  const [fps, setFps] = useState<number | null>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [stills, setStills] = useState<string[]>([]);
  const [panel, setPanel] = useState<Panel>('single');
  const [capture, setCapture] = usePersisted<CaptureOptions>('framesnap:capture', DEFAULT_CAPTURE, isCapture);
  const [batch, setBatch] = useState<BatchOptions>(DEFAULT_BATCH);
  const [threshold, setThreshold] = useState(DEFAULT_SCENES.threshold * 100);
  const [scan, setScan] = useState<SceneScan | null>(null);
  const [work, setWork] = useState<{ done: number; total: number } | null>(null);
  const [frames, setFrames] = useState<CapturedFrame[]>([]);
  const [open, setOpen] = useState<CapturedFrame | null>(null);
  const [compare, setCompare] = useState(false);
  const all = useRef(frames); all.current = frames;
  const base = baseNameOf(file?.name ?? '');

  useEffect(() => () => releaseFrames(all.current), []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const load = useCallback((f: File) => {
    if (classifyVideo(f) === 'not-video') { toast.error(t.errorNotVideo); return; }
    releaseFrames(all.current);
    setFrames([]); setScan(null); setStills([]); setFps(null); setTime(0); setDuration(0); setFile(f); setUrl(URL.createObjectURL(f));
    thumbnails(f, 14, 96).then(setStills).catch(() => undefined);
  }, [t]);
  useHandoffIntake(load);

  const ready = async () => {
    const v = video.current!;
    setSize({ w: v.videoWidth, h: v.videoHeight });
    setDuration(await resolveVideoDuration(v));
    setFps(await measureFps(v));
  };
  useEffect(() => {
    if (!playing) return;
    let id = 0;
    const tick = () => { if (video.current) setTime(video.current.currentTime); id = requestAnimationFrame(tick); };
    tick();
    return () => cancelAnimationFrame(id);
  }, [playing]);

  const busy = work !== null;
  const toggle = () => { const v = video.current; if (v && !busy) void (v.paused ? v.play() : v.pause()); };
  const step = async (n: number) => { const v = video.current; if (!v || busy) return; v.pause(); await stepFrames(v, fps ?? 30, n); setTime(v.currentTime); };
  const seek = (s: number) => { const v = video.current; if (v && !busy) { v.currentTime = Math.max(0, Math.min(duration - 0.001, s)); setTime(v.currentTime); } };
  const add = (list: CapturedFrame[]) => setFrames(o => [...o, ...list]);
  const snap = async () => {
    if (!video.current || busy) return;
    const f = await grabFrame(video.current, capture, fps, 'manual');
    if (!f) return;
    add([f]);
    stage.current?.animate?.([{ filter: 'brightness(1.7)' }, { filter: 'none' }], { duration: 180 });
  };
  const copy = async () => { const f = await grabFrame(video.current!, { ...capture, format: 'image/png' }, fps, 'manual'); if (f) { (await copyImage(f.blob)) ? toast.success(ui.copied) : toast.error(t.errorClipboard); releaseFrames([f]); } };
  const sharpest = async () => { setWork({ done: 0, total: 0 }); try { setTime(await seekSharpest(video.current!, fps ?? 30)); toast.success(t.sharpDone); } finally { setWork(null); } };
  const times = useMemo(() => batchTimes(batch, duration, fps), [batch, duration, fps]);
  const collect = async (list: number[]) => {
    stop.current = false; setWork({ done: 0, total: list.length });
    try { const r = await runBatch(video.current!, list, capture, fps, p => { setWork({ done: p.done, total: p.total }); setTime(p.at); }, () => stop.current); add(r.frames); if (r.cancelled) toast.info(t.toastBatchStopped); } finally { setWork(null); }
  };
  const findScenes = async () => {
    stop.current = false; setWork({ done: 0, total: 1 });
    try { setScan(await scanScenes(video.current!, { step: Math.max(0.2, Math.min(0.5, duration / 300)), threshold: 0 }, (done, total) => setWork({ done, total }), () => stop.current)); } finally { setWork(null); }
  };
  const cuts = useMemo(() => (scan ? scan.samples.filter((s, i, a) => s.score * 100 >= threshold && !(a[i - 1]?.score * 100 >= threshold)) : []), [scan, threshold]);
  const peak = Math.max(0.01, ...(scan?.samples.map(s => s.score) ?? []));
  const download = (f: CapturedFrame) => downloadBlob(f.blob, frameFilename(base, f, fps));
  const zip = async () => {
    const { default: JSZip } = await import('jszip');
    const z = new JSZip(), names = new Set<string>();
    for (const f of frames) { let n = frameFilename(base, f, fps); while (names.has(n)) n = n.replace(/(\.\w+)$/, '_$1'); names.add(n); z.file(n, f.blob); }
    downloadBlob(await z.generateAsync({ type: 'blob' }), `${base}_frames.zip`);
  };
  const sheet = async () => downloadBlob(await contactSheet(frames, frames.length > 16 ? 5 : frames.length > 6 ? 4 : Math.min(3, frames.length), document.documentElement.classList.contains('dark'), fps), `${base}_sheet.png`);
  const clear = () => { releaseFrames(frames); setFrames([]); };

  useShortcuts({ arrowleft: () => void step(-1), arrowright: () => void step(1), ' ': toggle, s: () => void snap(), c: () => { if (file) void copy(); }, f: () => void stage.current?.requestFullscreen?.() });

  if (!file) return <><Toaster closeLabel={ui.close} /><DropZone accept={ACCEPT_ATTRIBUTE} onFiles={f => load(f[0])} icon={<Film />} title={t.dropTitle} hint={t.dropHint} buttonLabel={ui.chooseFiles} dropLabel={ui.dropNow} className="min-h-[24rem]" /></>;

  const last = frames[frames.length - 1];
  const at = (x: number) => { const r = strip.current!.getBoundingClientRect(); seek(((x - r.left) / r.width) * duration); };
  return (
    <div className="space-y-5">
      <Toaster closeLabel={ui.close} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem] items-start">
        <div className="min-w-0 space-y-3">
          <div ref={stage} className="relative rounded-ui-xl overflow-hidden bg-black">
            <ZoomPan labels={{ in: t.zoomIn, out: t.zoomOut, fit: t.zoomReset }} resetKey={url} className="w-full" >
              <video ref={video} src={url} muted playsInline preload="auto" onLoadedMetadata={() => void ready()} onError={() => { toast.error(t.errorDecode); setFile(null); }} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onSeeked={e => setTime(e.currentTarget.currentTime)} className="block w-full max-h-[62vh] object-contain" />
              {compare && last && <img src={last.url} alt="" className="absolute inset-0 w-full h-full object-contain bg-black" />}
            </ZoomPan>
            <div className="absolute top-3 start-3 rounded-full bg-black/55 backdrop-blur-md text-white text-[13px] px-3 py-1.5 tabular-nums">{formatTimecode(time, fps)}{fps && <span className="opacity-65 ms-2">{t.ui_frame} {frameIndexAt(time, fps)}</span>}</div>
            <button type="button" aria-label={t.ui_fullscreen} title={t.ui_fullscreen} onClick={() => (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen())} className="ui-focus absolute top-3 end-3 grid place-items-center w-10 h-10 rounded-full bg-black/55 backdrop-blur-md text-white cursor-pointer"><Maximize2 className="w-4 h-4" /></button>
          </div>

          <div ref={strip} dir="ltr" role="slider" tabIndex={0} aria-label={t.timeline} aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(time)} aria-valuetext={formatTimecode(time, fps)}
            className="ui-focus relative h-16 rounded-xl bg-ui-fill cursor-pointer touch-none select-none"
            onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); at(e.clientX); }} onPointerMove={e => { if (e.buttons) at(e.clientX); }}>
            <div className="absolute inset-0 flex rounded-xl overflow-hidden pointer-events-none">{stills.map((s, i) => <img key={i} src={s} alt="" className="h-full flex-1 min-w-0 object-cover" />)}</div>
            {scan && panel === 'scenes' && <svg viewBox={`0 0 ${scan.samples.length} 100`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full rounded-xl bg-black/55 pointer-events-none">{scan.samples.map((s, i) => <rect key={i} x={i} width={0.8} y={100 - (s.score / peak) * 96} height={(s.score / peak) * 96} className={s.score * 100 >= threshold ? 'fill-acc' : 'fill-white/45'} />)}</svg>}
            {frames.map(f => <span key={f.id} className="absolute -top-1 w-2 h-2 rounded-full bg-acc ring-2 ring-ui-bg -translate-x-1/2 pointer-events-none" style={{ left: `${(f.time / (duration || 1)) * 100}%` }} />)}
            <span className="absolute -inset-y-1.5 w-[3px] rounded-full bg-ui-text shadow-ui-pop -translate-x-1/2 pointer-events-none" style={{ left: `${(time / (duration || 1)) * 100}%` }} />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button size="icon" aria-label={t.actionPrev} title={`${t.actionPrev} (←)`} icon={<ChevronLeft />} disabled={busy} onClick={() => void step(-1)} />
            <Button size="icon" aria-label={t.actionPlay} title={t.actionPlay} icon={playing ? <Pause /> : <Play />} disabled={busy} onClick={toggle} />
            <Button size="icon" aria-label={t.actionNext} title={`${t.actionNext} (→)`} icon={<ChevronRight />} disabled={busy} onClick={() => void step(1)} />
            <Button variant="primary" icon={<Camera />} disabled={busy} onClick={() => void snap()}>{t.ui_capture}</Button>
            <Button icon={<Sparkles />} disabled={busy} onClick={() => void sharpest()} title={t.sharpHint}>{t.sharpest}</Button>
            {last && <Button variant="ghost" className="max-sm:hidden" onPointerDown={() => setCompare(true)} onPointerUp={() => setCompare(false)} onPointerLeave={() => setCompare(false)}>{t.holdCompare}</Button>}
          </div>
        </div>

        <aside className="space-y-4">
          <Segmented fill label={t.labelMode} value={panel} onChange={setPanel} options={[{ value: 'single', label: t.tabOne }, { value: 'batch', label: t.tabMany }, { value: 'scenes', label: t.tabCuts }]} />
          {panel === 'batch' && (
            <Group>
              <Row label={t.labelMode}><Select label={t.labelMode} value={batch.mode} onChange={mode => setBatch(b => ({ ...b, mode }))} options={[{ value: 'interval', label: t.modeInterval }, { value: 'count', label: t.modeCount }, { value: 'every-frame', label: t.modeEveryFrame }]} /></Row>
              {batch.mode === 'interval' && <Row label={t.labelInterval}><NumberInput label={t.labelInterval} min={0.05} step={0.5} value={batch.interval} onChange={interval => setBatch(b => ({ ...b, interval }))} /></Row>}
              {batch.mode === 'count' && <Row label={t.labelCount}><NumberInput label={t.labelCount} min={1} max={500} value={batch.count} onChange={count => setBatch(b => ({ ...b, count }))} /></Row>}
              <Row label={t.labelFrom}><NumberInput label={t.labelFrom} min={0} max={duration} step={0.5} value={batch.from} onChange={from => setBatch(b => ({ ...b, from }))} /></Row>
              <Row label={t.until}><NumberInput label={t.until} min={0} max={duration} step={0.5} value={batch.to || Number(duration.toFixed(2))} onChange={to => setBatch(b => ({ ...b, to }))} /></Row>
              <div className="p-4"><Button fill variant="primary" disabled={busy || !times.length} onClick={() => void collect(times)}>{t.grabN.replace('{n}', String(times.length))}</Button></div>
            </Group>
          )}
          {panel === 'scenes' && (
            <Group footer={t.scenesHint}>
              {scan ? <>
                <Row stack label={t.sensitivity}><Slider label={t.sensitivity} min={2} max={60} value={62 - threshold} onChange={v => setThreshold(62 - v)} /></Row>
                <div className="p-4"><Button fill variant="primary" disabled={busy || !cuts.length} onClick={() => void collect([0, ...cuts.map(c => c.time + 0.04)])}>{t.grabN.replace('{n}', String(cuts.length ? cuts.length + 1 : 0))}</Button></div>
              </> : <div className="p-4"><Button fill variant="primary" disabled={busy} onClick={() => void findScenes()}>{t.actionScan}</Button></div>}
            </Group>
          )}
          {work && work.total > 0 && <div className="space-y-2"><Progress value={(work.done / work.total) * 100} label={ui.working} /><Button fill size="sm" onClick={() => { stop.current = true; }}>{t.actionStop}</Button></div>}
          <Group>
            <Row label={t.labelFormat}><Segmented label={t.labelFormat} value={capture.format} onChange={format => setCapture(c => ({ ...c, format }))} options={[{ value: 'image/png', label: 'PNG' }, { value: 'image/jpeg', label: 'JPG' }, { value: 'image/webp', label: 'WebP' }]} /></Row>
            {capture.format !== 'image/png' && <Row stack label={t.ui_quality}><Slider label={t.ui_quality} min={30} max={100} value={capture.quality} onChange={quality => setCapture(c => ({ ...c, quality }))} /></Row>}
            <Row label={t.labelScale} hint={size.w ? `${Math.round(size.w * capture.scale)} × ${Math.round(size.h * capture.scale)}` : undefined}><Select label={t.labelScale} value={String(capture.scale)} onChange={v => setCapture(c => ({ ...c, scale: Number(v) }))} options={['0.25', '0.5', '1', '2'].map(v => ({ value: v, label: `${Number(v) * 100} %` }))} /></Row>
            {!hasRvfc(video.current) && fps === null && duration > 0 && <Row label={t.noRvfc} />}
          </Group>
          <div className="flex items-center gap-2 text-[13px] text-ui-muted"><span className="truncate min-w-0 flex-1" title={file.name}>{file.name}<span className="block tabular-nums">{size.w > 0 && `${size.w} × ${size.h}, ${clock(duration, false)}${fps ? `, ${Math.round(fps * 100) / 100} fps` : ''}`}</span></span><Button size="sm" variant="ghost" onClick={() => { clear(); setFile(null); setUrl(''); }}>{t.otherVideo}</Button></div>
        </aside>
      </div>

      {frames.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold me-auto">{t.ui_captured} <span className="text-ui-muted font-normal tabular-nums">{frames.length}, {formatBytes(totalBytes(frames), lang)}</span></h2>
            <Button variant="ghost" size="sm" icon={<Trash2 />} onClick={clear}>{ui.clear}</Button>
            <Button size="sm" onClick={() => void sheet()}>{t.contactSheet}</Button>
            <Button size="sm" variant="primary" onClick={() => (frames.length === 1 ? download(frames[0]) : void zip())}>{frames.length === 1 ? ui.download : ui.downloadZip}</Button>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-3 snap-x">
            {frames.map(f => (
              <figure key={f.id} className="shrink-0 w-48 snap-start space-y-1.5 group">
                <div className="relative"><button type="button" onClick={() => setOpen(f)} className="ui-focus block w-full rounded-ui-md overflow-hidden cursor-zoom-in bg-black"><img src={f.thumb} alt={formatTimecode(f.time, fps)} className="w-full aspect-video object-contain" /></button>
                  <button type="button" aria-label={t.actionRemove} title={t.actionRemove} onClick={() => { releaseFrames([f]); setFrames(l => l.filter(x => x !== f)); }} className="ui-focus absolute top-1.5 end-1.5 grid place-items-center w-7 h-7 rounded-full bg-black/60 text-white cursor-pointer sm:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"><X className="w-3.5 h-3.5" /></button></div>
                <figcaption className="flex items-center justify-between text-xs text-ui-muted"><button type="button" onClick={() => seek(f.time)} className="ui-focus tabular-nums cursor-pointer hover:text-ui-text">{formatTimecode(f.time, fps)}</button><button type="button" onClick={() => download(f)} className="ui-focus cursor-pointer text-acc-text font-medium">{ui.download}</button></figcaption>
              </figure>
            ))}
          </div>
          <NextSteps t={t} lang={lang} from="framesnap" steps={[['cropsnap', 'nextCrop'], ['compresssnap', 'nextCompress'], ['backgroundremover', 'nextCutout'], ['meme-bolt', 'nextMeme']]} getResult={async () => (last ? { blob: last.blob, name: frameFilename(base, last, fps) } : null)} />
        </section>
      )}

      {open && (
        <div role="dialog" aria-modal="true" aria-label={formatTimecode(open.time, fps)} className="fixed inset-0 z-[90] bg-black/90 backdrop-blur-xl grid grid-rows-[1fr_auto] p-4" onKeyDown={e => { if (e.key === 'Escape') setOpen(null); }}>
          <ZoomPan labels={{ in: t.zoomIn, out: t.zoomOut, fit: t.zoomReset }} className="min-h-0"><img src={open.url} alt="" draggable={false} className="w-full h-full object-contain" /></ZoomPan>
          <div className="flex justify-center gap-2 pt-3"><Button autoFocus onClick={() => setOpen(null)}>{ui.close}</Button><Button onClick={async () => { (await copyImage(open.blob)) ? toast.success(ui.copied) : toast.error(t.errorClipboard); }}>{ui.copy}</Button><Button variant="primary" onClick={() => download(open)}>{ui.download} {formatBytes(open.bytes, lang)}</Button></div>
        </div>
      )}
    </div>
  );
}
