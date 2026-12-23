import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Brush, Download, Eraser, Eye, ImagePlus, Lasso, Redo2, RefreshCw, Stamp, Undo2 } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Disclosure, DropZone, Menu, MenuItem, NextSteps, Progress, Row, Segmented, Slider, Switch, Toaster, ZoomPan, cx, downloadBlob, formatBytes, toast, useFilePicker, usePersisted, useShortcuts } from '../../components/ui';
import { useHandoffIntake } from '../../lib/useHandoff';
import { ACCEPTED_TYPES, decodeFile } from '../../lib/decodeImage';
import { fill, painted, type Change } from './lib/fill';
import type { Method } from './lib/fill.worker';

type Mode = Method | 'copy';
type Point = { x: number; y: number };
interface Photo { id: number; name: string; mime: string; bitmap: ImageBitmap; width: number; height: number }
const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }, KEEP = 280e6;
const isSize = (v: unknown): v is number => typeof v === 'number' && v >= 1 && v <= 40, isBool = (v: unknown): v is boolean => typeof v === 'boolean';
let seq = 0;

export default function CleanSnap({ lang, t }: ToolProps) {
  const ui = t.ui;
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [mode, setMode] = useState<Mode>('erase');
  const [shape, setShape] = useState<'brush' | 'lasso'>('brush');
  const [size, setSize] = usePersisted('cleansnap:brush', 9, isSize);
  const [instant, setInstant] = usePersisted('cleansnap:instant', true, isBool);
  const [strength, setStrength] = useState(55);
  const [waiting, setWaiting] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const [bare, setBare] = useState(false);
  const [from, setFrom] = useState<Point | null>(null);
  const [past, setPast] = useState<Change[]>([]), [next, setNext] = useState<Change[]>([]);
  const work = useRef<HTMLCanvasElement>(null), over = useRef<HTMLCanvasElement>(null), first = useRef<HTMLCanvasElement>(null), ring = useRef<HTMLDivElement>(null), pin = useRef<HTMLDivElement>(null);
  const last = useRef<Point | null>(null), path = useRef<Point[]>([]), before = useRef<HTMLCanvasElement | null>(null), touched = useRef({ x0: 0, y0: 0, x1: 0, y1: 0 }), offset = useRef<Point | null>(null);
  const stop = useRef<AbortController | null>(null), again = useRef<{ mask: HTMLCanvasElement; method: Method; variant: number } | null>(null), [canRepeat, setCanRepeat] = useState(false);
  const pick = useFilePicker(ACCEPTED_TYPES);
  const k = photo ? Math.min(1, 2000 / Math.max(photo.width, photo.height)) : 1, ow = photo ? Math.round(photo.width * k) : 1, oh = photo ? Math.round(photo.height * k) : 1, radius = (size / 200) * Math.min(ow, oh);

  const open = useCallback(async (f: File) => {
    try { const { bitmap, mime } = await decodeFile(f); stop.current?.abort(); setPhoto(o => { o?.bitmap.close(); return { id: ++seq, name: (f.name || 'photo').replace(/\.[^.]+$/, ''), mime: EXT[mime] ? mime : 'image/jpeg', bitmap, width: bitmap.width, height: bitmap.height }; }); setPast([]); setNext([]); setFrom(null); setWaiting(false); setCanRepeat(false); offset.current = null; } catch { toast.error(t.cantOpen); }
  }, [t]);
  useHandoffIntake(f => void open(f));
  useEffect(() => { if (!photo) return; const c = work.current!, o = over.current!, b = first.current!; c.width = photo.width; c.height = photo.height; c.getContext('2d', { willReadFrequently: true })!.drawImage(photo.bitmap, 0, 0); o.width = b.width = ow; o.height = b.height = oh; b.getContext('2d')!.drawImage(photo.bitmap, 0, 0, ow, oh); }, [photo?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const wipe = () => { over.current?.getContext('2d')!.clearRect(0, 0, ow, oh); setWaiting(false); };
  const remember = (c: Change) => { setPast(l => { const all = [...l, c]; let sum = 0, i = all.length; while (i > 0 && (sum += all[i - 1].w * all[i - 1].h * 8) < KEEP) i--; return all.slice(Math.min(i, all.length - 1)); }); setNext([]); };
  const run = useCallback(async (method: Method, variant = 0) => {
    const c = work.current, o = over.current; if (!c || !o || !painted(o)) return;
    const ctl = new AbortController(); stop.current = ctl; setBusy(0); setWaiting(false);
    const mask = document.createElement('canvas'); mask.width = o.width; mask.height = o.height; mask.getContext('2d')!.drawImage(o, 0, 0);
    try { const r = await fill(c, o, { method, variant, strength, signal: ctl.signal, onProgress: setBusy }); if (r) { remember(r); again.current = { mask, method, variant }; setCanRepeat(method === 'erase'); } } catch (e) { if ((e as Error).name !== 'AbortError') toast.error(ui.failed); }
    wipe(); setBusy(null);
  }, [strength, ui, ow, oh]); // eslint-disable-line react-hooks/exhaustive-deps
  const step = (back: boolean) => { const l = back ? past : next, c = l[l.length - 1]; if (!c || busy !== null) return; work.current!.getContext('2d')!.putImageData(back ? c.before : c.after, c.x, c.y); (back ? setPast : setNext)(x => x.slice(0, -1)); (back ? setNext : setPast)(x => [...x, c]); setCanRepeat(false); };
  const repeat = async () => { const a = again.current, c = past[past.length - 1]; if (!a || !c || busy !== null) return; work.current!.getContext('2d')!.putImageData(c.before, c.x, c.y); setPast(l => l.slice(0, -1)); over.current!.getContext('2d')!.drawImage(a.mask, 0, 0); await run(a.method, a.variant + 1); };

  const at = (e: React.PointerEvent): Point => { const r = over.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * ow, y: ((e.clientY - r.top) / r.height) * oh }; };
  const INK = 'rgb(255,45,85)';
  const mark = (p: Point) => { const g = over.current!.getContext('2d')!, o = last.current ?? p; g.strokeStyle = g.fillStyle = INK; g.lineCap = 'round'; g.lineWidth = radius * 2; g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(p.x + 0.01, p.y); g.stroke(); last.current = p; };
  /** Paints with pixels taken from another place of the picture. */
  const dab = (p: Point) => {
    const src = before.current, off = offset.current; if (!src || !off) return; const g = work.current!.getContext('2d')!, r = radius / k, o = last.current ?? p, n = Math.max(1, Math.ceil(Math.hypot(p.x - o.x, p.y - o.y) / Math.max(1, radius / 3))), tip = document.createElement('canvas'), d = Math.ceil(r * 2); tip.width = tip.height = d; const q = tip.getContext('2d')!;
    for (let i = 1; i <= n; i++) { const x = (o.x + ((p.x - o.x) * i) / n) / k, y = (o.y + ((p.y - o.y) * i) / n) / k, soft = q.createRadialGradient(r, r, r * 0.6, r, r, r); soft.addColorStop(0, '#000'); soft.addColorStop(1, 'transparent'); q.globalCompositeOperation = 'copy'; q.fillStyle = soft; q.fillRect(0, 0, d, d); q.globalCompositeOperation = 'source-in'; q.drawImage(src, x - r + off.x, y - r + off.y, d, d, 0, 0, d, d); g.drawImage(tip, x - r, y - r); const b = touched.current; b.x0 = Math.min(b.x0, x - r); b.y0 = Math.min(b.y0, y - r); b.x1 = Math.max(b.x1, x + r); b.y1 = Math.max(b.y1, y + r); }
    last.current = p;
  };
  const down = (e: React.PointerEvent) => {
    if (busy !== null || e.button > 0) return; const p = at(e); last.current = null;
    if (mode === 'copy') {
      if (e.altKey || !from) { setFrom(p); offset.current = null; return; }
      offset.current ??= { x: (from.x - p.x) / k, y: (from.y - p.y) / k }; const c = work.current!, b = document.createElement('canvas'); b.width = c.width; b.height = c.height; b.getContext('2d')!.drawImage(c, 0, 0); before.current = b; touched.current = { x0: 1e9, y0: 1e9, x1: 0, y1: 0 }; e.currentTarget.setPointerCapture(e.pointerId); dab(p); return;
    }
    e.currentTarget.setPointerCapture(e.pointerId); if (shape === 'brush') mark(p); else path.current = [p];
  };
  const move = (e: React.PointerEvent) => {
    const host = over.current!, r = host.getBoundingClientRect(), z = host.offsetWidth / r.width, X = (e.clientX - r.left) * z, Y = (e.clientY - r.top) * z, d = ((radius * 2) / ow) * host.offsetWidth;
    if (ring.current) ring.current.style.cssText = `width:${d}px;height:${d}px;left:${X}px;top:${Y}px`;
    const p = at(e); if (mode === 'copy' && pin.current && offset.current) { pin.current.style.left = `${((p.x + offset.current.x * k) / ow) * 100}%`; pin.current.style.top = `${((p.y + offset.current.y * k) / oh) * 100}%`; }
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    if (mode === 'copy') dab(p); else if (shape === 'brush') mark(p); else { const g = host.getContext('2d')!, q = path.current[path.current.length - 1]; path.current.push(p); g.strokeStyle = INK; g.lineWidth = Math.max(2, ow / 350); g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(p.x, p.y); g.stroke(); }
  };
  const up = (e: React.PointerEvent) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return; e.currentTarget.releasePointerCapture(e.pointerId); last.current = null;
    if (mode === 'copy') { const b = touched.current, c = work.current!, x = Math.max(0, Math.floor(b.x0)), y = Math.max(0, Math.floor(b.y0)), w = Math.min(c.width, Math.ceil(b.x1)) - x, h = Math.min(c.height, Math.ceil(b.y1)) - y; if (w > 0 && h > 0 && before.current) remember({ x, y, w, h, before: before.current.getContext('2d')!.getImageData(x, y, w, h), after: c.getContext('2d')!.getImageData(x, y, w, h) }); before.current = null; setCanRepeat(false); return; }
    if (shape === 'lasso') { const g = over.current!.getContext('2d')!; if (path.current.length > 2) { g.fillStyle = INK; g.beginPath(); path.current.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.fill(); } path.current = []; }
    if (instant) void run(mode); else setWaiting(true);
  };
  useShortcuts({ 'mod+z': () => step(true), 'shift+mod+z': () => step(false), '[': () => setSize(s => Math.max(1, s - 1)), ']': () => setSize(s => Math.min(40, s + 1)), escape: () => { stop.current?.abort(); wipe(); }, enter: () => { if (waiting && mode !== 'copy') void run(mode); } });

  const encode = (mime: string) => new Promise<{ blob: Blob; name: string }>((ok, no) => { let c = work.current!; if (mime === 'image/jpeg') { const f = document.createElement('canvas'); f.width = c.width; f.height = c.height; const g = f.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, f.width, f.height); g.drawImage(c, 0, 0); c = f; } c.toBlob(b => (b ? ok({ blob: b, name: `${photo!.name}-${t.suffix}.${EXT[mime]}` }) : no(new Error('encode'))), mime, 0.94); });
  const save = async (mime: string) => { try { const f = await encode(mime); downloadBlob(f.blob, f.name); toast.success(`${f.name}, ${formatBytes(f.blob.size, lang)}`); } catch { toast.error(ui.failed); } };

  if (!photo) return <><Toaster closeLabel={ui.close} /><DropZone accept={ACCEPTED_TYPES} acceptPaste onFiles={f => void open(f[0])} icon={<Eraser />} title={t.dropTitle} hint={t.dropHint} buttonLabel={ui.chooseFile} dropLabel={ui.dropNow} className="min-h-[24rem]" /></>;
  const lasso = shape === 'lasso' && mode !== 'copy';
  return (
    <DropZone accept={ACCEPTED_TYPES} acceptPaste onFiles={f => void open(f[0])} dropLabel={ui.dropNow} className="border-0! bg-transparent! p-0! rounded-none! cursor-default block! text-start">
      <Toaster closeLabel={ui.close} />
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Segmented label={t.whatToDo} value={mode} onChange={m => { setMode(m); wipe(); }} options={(['erase', 'blur', 'pixels', 'copy'] as const).map(value => ({ value, label: t[`mode_${value}`] }))} />
        </div>
        <p className="text-center text-ui-muted text-[15px]">{mode === 'copy' ? (from ? t.copyPaint : t.copyFrom) : t[`hint_${mode}`]}</p>
        <div className="relative">
          <ZoomPan pan={false} resetKey={photo.id} labels={{ in: t.zoomIn, out: t.zoomOut, fit: t.zoomFit }} className="rounded-[1.75rem] ui-checker shadow-ui-card">
            <div className="grid place-items-center p-3"><div className="relative group">
              <canvas ref={work} role="img" aria-label={photo.name} className="block max-w-full max-h-[64vh]" />
              <canvas ref={first} aria-hidden="true" className={cx('absolute inset-0 w-full h-full pointer-events-none', !bare && 'opacity-0')} />
              <canvas ref={over} aria-label={t.paintHere} className={cx('absolute inset-0 w-full h-full touch-none opacity-55', lasso ? 'cursor-crosshair' : 'cursor-none', busy !== null && 'animate-pulse')} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
              {!lasso && <div ref={ring} aria-hidden="true" className="absolute rounded-full -translate-x-1/2 -translate-y-1/2 pointer-events-none border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,.6)] opacity-0 group-hover:opacity-100" />}
              {mode === 'copy' && from && <div ref={pin} aria-hidden="true" className="absolute w-6 h-6 -translate-x-1/2 -translate-y-1/2 pointer-events-none rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,.6)] before:absolute before:inset-x-0 before:top-1/2 before:h-px before:bg-white after:absolute after:inset-y-0 after:left-1/2 after:w-px after:bg-white" style={{ left: `${(from.x / ow) * 100}%`, top: `${(from.y / oh) * 100}%` }} />}
            </div></div>
          </ZoomPan>
          {busy !== null && <div className="absolute inset-x-0 bottom-4 mx-auto w-72 max-w-[calc(100%-2rem)] rounded-ui-lg bg-ui-surface shadow-ui-pop p-3 flex items-center gap-3"><div className="flex-1"><Progress label={ui.working} value={busy * 100} /></div><Button size="sm" onClick={() => stop.current?.abort()}>{t.stop}</Button></div>}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-3 rounded-[1.75rem] bg-ui-surface shadow-ui-card p-3 sm:w-fit mx-auto">
          {mode !== 'copy' && <Segmented label={t.shape} value={shape} onChange={setShape} options={[{ value: 'brush', ariaLabel: t.brush, label: <Brush className="w-4 h-4" /> }, { value: 'lasso', ariaLabel: t.lasso, label: <Lasso className="w-4 h-4" /> }]} />}
          {mode === 'copy' && <Button size="sm" icon={<Stamp />} onClick={() => { setFrom(null); offset.current = null; }}>{t.newSource}</Button>}
          {!lasso && <label className="flex items-center gap-3 text-sm text-ui-muted">{t.brushSize}<Slider label={t.brushSize} min={1} max={40} value={size} onChange={setSize} className="w-28" /></label>}
          <span className="flex gap-0.5"><Button size="icon-sm" variant="ghost" aria-label={ui.undo} title={ui.undo} disabled={!past.length || busy !== null} icon={<Undo2 />} onClick={() => step(true)} /><Button size="icon-sm" variant="ghost" aria-label={ui.redo} title={ui.redo} disabled={!next.length || busy !== null} icon={<Redo2 />} onClick={() => step(false)} /><Button size="icon-sm" variant="ghost" aria-label={t.holdOriginal} title={t.holdOriginal} icon={<Eye />} onPointerDown={() => setBare(true)} onPointerUp={() => setBare(false)} onPointerLeave={() => setBare(false)} /></span>
          {canRepeat && <Button size="sm" icon={<RefreshCw />} disabled={busy !== null} onClick={() => void repeat()}>{t.another}</Button>}
          {waiting && mode !== 'copy' && <Button size="sm" variant="primary" onClick={() => void run(mode)}>{t[`do_${mode}`]}</Button>}
          <Menu trigger={p => <Button {...p} variant={waiting ? 'secondary' : 'primary'} size="sm" icon={<Download />} disabled={busy !== null}>{ui.download}</Button>}>{[photo.mime, ...Object.keys(EXT).filter(m => m !== photo.mime)].map(m => <MenuItem key={m} onClick={() => void save(m)}>{EXT[m].toUpperCase()}</MenuItem>)}</Menu>
        </div>
        <div className="max-w-xl mx-auto w-full"><Disclosure title={t.options}><div className="divide-y divide-ui-border"><Row label={t.instant} hint={t.instantHint}><Switch label={t.instant} checked={instant} onChange={setInstant} /></Row>{(mode === 'blur' || mode === 'pixels') && <Row stack label={t.strength} value={`${strength} %`}><Slider label={t.strength} min={10} max={100} value={strength} onChange={setStrength} /></Row>}<Row label={`${photo.width} × ${photo.height} px`}><Button size="sm" icon={<ImagePlus />} onClick={async () => { const f = (await pick())[0]; if (f) void open(f); }}>{t.otherPhoto}</Button></Row></div></Disclosure></div>
        {past.length > 0 && <div className="flex justify-center"><NextSteps t={t} lang={lang} from="cleansnap" steps={[['cropsnap', 'nextCrop'], ['compresssnap', 'nextCompress'], ['formatflow', 'nextFormat']]} getResult={() => encode(photo.mime)} /></div>}
      </div>
    </DropZone>
  );
}
