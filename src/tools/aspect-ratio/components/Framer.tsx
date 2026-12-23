import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ImagePlus, Redo2, Trash2, Undo2 } from 'lucide-react';
import { Button, Chip, ColorInput, DropZone, Group, NextSteps, NumberInput, Progress, Row, Segmented, Toaster, cx, downloadBlob, toast, useFilePicker, useShortcuts, useUndo } from '../../../components/ui';
import { useHandoffIntake } from '../../../lib/useHandoff';
import { RatioCanvas, paintFrame, type BarFill } from './RatioCanvas';
import { fitInto, frameForRatio, parseDimension, simplifyRatio } from '../lib/ratio';
import type { EditState, Size } from '../types';

const TARGETS: Array<[string, number, number]> = [['9:16', 9, 16], ['16:9', 16, 9], ['1:1', 1, 1], ['4:5', 4, 5], ['4:3', 4, 3], ['3:2', 3, 2], ['2:3', 2, 3], ['21:9', 64, 27], ['1.91:1', 191, 100]];
const START: EditState = { ratioW: 9, ratioH: 16, mode: 'cover', offsetX: 0, offsetY: 0, zoom: 1 };
const FORMATS = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as const;
type Format = keyof typeof FORMATS;
interface Item { id: number; name: string; thumb: string; natural: Size; bitmap: CanvasImageSource }
const pct = (f: number) => `${(f * 100).toFixed(f < 0.01 ? 2 : 1)} %`;
let ids = 0;

/** Decodes an image, or the first frame of a video, into something a canvas can draw. */
async function load(file: File): Promise<Item> {
  const url = URL.createObjectURL(file);
  const done = (natural: Size, bitmap: CanvasImageSource): Item => {
    if (!(natural.w > 0)) throw new Error('decode');
    return { id: ++ids, name: file.name.replace(/\.[^.]+$/, '') || 'image', thumb: url, natural, bitmap };
  };
  if (!file.type.startsWith('video/')) {
    const img = new Image();
    img.src = url;
    await img.decode();
    return done({ w: img.naturalWidth, h: img.naturalHeight }, img);
  }
  const video = Object.assign(document.createElement('video'), { muted: true, preload: 'auto', src: url });
  await new Promise<void>((ok, no) => { video.onloadeddata = () => ok(); video.onerror = () => no(new Error('decode')); });
  const still = Object.assign(document.createElement('canvas'), { width: video.videoWidth, height: video.videoHeight });
  still.getContext('2d')!.drawImage(video, 0, 0);
  const item = done({ w: still.width, h: still.height }, still);
  return { ...item, thumb: still.toDataURL('image/jpeg', 0.5) };
}

