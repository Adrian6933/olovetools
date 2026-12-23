import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, Crop, Download, FlipHorizontal2, FlipVertical2, Plus, Redo2, RotateCcw, RotateCw, Scan, Undo2, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Chip, ColorInput, Disclosure, DropZone, Group, NextSteps, NumberInput, Row, Segmented, Select, Slider, Switch, Toaster, cx, downloadBlob, formatBytes, toast, useFilePicker, usePersisted, useShortcuts, useUndo } from '../../components/ui';
import { useHandoffIntake } from '../../lib/useHandoff';
import { ACCEPTED_TYPES, decodeFile, isSupportedImage } from '../../lib/decodeImage';
import { Dial } from './components/Dial';
import { Stage } from './components/Stage';
import { NEW_FRAME, RATIOS, SIZES, keepInside, mirror, pixelsOf, quarter, straighten, withRatio, type Frame, type Size } from './lib/frame';
import { DEFAULT_OUTPUT, compose, produce, shapePath, sizeOf, type Output, type Shape } from './lib/output';
import { findContentBounds } from './lib/render';

interface Photo { id: number; file: File; name: string; thumb: string; size: Size }
type Frames = Record<number, Frame>;
const SHAPES: Shape[] = ['rect', 'round', 'circle', 'heart', 'hexagon', 'star'];
const SPLITS: Array<[number, number]> = [[1, 1], [2, 1], [3, 1], [1, 2], [2, 2], [3, 2], [3, 3]];
const isOutput = (v: unknown): v is Output => !!v && Object.keys(DEFAULT_OUTPUT).every(k => typeof (v as Record<string, unknown>)[k] === typeof (DEFAULT_OUTPUT as unknown as Record<string, unknown>)[k]);
let seq = 0;

