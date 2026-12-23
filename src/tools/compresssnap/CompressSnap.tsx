import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, FolderDown, ImageDown, Plus, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Chip, Compare, DropZone, Group, NextSteps, NumberInput, Progress, Row, Segmented, Select, Slider, Switch, Toaster, cx, downloadBlob, formatBytes, toast, useDebounced, useFilePicker, usePersisted } from '../../components/ui';
import { useHandoffIntake } from '../../lib/useHandoff';
import { ssimBand } from './lib/metrics';
import { ACCEPTED_TYPES, decodeFile, isSupportedImage } from '../../lib/decodeImage';
import { supportedFormats } from './lib/encode';
import { WorkerPool } from '../../lib/workerPool';
import type { Job } from './lib/compress.worker';
import type { SmartSettings } from './lib/smart';
import { DEFAULT_SETTINGS, type EncodeResponse, type OutputFormat } from './lib/types';

type Format = OutputFormat | 'best';
interface Prefs { mode: 'look' | 'size'; quality: number; kb: number; format: Format; edge: number }
interface Out extends EncodeResponse { key: string; url: string; /** The original was already lighter, so it is handed back untouched. */ kept: boolean }
interface Item { id: number; file: File; name: string; url: string; preview: string; own?: Prefs; out?: Out; failed?: string }

const START: Prefs = { mode: 'look', quality: 78, kb: 500, format: 'original', edge: 0 };
const LEVELS: Array<[string, number]> = [['levelHigh', 90], ['levelGood', 78], ['levelSmall', 55], ['levelTiny', 32]];
const SIZES = [100, 200, 500, 1024, 2048, 5120];
const EDGES = [0, 3840, 2560, 1920, 1280, 800];
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'image/bmp': 'bmp' };
const isPrefs = (v: unknown): v is Prefs => { const p = v as Prefs; return !!p && ['look', 'size'].includes(p.mode) && p.quality >= 1 && p.quality <= 100 && p.kb > 0 && p.edge >= 0 && typeof p.format === 'string'; };
const keyOf = (p: Prefs) => [p.mode === 'look' ? `q${p.quality}` : `k${p.kb}`, p.format, p.edge].join('|');
const settingsOf = (p: Prefs): SmartSettings => ({ ...DEFAULT_SETTINGS, best: p.format === 'best', format: p.format === 'best' ? 'original' : p.format, quality: p.quality, targetBytes: p.mode === 'size' ? p.kb * 1024 : null, pngColors: p.quality >= 99 ? 0 : p.quality >= 85 ? 256 : Math.max(24, Math.round(p.quality * 2.4)), resizeMode: p.edge ? 'longEdge' : 'none', longEdge: p.edge || 1920 });
let seq = 0;

