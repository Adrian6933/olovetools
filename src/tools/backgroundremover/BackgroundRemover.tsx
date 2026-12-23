import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, Download, ImagePlus, Plus, Sparkles, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Chip, ColorInput, DropZone, Group, NextSteps, Progress, Row, Segmented, Slider, Toaster, cx, downloadBlob, formatBytes, toast, useDebounced, useFilePicker, usePersisted } from '../../components/ui';
import { useHandoffIntake } from '../../lib/useHandoff';
import { MODEL_SIZE_MB, computeMask, type ProgressStep, type Quality } from './lib/engine';
import { PLAIN, canvasOf, cutout, drawScene, openSource, place, type Backdrop, type Cut, type Frame, type Scene, type Source } from './lib/scene';
import { Retouch } from './components/Retouch';

interface Photo { id: number; file: File; name: string; url: string; state: 'wait' | 'work' | 'done' | 'error'; mask?: Uint8ClampedArray; ai?: Uint8ClampedArray; width?: number; height?: number }
const ACCEPT = 'image/*,.heic,.heif,.avif';
const COLORS = ['#ffffff', '#d1d1d6', '#1c1c1e', '#ffd60a', '#ff453a', '#ff9f0a', '#30d158', '#0a84ff', '#bf5af2'];
const GRADIENTS: Array<[string, string]> = [['#a8c0ff', '#3f2b96'], ['#ffd8a8', '#e8590c'], ['#d3f9d8', '#2b8a3e'], ['#ffdeeb', '#c2255c'], ['#e9ecef', '#495057'], ['#99e9f2', '#0b7285']];
const FRAMES: Array<[Frame, string]> = [['original', 'frameOriginal'], ['trim', 'frameTrim'], ['1:1', 'frameSquare'], ['4:5', '4:5'], ['9:16', '9:16'], ['16:9', '16:9'], ['35:45', 'frameId']];
const FORMATS = { png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg' } as const;
type Format = keyof typeof FORMATS;
let seq = 0;

export default function BackgroundRemover({ lang, t }: ToolProps) {
  const ui = t.ui;
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [current, setCurrent] = useState(0);
  const [tab, setTab] = useState<'look' | 'retouch'>('look');
  const [quality, setQuality] = usePersisted<Quality>('bgremover:quality', 'balanced', (v): v is Quality => ['fast', 'balanced', 'max'].includes(v as string));
  const [scene, setScene] = useState<Scene>(PLAIN);
  const [format, setFormat] = useState<Format>('png');
  const [step, setStep] = useState<{ step: ProgressStep; pct: number } | null>(null);
  const [src, setSrc] = useState<Source | null>(null);
  const [cut, setCut] = useState<Cut | null>(null);
  const [before, setBefore] = useState(false);
  const stage = useRef<HTMLCanvasElement>(null), drag = useRef<{ x: number; y: number; dx: number; dy: number } | null>(null), list = useRef(photos), running = useRef(false); list.current = photos;
  const pick = useFilePicker(ACCEPT, true), pickBack = useFilePicker('image/*');
  const photo = photos[Math.min(current, photos.length - 1)];
  const edges = useDebounced(`${scene.soft}|${scene.edge}`, 120);
  const patch = (id: number, p: Partial<Photo>) => setPhotos(l => l.map(x => (x.id === id ? { ...x, ...p } : x)));

  const work = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    for (let p = list.current.find(x => x.state === 'wait'); p; p = list.current.find(x => x.state === 'wait')) {
      const job = p;
      patch(job.id, { state: 'work' }); list.current = list.current.map(x => (x.id === job.id ? { ...x, state: 'work' } : x));
      try {
        const s = await openSource(job.file), png = await new Promise<Blob>((ok, no) => s.canvas.toBlob(b => (b ? ok(b) : no(new Error('encode'))), 'image/png'));
        const r = await computeMask(png, quality, (st, pct) => setStep({ step: st, pct }));
        patch(job.id, { state: 'done', mask: r.mask, ai: r.mask, width: r.width, height: r.height });
      } catch { patch(job.id, { state: 'error' }); }
      setStep(null);
      await new Promise(r => setTimeout(r, 30));
    }
    running.current = false;
  }, [quality]);
  useEffect(() => { if (photos.some(p => p.state === 'wait')) void work(); }, [photos, work]);

  const add = useCallback(async (files: File[]) => {
    const fresh: Photo[] = [];
    for (let f of files) {
      if (/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name)) { try { const { default: heic } = await import('heic2any'), b = await heic({ blob: f, toType: 'image/jpeg', quality: 0.95 }); f = new File([Array.isArray(b) ? b[0] : b], f.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' }); } catch { toast.error(`${f.name}: ${t.statusError}`); continue; } }
      if (!f.type.startsWith('image/')) continue;
      fresh.push({ id: ++seq, file: f, name: (f.name || 'photo').replace(/\.[^.]+$/, ''), url: URL.createObjectURL(f), state: 'wait' });
    }
    if (fresh.length) setPhotos(l => { if (!l.length) setCurrent(0); return [...l, ...fresh]; });
  }, [t]);
  useHandoffIntake((f, _s, more) => void add([f, ...more]));

  useEffect(() => { let on = true; setSrc(null); setCut(null); if (photo?.state === 'done') void openSource(photo.file, { width: photo.width!, height: photo.height! }).then(s => { if (on) setSrc(s); }); return () => { on = false; }; }, [photo?.id, photo?.state]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (src && photo?.mask && tab === 'look') setCut(cutout(src, photo.mask, scene.soft, scene.edge)); }, [src, photo?.mask, edges, tab]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const c = stage.current; if (!c || !src || !cut) return; const id = requestAnimationFrame(() => { if (before) { c.width = src.width; c.height = src.height; c.getContext('2d')!.drawImage(src.canvas, 0, 0); } else drawScene(c, src, cut, scene); }); return () => cancelAnimationFrame(id); }, [src, cut, scene, before, tab]);

  const put = (p: Partial<Scene>) => setScene(s => ({ ...s, ...p }));
  const encode = async (p: Photo): Promise<{ blob: Blob; name: string }> => {
    const s = p.id === photo.id && src ? src : await openSource(p.file, { width: p.width!, height: p.height! }), [c] = canvasOf(1, 1);
    drawScene(c, s, cutout(s, p.mask!, scene.soft, scene.edge), scene, format === 'jpg');
    const blob = await new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('encode'))), FORMATS[format], 0.93));
    return { blob, name: `${p.name}-${t.fileSuffix}.${format}` };
  };
  const save = async () => { const r = await encode(photo); downloadBlob(r.blob, r.name); toast.success(`${r.name}, ${formatBytes(r.blob.size, lang)}`); };
  const saveAll = async () => { const { default: JSZip } = await import('jszip'), z = new JSZip(); for (const [i, p] of photos.filter(x => x.state === 'done').entries()) { const r = await encode(p); z.file(z.file(r.name) ? `${i + 1}-${r.name}` : r.name, r.blob); } downloadBlob(await z.generateAsync({ type: 'blob' }), 'cutouts.zip'); };
  const copy = async () => { try { const [c] = canvasOf(1, 1); drawScene(c, src!, cutout(src!, photo.mask!, scene.soft, scene.edge), scene); await navigator.clipboard.write([new ClipboardItem({ 'image/png': new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('encode'))), 'image/png')) })]); toast.success(ui.copied); } catch { toast.error(ui.failed); } };
  const same = (b: Backdrop) => b.kind === scene.back.kind && ('value' in b ? JSON.stringify(b.value) === JSON.stringify((scene.back as { value: unknown }).value) : true);
  const swatch = (key: string, b: Backdrop, style: React.CSSProperties, label: string, child?: React.ReactNode) => <button key={key} type="button" aria-label={label} title={label} aria-pressed={same(b)} onClick={() => put({ back: b })} className={cx('ui-focus aspect-square rounded-full cursor-pointer grid place-items-center overflow-hidden shadow-[inset_0_0_0_1px_rgba(128,128,128,.35)]', same(b) && 'ring-2 ring-acc ring-offset-2 ring-offset-ui-surface')} style={style}>{child}</button>;

  if (!photo) return (
    <><Toaster closeLabel={ui.close} />
      <DropZone accept={ACCEPT} multiple acceptPaste onFiles={f => void add(f)} icon={<Sparkles />} title={t.dropTitle} hint={t.dropHint} buttonLabel={ui.chooseFiles} dropLabel={ui.dropNow} className="min-h-[24rem]" />
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-sm text-ui-muted">{t.qualityLabel}<Segmented label={t.qualityLabel} value={quality} onChange={setQuality} options={(['fast', 'balanced', 'max'] as const).map(q => ({ value: q, label: t[`quality${q[0].toUpperCase()}${q.slice(1)}`] }))} /><span>{t.modelNote.replace('{n}', String(MODEL_SIZE_MB[quality]))}</span></div>
    </>
  );
  const done = photos.filter(p => p.state === 'done').length, ready = photo.state === 'done' && src;
  return (
    <DropZone accept={ACCEPT} multiple acceptPaste onFiles={f => void add(f)} dropLabel={ui.dropNow} className="border-0! bg-transparent! p-0! rounded-none! cursor-default block! text-start">
      <Toaster closeLabel={ui.close} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem] items-start">
        <div className="min-w-0 space-y-3">
          <div className="flex items-center gap-2"><Segmented label={t.title} value={tab} onChange={setTab} options={[{ value: 'look', label: t.tabLook, disabled: !ready }, { value: 'retouch', label: t.retouch, disabled: !ready }]} />
            {ready && tab === 'look' && <Button size="sm" variant="ghost" className="ms-auto" onPointerDown={() => setBefore(true)} onPointerUp={() => setBefore(false)} onPointerLeave={() => setBefore(false)}>{t.holdOriginal}</Button>}</div>
          {ready && tab === 'retouch' && photo.mask ? <Retouch src={src} mask={photo.mask} onCommit={m => patch(photo.id, { mask: m })} t={t} /> : (
            <div className="relative rounded-ui-xl ui-checker shadow-ui-card p-3 grid place-items-center min-h-72 overflow-hidden">
              {ready ? <canvas ref={stage} role="img" aria-label={photo.name} className="max-w-full max-h-[66vh] cursor-move touch-none"
                onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, dx: scene.dx, dy: scene.dy }; }}
                onPointerMove={e => { const d = drag.current; if (!d) return; const r = e.currentTarget.getBoundingClientRect(); put({ dx: d.dx + ((e.clientX - d.x) / r.width) * 100, dy: d.dy + ((e.clientY - d.y) / r.height) * 100 }); }}
                onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} /> : <>
                <img src={photo.url} alt="" className={cx('max-w-full max-h-[66vh] rounded-ui-sm', photo.state !== 'error' && 'animate-pulse')} />
                <div role="status" className="absolute inset-x-6 bottom-6 mx-auto max-w-sm rounded-ui-lg bg-ui-raised/90 backdrop-blur-xl shadow-ui-pop p-4 space-y-3 text-center">
                  {photo.state === 'error' ? <><p className="text-[15px]">{t.statusError}</p><Button size="sm" variant="primary" onClick={() => patch(photo.id, { state: 'wait' })}>{t.retryBtn}</Button></> : <><p className="text-[15px] font-medium">{step?.step === 'downloading' ? t.gettingModel.replace('{n}', String(MODEL_SIZE_MB[quality])) : step?.step === 'refining' ? t.statusRefining : t.statusProcessing}</p><Progress label={ui.working} value={step?.pct || undefined} /></>}
                </div></>}
            </div>
          )}
          <div className="flex gap-2 overflow-x-auto p-1 -m-1">
            {photos.map((p, i) => <div key={p.id} className="relative shrink-0 group"><button type="button" aria-label={p.name} aria-pressed={p === photo} onClick={() => { setCurrent(i); setTab('look'); }} className={cx('ui-focus block w-20 h-16 rounded-xl overflow-hidden bg-ui-fill cursor-pointer', p === photo && 'ring-2 ring-acc', p.state !== 'done' && 'opacity-60')}><img src={p.url} alt="" className="w-full h-full object-cover" /></button>
              <button type="button" aria-label={`${ui.remove}: ${p.name}`} onClick={() => { URL.revokeObjectURL(p.url); setPhotos(l => l.filter(x => x !== p)); setCurrent(c => Math.max(0, c >= i && c ? c - 1 : c)); }} className="ui-focus absolute top-1 end-1 grid place-items-center w-6 h-6 rounded-full bg-black/60 text-white cursor-pointer sm:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"><X className="w-3 h-3" /></button></div>)}
            <button type="button" aria-label={ui.addMore} title={ui.addMore} onClick={async () => void add(await pick())} className="ui-focus shrink-0 grid place-items-center w-20 h-16 rounded-xl border border-dashed border-ui-border-strong text-ui-muted cursor-pointer hover:text-ui-text"><Plus className="w-5 h-5" /></button>
          </div>
        </div>
        <aside className={cx('space-y-4 transition-opacity', !ready && 'opacity-40 pointer-events-none')} aria-busy={!ready}>
          <Group><div className="p-4 space-y-3">
            <Button fill variant="primary" icon={<Download />} onClick={() => void save()}>{ui.download}</Button>
            <div className="flex gap-2"><Segmented fill className="flex-1" label={ui.format} value={format} onChange={setFormat} options={[{ value: 'png', label: 'PNG' }, { value: 'webp', label: 'WebP' }, { value: 'jpg', label: 'JPG' }]} /><Button size="icon-sm" aria-label={ui.copy} title={ui.copy} icon={<Copy />} onClick={() => void copy()} /></div>
            {done > 1 && <Button fill variant="ghost" onClick={() => void saveAll()}>{ui.downloadZip} ({done})</Button>}
            {src && cut && <p className="text-center text-xs text-ui-muted tabular-nums">{place(src, cut.bounds, scene).width} × {place(src, cut.bounds, scene).height} px</p>}
          </div></Group>
          {tab === 'look' && <>
            <Group title={t.bgLabel}><div className="p-4 grid grid-cols-6 gap-2.5">
              {swatch('none', { kind: 'none' }, {}, t.bgTransparent, <span className="ui-checker w-full h-full" />)}
              {swatch('blur', { kind: 'blur' }, src ? { backgroundImage: `url(${photo.url})`, backgroundSize: '260%', backgroundPosition: 'center' } : {}, t.bgBlurLabel, <span className="w-full h-full backdrop-blur-sm" />)}
              <button type="button" aria-label={t.bgImageLabel} title={t.bgImageLabel} aria-pressed={scene.back.kind === 'image'} onClick={async () => { const f = (await pickBack())[0]; if (f) put({ back: { kind: 'image', value: await createImageBitmap(f) } }); }} className={cx('ui-focus aspect-square rounded-full cursor-pointer grid place-items-center bg-ui-fill text-ui-muted', scene.back.kind === 'image' && 'ring-2 ring-acc')}><ImagePlus className="w-4 h-4" /></button>
              {COLORS.map(c => swatch(c, { kind: 'color', value: c }, { background: c }, c))}
              {GRADIENTS.map(g => swatch(g.join(), { kind: 'gradient', value: g }, { background: `linear-gradient(155deg,${g.join()})` }, `${t.bgGradientLabel} ${g[0]}`))}
            </div><Row label={t.bgCustom}><ColorInput label={t.bgCustom} value={scene.back.kind === 'color' ? scene.back.value : '#ffffff'} onChange={value => put({ back: { kind: 'color', value } })} /></Row></Group>
            <Group title={t.frameTitle}><div className="p-4 flex flex-wrap gap-1.5">{FRAMES.map(([f, l]) => <Chip key={f} active={scene.frame === f} onClick={() => put({ frame: f, dx: 0, dy: 0, scale: 100, ...(f === '35:45' && scene.back.kind === 'none' ? { back: { kind: 'color', value: '#ffffff' } } : {}) })}>{t[l] ?? l}</Chip>)}</div>
              <Row stack label={t.subjectSize} value={`${scene.scale} %`}><Slider label={t.subjectSize} min={30} max={200} value={scene.scale} onChange={scale => put({ scale })} /></Row></Group>
            <Group>
              <Row stack label={t.shadowLabel}><Slider label={t.shadowLabel} min={0} max={100} value={scene.shadow} onChange={shadow => put({ shadow })} /></Row>
              <Row stack label={t.sticker} value={scene.outline > 0 && <ColorInput label={t.sticker} value={scene.outlineColor} onChange={outlineColor => put({ outlineColor })} />}><Slider label={t.sticker} min={0} max={40} value={scene.outline} onChange={outline => put({ outline })} /></Row>
              <Row stack label={t.featherLabel}><Slider label={t.featherLabel} min={0} max={12} value={scene.soft} onChange={soft => put({ soft })} /></Row>
              <Row stack label={t.edgeShiftLabel} value={scene.edge || undefined}><Slider label={t.edgeShiftLabel} min={-8} max={8} value={scene.edge} onChange={edge => put({ edge })} /></Row>
            </Group>
          </>}
          {tab === 'retouch' && photo.mask !== photo.ai && <Button fill onClick={() => patch(photo.id, { mask: photo.ai })}>{t.resetEditsBtn}</Button>}
        </aside>
      </div>
      {ready && <div className="mt-6"><NextSteps t={t} lang={lang} from="backgroundremover" steps={[['compresssnap', 'nextCompress'], ['cropsnap', 'nextCrop'], ['watermark-snap', 'nextWatermark'], ['meme-bolt', 'nextMeme']]} getResult={() => encode(photo)} /></div>}
    </DropZone>
  );
}
