import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Download, Plus, Shapes, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, ColorInput, DropZone, Group, NextSteps, Progress, Row, Segmented, Select, Slider, Switch, Toaster, cx, downloadBlob, formatBytes, toast, useDebounced, useFilePicker, usePersisted } from '../../components/ui';
import { useHandoffIntake } from '../../lib/useHandoff';
import { ACCEPTED_TYPES, decodeFile, isSupportedImage } from '../../lib/decodeImage';
import { imagesToPdf } from '../../lib/pdfPages';
import { useBatch } from '../../lib/useBatch';
import { WorkerPool } from '../../lib/workerPool';
import type { Job } from './lib/convert.worker';
import type { EncodeOutcome } from './lib/encode';
import { finishContainer } from './lib/finish';
import { formatInfo, probeFormats } from './lib/formats';
import { DEFAULT_SETTINGS, type OutputId, type Settings } from './lib/types';

interface Prefs { format: OutputId; quality: number; edge: number; background: string; colors: number; onePdf: boolean; paper: 'fit' | 'a4' | 'letter' }
interface Item { id: number; file: File; name: string; from: string; thumb: string; size: string }
interface Result { blob: Blob; url: string; width: number; height: number }

const START: Prefs = { format: 'image/jpeg', quality: 88, edge: 0, background: '#ffffff', colors: 16, onePdf: false, paper: 'fit' };
const TARGETS: OutputId[] = ['image/jpeg', 'image/png', 'image/webp', 'pdf', 'svg', 'image/avif', 'gif', 'ico', 'tiff', 'bmp'];
const LOSSY: OutputId[] = ['image/jpeg', 'image/webp', 'image/avif', 'pdf'];
const FLAT: OutputId[] = ['image/jpeg', 'pdf', 'bmp'];
const PAPER = { a4: { width: 595, height: 842, margin: 24 }, letter: { width: 612, height: 792, margin: 24 } };
const isPrefs = (v: unknown): v is Prefs => { const p = v as Prefs; return !!p && TARGETS.includes(p.format) && p.quality >= 1 && p.quality <= 100 && p.edge >= 0 && ['fit', 'a4', 'letter'].includes(p.paper) && p.colors >= 2; };
const settingsOf = (p: Prefs): Settings => { const edge = p.format === 'svg' ? Math.min(p.edge || 1000, 2000) : p.edge; return { ...DEFAULT_SETTINGS, format: p.format, quality: p.quality, resizeMode: edge ? 'longEdge' : 'none', longEdge: edge || 1920, background: p.background, measureQuality: false }; };
const typeOf = (f: File) => { const ext = f.name.match(/\.(\w{2,5})$/)?.[1] ?? f.type.split('/')[1] ?? ''; return ext.toUpperCase().replace('JPEG', 'JPG').replace('SVG+XML', 'SVG'); };
let seq = 0;