export function Framer({ t, lang, onLoad }: { t: Record<string, any>; lang: string; onLoad: () => void }) {
  const ui = t.ui;
  const [items, setItems] = useState<Item[]>([]);
  const [active, setActive] = useState(0);
  const [fill, setFill] = useState<'blur' | 'transparent' | 'color'>('blur');
  const [color, setColor] = useState('#000000');
  const [width, setWidth] = useState<number | null>(null);
  const [format, setFormat] = useState<Format>('jpg');
  const [progress, setProgress] = useState<number | null>(null);
  const edits = useUndo<EditState>(START);
  const edit = edits.value;
  const pick = useFilePicker('image/*,video/*', true);
  const bars: BarFill = fill === 'color' ? (color as BarFill) : fill;
  const item = items[Math.min(active, items.length - 1)];

  const add = useCallback(async (files: File[]) => {
    const ok: Item[] = [];
    for (const f of files) {
      try { ok.push(await load(f)); } catch { toast.error(t.errorDecode.replace('{format}', (f.name.split('.').pop() || f.type).toUpperCase())); }
    }
    if (ok.length) { setItems(x => [...x, ...ok].slice(0, 100)); onLoad(); }
  }, [t, onLoad]);
  useHandoffIntake(f => void add([f]));
  useEffect(() => () => items.forEach(i => URL.revokeObjectURL(i.thumb)), []); // eslint-disable-line react-hooks/exhaustive-deps
  useShortcuts(item ? { 'mod+z': edits.undo, 'shift+mod+z': edits.redo } : {});

  // Native resolution of the chosen frame unless a width is typed: never upscales on its own.
  const sizeFor = useCallback((n: Size): Size => {
    const w = width ?? frameForRatio(n, edit.ratioW, edit.ratioH, 2).w;
    return frameForRatio({ w, h: (w * edit.ratioH) / edit.ratioW }, edit.ratioW, edit.ratioH, 2);
  }, [width, edit.ratioW, edit.ratioH]);
  const render = useCallback(async (i: Item) => {
    const size = sizeFor(i.natural);
    const canvas = Object.assign(document.createElement('canvas'), { width: size.w, height: size.h });
    paintFrame(canvas.getContext('2d')!, i.bitmap, i.natural, size, edit, bars === 'transparent' && format === 'jpg' ? '#ffffff' : bars);
    const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, FORMATS[format], format === 'png' ? undefined : 0.92));
    if (!blob) throw new Error('encode');
    const r = simplifyRatio(edit.ratioW, edit.ratioH, 200);
    return { blob, name: `${i.name}-${r.w}x${r.h}.${format}` };
  }, [sizeFor, edit, bars, format]);

  const save = async () => {
    if (items.length === 1) { const r = await render(item); return downloadBlob(r.blob, r.name); }
    setProgress(0);
    try {
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      for (const [n, i] of items.entries()) {
        const r = await render(i);
        zip.file(`${String(n + 1).padStart(2, '0')}-${r.name}`, r.blob);
        setProgress(((n + 1) / items.length) * 100);
      }
      downloadBlob(await zip.generateAsync({ type: 'blob' }), 'images.zip');
    } finally { setProgress(null); }
  };

  const report = useMemo(() => {
    if (!item) return null;
    const frame = frameForRatio(item.natural, edit.ratioW, edit.ratioH, 1);
    if (!(frame.w > 0)) return null;
    return edit.mode === 'cover' ? t.framerCropped.replace('{p}', pct(fitInto(item.natural, frame, 'cover').cropped)) : t.framerBars.replace('{p}', pct(fitInto(item.natural, frame, 'contain').padded));
  }, [item, edit, t]);

  if (!item) return <><Toaster closeLabel={ui.close} /><DropZone accept="image/*,video/*" multiple acceptPaste windowDrop onFiles={add} title={t.framerDrop} hint={t.framerDropHint} buttonLabel={ui.chooseFiles} dropLabel={ui.dropNow} icon={<ImagePlus />} className="[&>div]:min-h-[380px]" /></>;
  const out = sizeFor(item.natural);

  return (
    <DropZone accept="image/*,video/*" multiple acceptPaste windowDrop onFiles={add} dropLabel={ui.dropNow}>
      <Toaster closeLabel={ui.close} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] items-start">
        <div className="space-y-4 min-w-0">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {TARGETS.map(([l, w, h]) => (
              <Chip key={l} active={edit.ratioW === w && edit.ratioH === h} onClick={() => { edits.set({ ...edit, ratioW: w, ratioH: h, offsetX: 0, offsetY: 0 }); setWidth(null); }}>
                <span aria-hidden="true" className="border-[1.5px] border-current rounded-[2px]" style={{ width: 14 * Math.min(1, w / h), height: 14 * Math.min(1, h / w) }} />{l}
              </Chip>
            ))}
          </div>
          <RatioCanvas source={{ bitmap: item.bitmap, natural: item.natural }} edit={edit} barFill={bars} onEditChange={next => edits.set(next)} t={t} />
          {items.length > 1 && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
              {items.map((i, n) => (
                <button key={i.id} type="button" aria-label={i.name} aria-pressed={i === item} onClick={() => setActive(n)} className={cx('ui-focus shrink-0 w-16 h-16 rounded-ui-sm overflow-hidden cursor-pointer', i === item ? 'ring-2 ring-acc-text' : 'opacity-60 hover:opacity-100')}><img src={i.thumb} alt="" className="w-full h-full object-cover" /></button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <Segmented fill label={t.framerTarget} value={edit.mode} onChange={mode => edits.set({ ...edit, mode })} options={[{ value: 'cover', label: t.modeCover }, { value: 'contain', label: t.modeContain }]} />
          <p className="text-[13px] text-ui-muted px-1">{report}</p>
          <Group>
            {edit.mode === 'contain' && <Row stack label={t.barsLabel}><Segmented fill label={t.barsLabel} value={fill} onChange={setFill} options={[{ value: 'blur', label: t.bar_blur }, { value: 'color', label: t.barColor }, { value: 'transparent', label: t.bar_transparent }]} /></Row>}
            {edit.mode === 'contain' && fill === 'color' && <Row label={t.barColor}><ColorInput label={t.barColor} value={color} onChange={setColor} /></Row>}
            <Row label={t.label_output_width} hint={`${out.w} × ${out.h} px`}><NumberInput label={t.label_output_width} value={parseDimension(String(out.w))} min={16} max={12000} step={2} unit="px" onChange={setWidth} className="w-28!" /></Row>
            <Row label={t.nextFormat}><Segmented label={t.nextFormat} value={format} onChange={setFormat} options={(['jpg', 'png', 'webp'] as Format[]).map(v => ({ value: v, label: v.toUpperCase() }))} /></Row>
          </Group>
          <Button variant="primary" className="w-full" disabled={progress !== null} onClick={save}>{items.length > 1 ? `${ui.downloadAll} (${items.length})` : t.button_download}</Button>
          {progress !== null && <Progress value={progress} label={ui.working} />}
          <div className="flex items-center gap-1">
            <Button size="sm" onClick={async () => add(await pick())}>{t.framerOther}</Button>
            <span className="ms-auto flex">
              <Button size="icon-sm" variant="ghost" aria-label={ui.undo} disabled={!edits.canUndo} icon={<Undo2 />} onClick={edits.undo} />
              <Button size="icon-sm" variant="ghost" aria-label={ui.redo} disabled={!edits.canRedo} icon={<Redo2 />} onClick={edits.redo} />
              <Button size="icon-sm" variant="ghost" aria-label={t.removeFile} title={t.removeFile} icon={<Trash2 />} onClick={() => { setItems(x => x.filter(i => i !== item)); setActive(0); }} />
            </span>
          </div>
          <NextSteps t={t} lang={lang} from="aspect-ratio" steps={[['compresssnap', 'nextCompress'], ['watermark-snap', 'nextWatermark'], ['cropsnap', 'nextCrop']]} getResult={() => render(item)} />
        </div>
      </div>
    </DropZone>
  );
}