export default function CropSnap({ lang, t }: ToolProps) {
  const ui = t.ui;
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [current, setCurrent] = useState(0);
  const [bitmap, setBitmap] = useState<{ id: number; image: ImageBitmap } | null>(null);
  const [output, setOutput] = usePersisted<Output>('cropsnap:v2', DEFAULT_OUTPUT, isOutput);
  const [ratio, setRatio] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const { value: frames, set: setFrames, undo, redo, canUndo, canRedo } = useUndo<Frames>({});
  const preview = useRef<HTMLCanvasElement>(null);
  const pick = useFilePicker(ACCEPTED_TYPES, true);
  const photo = photos[Math.min(current, photos.length - 1)], frame = (photo && frames[photo.id]) || NEW_FRAME, ready = bitmap && bitmap.id === photo?.id ? bitmap.image : null;
  const put = (p: Partial<Output>) => setOutput(o => ({ ...o, ...p }));
  const change = useCallback((f: Frame) => { if (photo) setFrames(o => ({ ...o, [photo.id]: f })); }, [photo, setFrames]);

  const add = useCallback(async (files: File[]) => {
    for (const file of files.filter(isSupportedImage)) {
      try {
        const { bitmap: b } = await decodeFile(file), k = Math.min(1, 160 / Math.min(b.width, b.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k)); c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height);
        const p: Photo = { id: ++seq, file, name: (file.name || 'image').replace(/\.[^.]+$/, ''), thumb: c.toDataURL('image/webp', 0.8), size: { width: b.width, height: b.height } };
        b.close(); setPhotos(l => [...l, p]);
      } catch { toast.error(`${file.name}: ${t.errorLoad}`); }
    }
  }, [t]);
  useHandoffIntake((f, _s, more) => void add([f, ...more]));
  useEffect(() => { if (!photo) return; let on = true; void decodeFile(photo.file).then(d => { if (on) setBitmap(o => { o?.image.close(); return { id: photo.id, image: d.bitmap }; }); else d.bitmap.close(); }); return () => { on = false; }; }, [photo?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const c = preview.current; if (!c || !ready) return;
    const id = requestAnimationFrame(() => { const p = compose(ready, photo.size, frame, output, 900); c.width = p.width; c.height = p.height; c.getContext('2d')!.drawImage(p, 0, 0); });
    return () => cancelAnimationFrame(id);
  }, [ready, frame, output, photo]);

  const lock = (r: number | null, o: Partial<Output> = { width: 0, height: 0, dpi: 0 }) => { setRatio(r); put(o); if (!photo) return; if (!output.pad) change(withRatio(frame, photo.size, r)); };
  const turn = (dir: 1 | -1) => { change(quarter(frame, dir)); if (ratio) setRatio(1 / ratio); if (output.width) put({ width: output.height, height: output.width }); };
  const trim = () => { const r = ready && findContentBounds(ready, photo.size.width, photo.size.height); if (!r || (r.width > 0.995 && r.height > 0.995)) { toast.info(t.autoTrimNothing); return; } setRatio(null); put({ width: 0, height: 0 }); change({ ...NEW_FRAME, rect: r }); };
  const setPad = (pad: boolean) => { put({ pad, ...(pad && !output.width ? { width: 1080, height: 1080 } : {}), ...(!pad ? { width: 0, height: 0 } : {}) }); setRatio(null); };
  const setPx = (axis: 'width' | 'height', n: number) => { const s = pixelsOf(frame, photo.size), b = { w: s.width / frame.rect.width, h: s.height / frame.rect.height }, r = { ...frame.rect }; if (axis === 'width') { r.width = Math.min(1, n / b.w); if (ratio) r.height = Math.min(1, n / ratio / b.h); } else { r.height = Math.min(1, n / b.h); if (ratio) r.width = Math.min(1, (n * ratio) / b.w); } change({ ...frame, rect: keepInside({ ...r, x: Math.min(r.x, 1 - r.width), y: Math.min(r.y, 1 - r.height) }, photo.size, frame) }); };
  const one = async (p: Photo) => { const image = p.id === photo.id && ready ? ready : (await decodeFile(p.file)).bitmap; return produce(image, p.size, frames[p.id] ?? withRatio(NEW_FRAME, p.size, output.pad ? null : ratio), output, `${p.name}-${t.fileSuffix}`); };
  const save = async (list: Photo[]) => {
    setBusy(true);
    try {
      const all: Array<{ name: string; blob: Blob }> = []; let missed = false;
      for (const p of list) { const r = await one(p); missed ||= r.missed; all.push(...r.files); }
      if (all.length === 1) { downloadBlob(all[0].blob, all[0].name); toast.success(`${all[0].name}, ${formatBytes(all[0].blob.size, lang)}`); }
      else { const { default: JSZip } = await import('jszip'), z = new JSZip(); all.forEach((f, i) => z.file(z.file(f.name) ? `${i + 1}-${f.name}` : f.name, f.blob)); downloadBlob(await z.generateAsync({ type: 'blob' }), `${list.length === 1 ? photo.name : 'cropped'}.zip`); }
      if (missed) toast.info(t.targetMissed.replace('{0}', String(output.maxKb)));
    } catch { toast.error(t.errorExport); }
    setBusy(false);
  };
  const copy = async () => { try { const blob = produce(ready!, photo.size, frame, { ...output, format: 'image/png', cols: 1, rows: 1, maxKb: 0 }, 'x').then(r => r.files[0].blob); await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); toast.success(ui.copied); } catch { toast.error(t.copyFailed); } };
  useShortcuts({ 'mod+z': undo, 'shift+mod+z': redo, r: () => turn(1), 'shift+r': () => turn(-1), h: () => change(mirror(frame, 'x')), v: () => change(mirror(frame, 'y')) });

  if (!photo) return <><Toaster closeLabel={ui.close} /><DropZone accept={ACCEPTED_TYPES} multiple acceptPaste onFiles={f => void add(f)} icon={<Crop />} title={t.labelUploadImages} hint={t.dropHint2} buttonLabel={ui.chooseFiles} dropLabel={ui.dropNow} className="min-h-[26rem]" /></>;

  const px = pixelsOf(frame, photo.size), final = sizeOf(frame, photo.size, output), stretched = !output.pad && output.width > px.width * 1.05;
  const sizeKey = SIZES.find(([, w, h]) => w === output.width && h === output.height)?.[0] ?? '';
  const icon = (label: string, node: React.ReactNode, onClick: () => void, off = false) => <button type="button" aria-label={label} title={label} disabled={off} onClick={onClick} className="ui-focus grid place-items-center w-11 h-11 rounded-full text-white/85 hover:bg-white/12 cursor-pointer disabled:opacity-30 [&_svg]:w-5 [&_svg]:h-5">{node}</button>;
  const ratioChip = (key: string, label: string, r: number | null, on: boolean) => <button key={key} type="button" aria-pressed={on} onClick={() => lock(r)} className={cx('ui-focus shrink-0 flex flex-col items-center justify-end gap-1.5 h-16 min-w-14 px-2 rounded-xl cursor-pointer text-xs', on ? 'text-white' : 'text-white/55 hover:text-white/85')}><span className={cx('border-2 rounded-[4px]', on ? 'border-acc bg-acc/30' : 'border-current', !r && 'border-dashed')} style={r ? { width: 26 * Math.min(1, r), height: 26 * Math.min(1, 1 / r) } : { width: 24, height: 24 }} />{label}</button>;
  return (
    <DropZone accept={ACCEPTED_TYPES} multiple acceptPaste onFiles={f => void add(f)} dropLabel={ui.dropNow} className="border-0! bg-transparent! p-0! rounded-none! cursor-default block! text-start">
      <Toaster closeLabel={ui.close} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] items-start">
        <section className="min-w-0 rounded-[1.75rem] bg-black shadow-ui-card overflow-hidden ring-1 ring-white/10" aria-label={t.editorLabel}>
          <div className="flex items-center px-2 pt-2 gap-0.5">
            {icon(ui.undo, <Undo2 />, undo, !canUndo)}{icon(ui.redo, <Redo2 />, redo, !canRedo)}
            <span className="flex-1 text-center text-[13px] text-white/60 tabular-nums truncate">{px.width} × {px.height}</span>
            {icon(t.btnRotateLeft, <RotateCcw />, () => turn(-1))}{icon(t.btnRotateRight, <RotateCw />, () => turn(1))}{icon(t.mirrorH, <FlipHorizontal2 />, () => change(mirror(frame, 'x')))}{icon(t.mirrorV, <FlipVertical2 />, () => change(mirror(frame, 'y')))}
          </div>
          <div className="h-[46vh] min-h-72 lg:h-[56vh]">{ready ? <Stage source={ready} size={photo.size} frame={frame} ratio={output.pad ? null : ratio} shape={output.pad ? 'rect' : output.shape} cols={output.pad ? 1 : output.cols} rows={output.pad ? 1 : output.rows} label={t.cropArea} onChange={rect => change({ ...frame, rect })} /> : <div className="grid place-items-center h-full text-white/60">{t.statusLoading}</div>}</div>
          <Dial label={t.labelStraighten} value={frame.tilt} onChange={tilt => change(straighten(frame, photo.size, tilt))} />
          {!output.pad && <div className="flex overflow-x-auto px-3 pb-3 pt-1 sm:justify-center">{ratioChip('free', t.ratioFree, null, !ratio)}{ratioChip('orig', t.ratioOriginal, photo.size.width / photo.size.height, false)}{RATIOS.map(([l, r]) => ratioChip(l, l, r, !!ratio && !output.width && Math.abs(ratio - r) < 0.002))}</div>}
          <div className="flex gap-2 overflow-x-auto p-3 bg-white/6">
            {photos.map((p, i) => <div key={p.id} className="relative shrink-0 group"><button type="button" aria-label={p.name} aria-pressed={p === photo} onClick={() => setCurrent(i)} className={cx('ui-focus block w-14 h-14 rounded-lg overflow-hidden cursor-pointer', p === photo ? 'ring-2 ring-white' : 'opacity-55 hover:opacity-90')}><img src={p.thumb} alt="" className="w-full h-full object-cover" /></button><button type="button" aria-label={`${ui.remove}: ${p.name}`} onClick={() => { setPhotos(l => l.filter(x => x !== p)); setCurrent(c => Math.max(0, c > i ? c - 1 : c)); }} className="ui-focus absolute -top-1 -end-1 grid place-items-center w-6 h-6 rounded-full bg-black text-white cursor-pointer sm:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"><X className="w-3 h-3" /></button></div>)}
            <button type="button" aria-label={ui.addMore} title={ui.addMore} onClick={async () => void add(await pick())} className="ui-focus shrink-0 grid place-items-center w-14 h-14 rounded-lg border border-dashed border-white/30 text-white/60 hover:text-white cursor-pointer"><Plus className="w-5 h-5" /></button>
            {photos.length > 1 && <button type="button" className="ui-focus ms-auto shrink-0 px-4 rounded-lg text-sm text-white/85 hover:bg-white/12 cursor-pointer" onClick={() => { setFrames(Object.fromEntries(photos.map(p => [p.id, p === photo ? frame : ratio ? withRatio({ ...frame, rect: NEW_FRAME.rect }, p.size, ratio) : { ...frame, rect: keepInside(frame.rect, p.size, frame) }]))); toast.success(t.applyToAllDone.replace('{0}', String(photos.length))); }}>{t.applyToAllBtn}</button>}
          </div>
        </section>
        <aside className="space-y-4">
          <Group><div className="p-4">
            <div className="ui-checker rounded-xl grid place-items-center overflow-hidden h-44"><canvas ref={preview} role="img" aria-label={t.resultTitle} className="max-w-full max-h-44 block" /></div>
            <p className="mt-2 text-center text-[13px] text-ui-muted tabular-nums">{final.width} × {final.height} px{output.cols * output.rows > 1 && `, ${t.pieces.replace('{n}', String(output.cols * output.rows))}`}</p>
            <div className="mt-3 flex gap-2"><Button fill variant="primary" disabled={!ready || busy} icon={<Download />} onClick={() => void save([photo])}>{busy ? ui.working : ui.download}</Button><Button size="icon" aria-label={ui.copy} title={ui.copy} disabled={!ready} icon={<Copy />} onClick={() => void copy()} /></div>
            {photos.length > 1 && <Button fill variant="ghost" className="mt-2" disabled={busy} onClick={() => void save(photos)}>{ui.downloadAll} ({photos.length})</Button>}
          </div></Group>
          <Segmented fill label={t.cutOrFit} value={output.pad ? 'pad' : 'cut'} onChange={v => setPad(v === 'pad')} options={[{ value: 'cut', label: t.modeCut }, { value: 'pad', label: t.modePad }]} />
          <Group>
            <Row stack label={t.sizeFor}><Select label={t.sizeFor} className="w-full" value={sizeKey} onChange={k => { const s = SIZES.find(([n]) => n === k); if (!s) return output.pad ? undefined : lock(null); if (output.pad) put({ width: s[1], height: s[2], dpi: s[3] ?? 0 }); else lock(s[1] / s[2], { width: s[1], height: s[2], dpi: s[3] ?? 0 }); }} options={[{ value: '', label: output.pad ? t.customSize : t.asCropped }, ...SIZES.map(([k, w, h]) => ({ value: k, label: `${t[k] ?? k}, ${w} × ${h}` }))]} /></Row>
            <Row stack label={t.pixels}><span className="grid grid-cols-[1fr_auto_1fr] items-center gap-2"><NumberInput label={t.labelWidth} className="w-full" min={1} max={12000} value={final.width} onChange={n => (output.pad || output.width ? put({ width: n, ...(output.pad ? {} : { height: Math.max(1, Math.round(n / (ratio ?? px.width / px.height))) }) }) : setPx('width', n))} /><span className="text-ui-subtle">×</span><NumberInput label={t.labelHeight} className="w-full" min={1} max={12000} value={final.height} onChange={n => (output.pad || output.width ? put({ height: n, ...(output.pad ? {} : { width: Math.max(1, Math.round(n * (ratio ?? px.width / px.height))) }) }) : setPx('height', n))} /></span></Row>
            {output.pad && <><Row label={t.bordersBlur}><Switch label={t.bordersBlur} checked={output.padBlur} onChange={padBlur => put({ padBlur })} /></Row>{!output.padBlur && <Row label={t.labelPadColour}><ColorInput label={t.labelPadColour} value={output.padColor} onChange={padColor => put({ padColor })} /></Row>}<Row stack label={t.margin} value={`${output.margin} %`}><Slider label={t.margin} min={0} max={20} value={output.margin} onChange={margin => put({ margin })} /></Row></>}
          </Group>
          {stretched && <p className="px-1 text-[13px] text-ui-warning text-pretty">{t.upscaleWarning.replace('{0}', String(px.width)).replace('{1}', String(px.height))}</p>}
          <Button fill icon={<Scan />} disabled={!ready} onClick={trim}>{t.autoTrimBtn}</Button>
          <Group title={t.shapeTitle}><div className="p-3 grid grid-cols-6 gap-1">{SHAPES.map(s => <button key={s} type="button" aria-label={t[`shape_${s}`]} title={t[`shape_${s}`]} aria-pressed={output.shape === s} onClick={() => put({ shape: s, ...(s !== 'rect' && output.format === 'image/jpeg' ? { format: 'image/png' } : {}) })} className={cx('ui-focus grid place-items-center aspect-square rounded-xl cursor-pointer', output.shape === s ? 'bg-acc text-acc-ink' : 'text-ui-muted hover:bg-ui-fill')}><ShapeIcon shape={s} /></button>)}</div></Group>
          <Group title={t.splitTitle}><div className="p-4 flex flex-wrap gap-1.5">{SPLITS.map(([c, r]) => <Chip key={`${c}${r}`} active={output.cols === c && output.rows === r} onClick={() => put({ cols: c, rows: r })}>{c * r === 1 ? t.noSplit : `${c} × ${r}`}</Chip>)}</div></Group>
          <Disclosure pad title={t.fileOptions}>
            <div className="space-y-4 pt-1">
              <Segmented fill label={ui.format} value={output.format} onChange={format => put({ format })} options={[{ value: 'image/jpeg', label: 'JPG' }, { value: 'image/png', label: 'PNG' }, { value: 'image/webp', label: 'WebP' }]} />
              {output.format !== 'image/png' && <label className="block text-sm"><span className="flex justify-between mb-2">{t.labelOutputQuality}<span className="text-ui-muted tabular-nums">{output.quality}</span></span><Slider label={t.labelOutputQuality} min={10} max={100} value={output.quality} onChange={quality => put({ quality })} /></label>}
              {output.format !== 'image/png' && <label className="flex items-center justify-between text-sm">{t.maxWeight}<NumberInput label={t.maxWeight} unit="KB" min={0} max={50000} value={output.maxKb} onChange={maxKb => put({ maxKb })} /></label>}
              <label className="flex items-center justify-between text-sm">{t.labelDpi}<Select label={t.labelDpi} value={String(output.dpi)} onChange={v => put({ dpi: Number(v) })} options={[0, 72, 150, 300, 600].map(n => ({ value: String(n), label: n ? String(n) : ui.none }))} /></label>
              {output.format === 'image/jpeg' && output.shape !== 'rect' && <label className="flex items-center justify-between text-sm">{t.labelMatte}<ColorInput label={t.labelMatte} value={output.padColor} onChange={padColor => put({ padColor })} /></label>}
            </div>
          </Disclosure>
        </aside>
      </div>
      <div className="mt-6"><NextSteps t={t} lang={lang} from="cropsnap" steps={[['compresssnap', 'nextCompress'], ['backgroundremover', 'nextCutout'], ['watermark-snap', 'nextWatermark'], ['meme-bolt', 'nextMeme']]} getResult={async () => (ready ? (await produce(ready, photo.size, frame, { ...output, cols: 1, rows: 1 }, `${photo.name}-${t.fileSuffix}`)).files[0] : null)} /></div>
    </DropZone>
  );
}

function ShapeIcon({ shape }: { shape: Shape }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const g = ref.current?.getContext('2d'); if (!g) return; g.clearRect(0, 0, 48, 48); g.fillStyle = getComputedStyle(ref.current!).color; g.translate(4, 4); g.fill(shapePath(shape, 40, 40)); g.setTransform(1, 0, 0, 1, 0, 0); });
  return <canvas ref={ref} width={48} height={48} className="w-6 h-6" aria-hidden="true" />;
}