export default function CompressSnap({ lang, t }: ToolProps) {
  const ui = t.ui;
  const [items, setItems] = useState<Item[]>([]);
  const [prefs, setPrefs] = usePersisted<Prefs>('compresssnap:v2', START, isPrefs);
  const [current, setCurrent] = useState(0);
  const [formats, setFormats] = useState<OutputFormat[]>([]);
  const pool = useRef<WorkerPool<Job, EncodeResponse> | null>(null), wanted = useRef(new Map<number, string>()), live = useRef(items); live.current = items;
  const pick = useFilePicker(ACCEPTED_TYPES, true);
  const settled = useDebounced(prefs, 220), steady = useDebounced(items.map(i => i.own && keyOf(i.own)).join(), 220);

  useEffect(() => { void supportedFormats().then(setFormats); return () => { pool.current?.dispose(); pool.current = null; }; }, []);
  const patch = (id: number, p: Partial<Item>) => setItems(l => l.map(x => (x.id === id ? { ...x, ...p } : x)));

  useEffect(() => {
    pool.current ??= new WorkerPool<Job, EncodeResponse>(() => new Worker(new URL('./lib/compress.worker.ts', import.meta.url), { type: 'module' }));
    for (const i of live.current) {
      const p = i.own ?? settled, key = keyOf(p);
      if (wanted.current.get(i.id) === key) continue;
      wanted.current.set(i.id, key);
      const still = () => wanted.current.get(i.id) === key;
      void pool.current.run(async () => { if (!still()) return null; const d = await decodeFile(i.file); if (d.converted) { const c = document.createElement('canvas'), k = Math.min(1, 2000 / Math.max(d.bitmap.width, d.bitmap.height)); c.width = Math.round(d.bitmap.width * k); c.height = Math.round(d.bitmap.height * k); c.getContext('2d')!.drawImage(d.bitmap, 0, 0, c.width, c.height); patch(i.id, { preview: c.toDataURL('image/jpeg', 0.9) }); } return { job: { bitmap: d.bitmap, mime: d.mime, settings: settingsOf(p) }, transfer: [d.bitmap] }; })
        .then(r => {
          if (!r || !still()) return;
          const kept = p.format !== 'image/png' && r.blob.size >= i.file.size && !p.edge && (p.format === 'original' || p.format === 'best' || p.format === i.file.type), blob = kept ? i.file : r.blob;
          setItems(l => l.map(x => { if (x.id !== i.id) return x; if (x.out) URL.revokeObjectURL(x.out.url); return { ...x, failed: undefined, out: { ...r, blob, kept, key, url: URL.createObjectURL(blob) } }; }));
        })
        .catch(() => { if (still()) patch(i.id, { failed: key }); });
    }
  }, [settled, steady, items.length]);

  const add = useCallback((files: File[]) => {
    const good = files.filter(isSupportedImage);
    if (good.length < files.length) toast.error(t.rejectedFiles.replace('{n}', String(files.length - good.length)));
    if (good.length) setItems(l => [...l, ...good.map(file => { const url = URL.createObjectURL(file); return { id: ++seq, file, name: file.name || 'image.png', url, preview: url }; })]);
  }, [t]);
  useHandoffIntake((f, _s, more) => add([f, ...more]));

  const item = items[Math.min(current, items.length - 1)];
  const shown = item?.own ?? prefs;
  const put = (p: Partial<Prefs>) => (item?.own ? patch(item.id, { own: { ...item.own, ...p } }) : setPrefs(o => ({ ...o, ...p })));
  const nameOf = (i: Item) => `${i.name.replace(/\.[^.]+$/, '')}${i.out!.kept ? '' : '-min'}.${EXT[i.out!.blob.type] ?? 'jpg'}`;
  const ready = items.filter(i => i.out), busy = items.filter(i => { const k = keyOf(i.own ?? prefs); return i.out?.key !== k && i.failed !== k; }).length;
  const total = useMemo(() => ({ before: ready.reduce((n, i) => n + i.file.size, 0), after: ready.reduce((n, i) => n + i.out!.blob.size, 0) }), [items]); // eslint-disable-line react-hooks/exhaustive-deps
  const less = (a: number, b: number) => { const n = Math.round((1 - b / a) * 100); return n > 0 ? `−${n}%` : n < 0 ? `+${-n}%` : '0%'; };
  const remove = (i: Item, n: number) => { wanted.current.delete(i.id); URL.revokeObjectURL(i.url); if (i.out) URL.revokeObjectURL(i.out.url); setItems(l => l.filter(x => x.id !== i.id)); setCurrent(c => Math.max(0, c > n ? c - 1 : c)); };
  const unique = () => { const used = new Set<string>(); return ready.map(i => { let n = nameOf(i); for (let k = 2; used.has(n); k++) n = nameOf(i).replace(/(\.\w+)$/, `-${k}$1`); used.add(n); return [n, i.out!.blob] as const; }); };
  const saveAll = async () => { if (ready.length === 1) return downloadBlob(ready[0].out!.blob, nameOf(ready[0])); const { default: JSZip } = await import('jszip'), z = new JSZip(); unique().forEach(([n, b]) => z.file(n, b)); downloadBlob(await z.generateAsync({ type: 'blob' }), 'compressed.zip'); };
  const canFolder = typeof window !== 'undefined' && 'showDirectoryPicker' in window;
  const saveFolder = async () => { try { const dir = await (window as unknown as { showDirectoryPicker: (o: object) => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker({ mode: 'readwrite' }); for (const [n, b] of unique()) { const w = await (await dir.getFileHandle(n, { create: true })).createWritable(); await w.write(b); await w.close(); } toast.success(t.savedFolder.replace('{n}', String(ready.length))); } catch (e) { if ((e as Error).name !== 'AbortError') toast.error(ui.failed); } };

  if (!item) return <><Toaster closeLabel={ui.close} /><DropZone accept={ACCEPTED_TYPES} multiple acceptPaste onFiles={add} icon={<ImageDown />} title={t.dropTitle} hint={t.dropHint} buttonLabel={ui.chooseFiles} dropLabel={ui.dropNow} className="min-h-[24rem]" /></>;

  const o = item.out, band = o?.ssim != null && !o.kept ? ssimBand(o.ssim) : null;
  const level = LEVELS.find(([, q]) => q === shown.quality)?.[1];
  return (
    <DropZone accept={ACCEPTED_TYPES} multiple acceptPaste onFiles={add} dropLabel={ui.dropNow} className="border-0! bg-transparent! p-0! rounded-none! cursor-default block! text-start">
      <Toaster closeLabel={ui.close} />
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4 mb-6">
        <p className="text-6xl sm:text-7xl font-semibold tracking-tighter tabular-nums text-acc-text" aria-live="polite">{total.before ? less(total.before, total.after) : '…'}</p>
        <div className="text-[15px]"><p className="tabular-nums"><span className="text-ui-muted">{formatBytes(total.before, lang)},</span> <span className="text-ui-subtle">{t.becomes}</span> <span className="font-semibold">{formatBytes(total.after, lang)}</span></p>
          {busy ? <div className="mt-2 w-48"><Progress label={ui.working} value={((items.length - busy) / items.length) * 100} /></div> : <p className="text-ui-muted">{t.allReady}</p>}</div>
        <div className="ms-auto flex gap-2 max-sm:w-full"><Button variant="primary" className="max-sm:flex-1" disabled={!ready.length || !!busy} icon={<Download />} onClick={() => void saveAll()}>{items.length > 1 ? `${ui.downloadAll} (${ready.length})` : ui.download}</Button>
          {canFolder && items.length > 1 && <Button aria-label={t.toFolder} title={t.toFolder} size="icon" disabled={!!busy} icon={<FolderDown />} onClick={() => void saveFolder()} />}</div>
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem] items-start">
        <div className="min-w-0 space-y-4">
          {o ? <Compare before={item.preview} after={o.url} width={o.width} height={o.height} resetKey={item.id} labels={{ before: `${t.originalLabel}, ${formatBytes(item.file.size, lang)}`, after: `${t.compressedLabel}, ${formatBytes(o.blob.size, lang)}`, handle: t.compareTitle }} zoomLabels={{ in: t.zoomIn, out: t.zoomOut, fit: t.zoomFit }} />
            : <div className="grid place-items-center min-h-72 rounded-ui-xl bg-ui-surface shadow-ui-card p-8 text-center text-ui-muted">{item.failed ? t.cannotRead : ui.working}</div>}
          {o && <p className="px-1 text-sm text-ui-muted tabular-nums">{o.kept ? t.alreadySmall : <>{band && <span className={cx('font-medium', band === 'poor' || band === 'fair' ? 'text-ui-warning' : 'text-ui-success')}>{t[`see_${band}`]}</span>} {o.width} × {o.height} px, {(EXT[o.blob.type] ?? '').toUpperCase()}{shown.mode === 'size' && o.blob.size > shown.kb * 1024 ? `. ${t.missed}` : ''}</>}</p>}
          {o && shown.format === 'original' && o.blob.type === 'image/png' && item.file.size > 150_000 && o.blob.size > item.file.size * 0.6 && shown.mode === 'look' && <div className="flex flex-wrap items-center gap-3 rounded-ui-lg bg-acc-soft p-4 text-[15px]"><span className="flex-1 min-w-52">{t.photoPng}</span><Button size="sm" onClick={() => put({ format: 'best' })}>{t.useBest}</Button></div>}
          <ul className="rounded-ui-xl bg-ui-surface shadow-ui-card divide-y divide-ui-border overflow-hidden">
            {items.map((i, n) => (
              <li key={i.id} className={cx('flex items-center gap-3 p-2.5 pe-3', i === item && 'bg-acc-soft')}>
                <button type="button" aria-pressed={i === item} onClick={() => setCurrent(n)} className="ui-focus flex items-center gap-3 min-w-0 flex-1 text-start rounded-xl cursor-pointer"><img src={i.preview} alt="" className="w-12 h-12 rounded-lg object-cover bg-ui-fill shrink-0" /><span className="min-w-0"><span className="block truncate text-[15px]">{i.name}</span><span className="block text-[13px] text-ui-muted tabular-nums">{formatBytes(i.file.size, lang)}{i.out && `, ${t.becomes} ${formatBytes(i.out.blob.size, lang)}`}</span></span></button>
                <span className="font-semibold text-sm tabular-nums text-acc-text">{i.failed ? <span className="text-ui-danger">{t.statusError}</span> : i.out ? less(i.file.size, i.out.blob.size) : '…'}</span>
                <Button size="icon-sm" variant="ghost" aria-label={`${ui.download}: ${i.name}`} title={ui.download} disabled={!i.out} icon={<Download />} onClick={() => downloadBlob(i.out!.blob, nameOf(i))} />
                <Button size="icon-sm" variant="ghost" aria-label={`${ui.remove}: ${i.name}`} title={ui.remove} icon={<X />} onClick={() => remove(i, n)} />
              </li>
            ))}
            <li><button type="button" onClick={async () => add(await pick())} className="ui-focus w-full flex items-center gap-3 p-4 text-[15px] text-ui-muted cursor-pointer hover:text-ui-text"><Plus className="w-5 h-5" />{ui.addMore}</button></li>
          </ul>
        </div>
        <aside className="space-y-4 lg:sticky lg:top-6">
          <Segmented fill label={t.goal} value={shown.mode} onChange={mode => put({ mode })} options={[{ value: 'look', label: t.byLook }, { value: 'size', label: t.bySize }]} />
          <Group><div className="p-4 space-y-4">
            {shown.mode === 'look' ? <>
              <div className="grid grid-cols-2 gap-1.5">{LEVELS.map(([l, q]) => <Chip key={q} active={level === q} onClick={() => put({ quality: q })}>{t[l]}</Chip>)}</div>
              <div><div className="flex justify-between text-sm mb-2"><span>{t.qualityLabel}</span><span className="text-ui-muted tabular-nums">{shown.quality}</span></div><Slider label={t.qualityLabel} min={1} max={100} value={shown.quality} onChange={quality => put({ quality })} /></div>
            </> : <>
              <p className="text-sm text-ui-muted text-pretty">{t.sizeHint}</p>
              <div className="grid grid-cols-3 gap-1.5">{SIZES.map(k => <Chip key={k} active={shown.kb === k} onClick={() => put({ kb: k })}>{k < 1024 ? `${k} KB` : `${k / 1024} MB`}</Chip>)}</div>
              <label className="flex items-center justify-between text-sm">{t.maxKb}<NumberInput label={t.maxKb} unit="KB" min={5} max={50000} value={shown.kb} onChange={kb => put({ kb })} /></label>
            </>}
          </div></Group>
          <Group>
            <Row label={t.formatLabel}><Select label={t.formatLabel} value={shown.format} onChange={v => put({ format: v as Format })} options={[{ value: 'original', label: t.formatOriginal }, { value: 'best', label: t.formatBest }, ...formats.filter(f => f !== 'original').map(f => ({ value: f, label: f === 'image/jpeg' ? 'JPG' : f.slice(6).toUpperCase() }))]} /></Row>
            <Row label={t.maxSide}><Select label={t.maxSide} value={String(shown.edge)} onChange={v => put({ edge: Number(v) })} options={EDGES.map(e => ({ value: String(e), label: e ? `${e} px` : t.noChange }))} /></Row>
            {items.length > 1 && <Row label={t.onlyThis} hint={t.onlyThisHint}><Switch label={t.onlyThis} checked={!!item.own} onChange={on => patch(item.id, { own: on ? { ...prefs } : undefined })} /></Row>}
          </Group>
        </aside>
      </div>
      {o && <div className="mt-6"><NextSteps t={t} lang={lang} from="compresssnap" steps={[['cropsnap', 'nextCrop'], ['watermark-snap', 'nextWatermark'], ['exif-clear', 'nextExif']]} getResult={async () => ({ blob: o.blob, name: nameOf(item) })} /></div>}
    </DropZone>
  );
}