export default function FormatFlow({ lang, t }: ToolProps) {
  const ui = t.ui;
  const [items, setItems] = useState<Item[]>([]);
  const [prefs, setPrefs] = usePersisted<Prefs>('formatflow:v2', START, isPrefs);
  const [blocked, setBlocked] = useState<OutputId[]>([]);
  const [look, setLook] = useState<number | null>(null);
  const [joining, setJoining] = useState(false);
  const pool = useRef<WorkerPool<Job, EncodeOutcome> | null>(null), pick = useFilePicker(ACCEPTED_TYPES, true);
  const put = (p: Partial<Prefs>) => setPrefs(o => ({ ...o, ...p }));
  const settled = useDebounced(prefs, 180), { format } = settled;
  const key = [format, LOSSY.includes(format) && settled.quality, settled.edge, FLAT.includes(format) && settled.background, format === 'svg' && settled.colors].join('|');

  useEffect(() => {
    void probeFormats().then(l => setBlocked(l.filter(f => !f.available).map(f => f.id)));
    const to = new URLSearchParams(location.search).get('to')?.toLowerCase(), hit = TARGETS.find(f => formatInfo(f).ext === (to === 'jpeg' ? 'jpg' : to)); if (hit) put({ format: hit });
    return () => { pool.current?.dispose(); pool.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (blocked.includes(prefs.format)) put({ format: 'image/webp' }); }, [blocked, prefs.format]); // eslint-disable-line react-hooks/exhaustive-deps

  const { done, pending } = useBatch<Result>(items.map(i => ({ id: i.id, key })), async (id, still) => {
    const item = items.find(i => i.id === id)!, p = settled;
    pool.current ??= new WorkerPool<Job, EncodeOutcome>(() => new Worker(new URL('./lib/convert.worker.ts', import.meta.url), { type: 'module' }));
    const r = await pool.current.run(async () => {
      if (!still()) return null;
      const { bitmap } = await decodeFile(item.file, p.edge || 1024);
      if (!item.thumb) { const k = Math.min(1, 160 / Math.min(bitmap.width, bitmap.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bitmap.width * k)); c.height = Math.max(1, Math.round(bitmap.height * k)); c.getContext('2d')!.drawImage(bitmap, 0, 0, c.width, c.height); const thumb = c.toDataURL('image/webp', 0.8), size = `${bitmap.width} × ${bitmap.height}`; setItems(l => l.map(x => (x.id === id ? { ...x, thumb, size } : x))); }
      return { job: { bitmap, settings: settingsOf(p) }, transfer: [bitmap] };
    });
    if (!r || !still()) return null;
    const blob = await finishContainer(p.format, r, p.colors);
    return { blob, url: URL.createObjectURL(blob), width: r.width, height: r.height };
  }, r => URL.revokeObjectURL(r.url));

  const add = useCallback((files: File[]) => {
    const good = files.filter(isSupportedImage);
    if (good.length < files.length) toast.error(t.notImages.replace('{n}', String(files.length - good.length)));
    setItems(l => [...l, ...good.map(file => ({ id: ++seq, file, name: (file.name || 'image').replace(/\.[^.]+$/, ''), from: typeOf(file), thumb: '', size: '' }))]);
  }, [t]);
  useHandoffIntake((f, _s, more) => add([f, ...more]));

  const ext = formatInfo(format).ext, ready = items.filter(i => done.get(i.id)?.value && !done.get(i.id)?.failed && done.get(i.id)?.key === key), joined = format === 'pdf' && prefs.onePdf && items.length > 1;
  const save = async () => {
    if (joined || (format === 'pdf' && prefs.paper !== 'fit')) {
      setJoining(true);
      try {
        const paper = prefs.paper === 'fit' ? undefined : PAPER[prefs.paper], pages: Blob[] = [];
        for (const i of ready) { const r = await pool.current!.run(async () => { const { bitmap } = await decodeFile(i.file, prefs.edge || 1024); return { job: { bitmap, settings: settingsOf(prefs) }, transfer: [bitmap] }; }); pages.push(r!.blob); }
        if (joined || pages.length === 1) downloadBlob(await imagesToPdf(pages, paper), `${joined ? 'images' : ready[0].name}.pdf`);
        else { const { default: JSZip } = await import('jszip'), z = new JSZip(); for (const [n, b] of pages.entries()) z.file(`${n + 1}-${ready[n].name}.pdf`, await imagesToPdf([b], paper)); downloadBlob(await z.generateAsync({ type: 'blob' }), 'pdf.zip'); }
      } catch { toast.error(ui.failed); }
      setJoining(false); return;
    }
    if (ready.length === 1) return downloadBlob(done.get(ready[0].id)!.value!.blob, `${ready[0].name}.${ext}`);
    const { default: JSZip } = await import('jszip'), z = new JSZip();
    for (const [n, i] of ready.entries()) { const name = `${i.name}.${ext}`; z.file(z.file(name) ? `${n + 1}-${name}` : name, done.get(i.id)!.value!.blob); }
    downloadBlob(await z.generateAsync({ type: 'blob' }), `${ext}.zip`);
  };
  const looked = look !== null ? done.get(look)?.value : undefined;

  const tiles = (
    <div role="radiogroup" aria-label={t.convertTo} className={cx('grid sm:grid-cols-5 gap-2', items.length ? 'grid-cols-5 max-sm:gap-1' : 'grid-cols-2')}>
      {TARGETS.map(f => { const on = prefs.format === f, off = blocked.includes(f), e = formatInfo(f).ext; return (
        <button key={f} type="button" role="radio" aria-checked={on} disabled={off} title={off ? t.notHere : undefined} onClick={() => put({ format: f })}
          className={cx('ui-focus rounded-2xl py-3.5 cursor-pointer sm:text-start sm:px-4', items.length ? 'max-sm:text-center max-sm:px-1' : 'text-start px-4', ' transition-colors disabled:opacity-35 disabled:cursor-not-allowed', on ? 'bg-acc text-acc-ink' : 'bg-ui-surface shadow-ui-card hover:bg-ui-fill')}>
          <span className={cx('block font-semibold tracking-tight sm:text-xl', !items.length && 'text-xl')}>{formatInfo(f).label.replace('WEBP', 'WebP')}</span><span className={cx('text-[13px] leading-snug mt-0.5', items.length ? 'hidden sm:block' : 'block', on ? 'opacity-85' : 'text-ui-muted')}>{t[`why_${e}`]}</span>
        </button>); })}
    </div>
  );
  return (
    <DropZone accept={ACCEPTED_TYPES} multiple acceptPaste windowDrop onFiles={add} dropLabel={ui.dropNow} className="border-0! bg-transparent! p-0! rounded-none! cursor-default block! text-start">
      <Toaster closeLabel={ui.close} />
      <h2 className="mb-3 px-1 text-[15px] font-medium text-ui-muted">{t.convertTo}</h2>
      {tiles}
      {!items.length ? (
        <button type="button" onClick={async () => add(await pick())} className="ui-focus mt-5 w-full min-h-60 rounded-[1.75rem] border-2 border-dashed border-ui-border-strong grid place-items-center p-8 text-center cursor-pointer hover:border-acc hover:bg-acc-soft transition-colors">
          <span><Shapes className="w-9 h-9 mx-auto text-acc-text" strokeWidth={1.5} /><span className="block mt-4 text-xl font-semibold">{t.dropTitle}</span><span className="block mt-1.5 text-[15px] text-ui-muted max-w-md text-balance">{t.dropHint}</span></span>
        </button>
      ) : (
        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem] items-start">
          <ul className="rounded-ui-xl bg-ui-surface shadow-ui-card divide-y divide-ui-border overflow-hidden">
            {items.map(i => { const e = done.get(i.id), r = e?.value, fresh = r && e.key === key; return (
              <li key={i.id} className="flex items-center gap-3 sm:gap-4 p-3">
                <button type="button" aria-label={`${t.preview}: ${i.name}`} disabled={!fresh || ['pdf', 'tiff'].includes(format)} onClick={() => setLook(l => (l === i.id ? null : i.id))} className="ui-focus w-14 h-14 rounded-xl overflow-hidden bg-ui-fill shrink-0 ui-checker cursor-zoom-in disabled:cursor-default">{i.thumb && <img src={i.thumb} alt="" className="w-full h-full object-cover" />}</button>
                <div className="min-w-0 flex-1"><p className="truncate text-[15px] font-medium">{i.name}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[13px] text-ui-muted tabular-nums"><span>{i.from} {formatBytes(i.file.size, lang)}</span><ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" /><span className="text-ui-text font-medium">{ext.toUpperCase()} {fresh ? formatBytes(r.blob.size, lang) : '…'}</span></p></div>
                {e?.failed && e.key === key ? <span className="text-sm text-ui-danger">{t.failedOne}</span> : fresh ? <Button size="icon-sm" aria-label={`${ui.download}: ${i.name}.${ext}`} title={ui.download} icon={<Download />} onClick={() => downloadBlob(r.blob, `${i.name}.${ext}`)} /> : <span className="w-16"><Progress label={ui.working} /></span>}
                <Button size="icon-sm" variant="ghost" aria-label={`${ui.remove}: ${i.name}`} title={ui.remove} icon={<X />} onClick={() => setItems(l => l.filter(x => x !== i))} />
              </li>); })}
            {looked && <li className="p-3 ui-checker grid place-items-center"><img src={looked.url} alt={t.preview} className="max-h-[60vh] max-w-full" /></li>}
            <li><button type="button" onClick={async () => add(await pick())} className="ui-focus w-full flex items-center gap-3 p-4 text-[15px] text-ui-muted cursor-pointer hover:text-ui-text"><Plus className="w-5 h-5" />{ui.addMore}</button></li>
          </ul>
          <aside className="space-y-4 lg:sticky lg:top-6">
            <Button fill variant="primary" icon={<Download />} disabled={!ready.length || !!pending || joining} onClick={() => void save()}>{joining ? ui.working : joined ? t.downloadPdf : items.length > 1 ? `${ui.downloadAll} (${ready.length})` : ui.download}</Button>
            <Group>
              {LOSSY.includes(prefs.format) && <Row stack label={t.quality} value={prefs.quality}><Slider label={t.quality} min={20} max={100} value={prefs.quality} onChange={quality => put({ quality })} /></Row>}
              {prefs.format === 'svg' && <Row stack label={t.colors} value={prefs.colors} hint={t.svgHint}><Slider label={t.colors} min={2} max={48} value={prefs.colors} onChange={colors => put({ colors })} /></Row>}
              {prefs.format === 'pdf' && <><Row label={t.onePdf}><Switch label={t.onePdf} checked={prefs.onePdf} onChange={onePdf => put({ onePdf })} /></Row><Row stack label={t.paper}><Segmented fill label={t.paper} value={prefs.paper} onChange={paper => put({ paper })} options={[{ value: 'fit', label: t.paperFit }, { value: 'a4', label: 'A4' }, { value: 'letter', label: 'Letter' }]} /></Row></>}
              {prefs.format !== 'ico' && <Row label={t.maxSide}><Select label={t.maxSide} value={String(prefs.edge)} onChange={v => put({ edge: Number(v) })} options={[0, 4096, 2560, 1920, 1280, 800, 512].map(e => ({ value: String(e), label: e ? `${e} px` : t.noChange }))} /></Row>}
              {FLAT.includes(prefs.format) && <Row label={t.backdrop} hint={t.backdropHint}><ColorInput label={t.backdrop} value={prefs.background} onChange={background => put({ background })} /></Row>}
              {prefs.format === 'ico' && <p className="p-4 text-sm text-ui-muted text-pretty">{t.icoHint}</p>}
            </Group>
          </aside>
        </div>
      )}
      {ready.length > 0 && !['pdf', 'tiff', 'svg', 'ico'].includes(format) && <div className="mt-6"><NextSteps t={{ ...t, ...t.next }} lang={lang} from="formatflow" steps={[['compresssnap', 'nextCompress'], ['cropsnap', 'nextCrop'], ['watermark-snap', 'nextWatermark'], ['backgroundremover', 'nextCutout']]} getResult={async () => ({ blob: done.get(ready[0].id)!.value!.blob, name: `${ready[0].name}.${ext}` })} /></div>}
    </DropZone>
  );
}
