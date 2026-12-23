import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Eye, Film, Image as ImageIcon, Plus, Redo2, Stamp, Trash2, Type, Undo2, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Chip, ColorInput, Disclosure, DropZone, Group, Menu, MenuItem, NextSteps, Progress, Row, Select, Slider, Switch, TextInput, Toaster, cx, downloadBlob, formatBytes, toast, useFilePicker, usePersisted, useShortcuts, useUndo } from '../../components/ui';
import { useHandoffIntake } from '../../lib/useHandoff';
import { ACCEPTED_TYPES, decodeFile, isSupportedImage } from '../../lib/decodeImage';
import { STUDIO_FONTS, fontStack } from '../../lib/studioFonts';
import { convertVideo, probeMedia, thumbnails } from '../../lib/video';
import { Signature } from './components/Signature';
import { Stage } from './components/Stage';
import { ANCHORS, BLEND_MODES, PRESET_IDS, applyPreset, createLogoLayer, createTextLayer, type PresetId } from './lib/layers';
import { buildAsset, keyFor, lookOf, readLogo, type Logo } from './lib/logos';
import { ensureFonts, renderComposite } from './lib/render';
import type { Layer, LogoAsset, LogoLayer, TextLayer } from './types';

interface Item { id: number; file: File; name: string; video: boolean; thumb: string; width: number; height: number }
interface Out { format: 'keep' | 'image/jpeg' | 'image/png' | 'image/webp'; quality: number; edge: number }
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const isVideo = (f: File) => /^video\//.test(f.type) || /\.(mp4|mov|webm|mkv|m4v)$/i.test(f.name);
const isOut = (v: unknown): v is Out => { const o = v as Out; return !!o && ['keep', 'image/jpeg', 'image/png', 'image/webp'].includes(o.format) && o.quality > 0 && o.quality <= 100 && o.edge >= 0; };
const isLogos = (v: unknown): v is Logo[] => Array.isArray(v) && v.every(l => typeof l?.id === 'string' && typeof l?.data === 'string');
const isLayers = (v: unknown): v is Layer[] => Array.isArray(v) && v.every(l => typeof l?.id === 'string' && ['text', 'logo'].includes(l?.kind) && typeof l?.scale === 'number' && !!l?.tile && !!l?.pos);
/** {n}, {date}, {file} in a text become the number, the day or the name of each picture. */
const fill = (layers: Layer[], i: Item, n: number, lang: string): Layer[] => layers.map(l => (l.kind === 'text' && l.text.includes('{') ? { ...l, text: l.text.replaceAll('{n}', String(n + 1)).replaceAll('{file}', i.name).replaceAll('{date}', new Date(i.file.lastModified || Date.now()).toLocaleDateString(lang)) } : l));
const preset = (l: Layer, p: PresetId): Layer => { if (l.kind === 'text') return applyPreset(l, p); const r = applyPreset(createTextLayer(''), p); return { ...l, placement: r.placement, anchor: r.anchor, margin: r.margin, rotation: r.rotation, tile: r.tile, blend: 'normal', opacity: p === 'tiled' ? 0.4 : p === 'stamp' ? 0.45 : 0.85, scale: r.scale * (p === 'corner' || p === 'banner' ? 4 : 3.5) }; };
const CORNERS = ['bottom-right', 'bottom-left', 'top-right', 'top-left', 'bottom-center'] as const;
let seq = 0;

export default function WatermarkSnap({ lang, t }: ToolProps) {
  const ui = t.ui;
  const [items, setItems] = useState<Item[]>([]);
  const [current, setCurrent] = useState(0);
  const [saved, setSaved] = usePersisted<Layer[]>('watermark:layers', [], isLayers);
  const [logos, setLogos] = usePersisted<Logo[]>('watermark:logos', [], isLogos);
  const [out, setOut] = usePersisted<Out>('watermark:out', { format: 'keep', quality: 92, edge: 0 }, isOut);
  const { value: layers, set: setLayers, undo, redo, reset, canUndo, canRedo } = useUndo<Layer[]>([]);
  const [picked, setPicked] = useState('');
  const [assets, setAssets] = useState<Map<string, LogoAsset>>(new Map());
  const [shot, setShot] = useState<{ id: number; source: ImageBitmap } | null>(null);
  const [signing, setSigning] = useState(false);
  const [bare, setBare] = useState(false);
  const [job, setJob] = useState<{ done: number; total: number; part: number } | null>(null);
  const abort = useRef<AbortController | null>(null), fontsReady = useRef(0), [, tick] = useState(0);
  const pick = useFilePicker(`${ACCEPTED_TYPES},video/*`, true), pickLogo = useFilePicker('image/*,.svg');
  const item = items[Math.min(current, items.length - 1)], layer = layers.find(l => l.id === picked) ?? layers[layers.length - 1];

  useEffect(() => { if (items.length && !layers.length) { const first = saved.length ? saved : [applyPreset(createTextLayer(t.defaultWatermarkText), 'corner')]; reset(first); setPicked(first[first.length - 1].id); } }, [items.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (layers.length) setSaved(layers); }, [layers, setSaved]);
  useEffect(() => { const n = ++fontsReady.current; void ensureFonts(layers).then(() => { if (n === fontsReady.current) tick(x => x + 1); }); }, [layers.map(l => (l.kind === 'text' ? l.fontFamily + l.fontWeight : '')).join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const needed = [...new Set(layers.filter((l): l is LogoLayer => l.kind === 'logo').map(l => l.assetId))].join('|');
  useEffect(() => { for (const key of needed.split('|')) { const look = lookOf(key), logo = logos.find(l => l.id === look.id); if (logo && !assets.has(key)) void buildAsset(logo, look).then(a => setAssets(m => new Map(m).set(key, a))); } }, [needed, logos]); // eslint-disable-line react-hooks/exhaustive-deps

  const add = useCallback(async (files: File[]) => {
    for (const file of files) {
      const name = (file.name || 'image').replace(/\.[^.]+$/, '');
      try {
        if (isVideo(file)) { const m = await probeMedia(file); if (!m.video) throw new Error('no video'); const [thumb] = await thumbnails(file, 1, 160); setItems(l => [...l, { id: ++seq, file, name, video: true, thumb, width: m.width, height: m.height }]); continue; }
        if (!isSupportedImage(file)) throw new Error('type');
        const { bitmap: b } = await decodeFile(file), c = document.createElement('canvas'), k = Math.min(1, 240 / Math.max(b.width, b.height)); c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k)); c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height);
        const it: Item = { id: ++seq, file, name, video: false, thumb: c.toDataURL('image/jpeg', 0.8), width: b.width, height: b.height }; b.close(); setItems(l => [...l, it]);
      } catch { toast.error(`${file.name}: ${t.errorDecode}`); }
    }
  }, [t]);
  useHandoffIntake((f, _s, more) => void add([f, ...more]));
  useEffect(() => {
    if (!item) return; let on = true;
    const load = item.video ? thumbnails(item.file, 1, Math.min(1080, item.height)).then(async ([u]) => createImageBitmap(await (await fetch(u)).blob())) : decodeFile(item.file).then(d => d.bitmap);
    void load.then(source => { if (on) setShot(o => { o?.source.close(); return { id: item.id, source }; }); else source.close(); });
    return () => { on = false; };
  }, [item?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const patch = useCallback((id: string, p: Partial<Layer>) => setLayers(l => l.map(x => (x.id === id ? ({ ...x, ...p } as Layer) : x))), [setLayers]);
  const put = (p: Partial<TextLayer> | Partial<LogoLayer>) => patch(layer.id, p as Partial<Layer>);
  /** A new mark goes to a corner nobody is using yet. */
  const push = (l: Layer) => { const free = CORNERS.find(a => !layers.some(x => x.placement === 'anchor' && x.anchor === a)) ?? 'center'; setLayers(x => [...x, { ...l, anchor: free }]); setPicked(l.id); };
  const addLogo = async (file: Blob, name: string, tint = '') => { try { const logo = await readLogo(file, name), look = { tint, clear: false }; setLogos(l => [...l.slice(-3), logo]); const a = await buildAsset(logo, look); setAssets(m => new Map(m).set(a.id, a)); push(createLogoLayer(a.id, { placement: 'anchor', anchor: 'bottom-right', scale: 20 })); } catch { toast.error(t.errorLogo); } };
  const remove = (l: Layer) => { setLayers(x => x.filter(y => y.id !== l.id)); };
  useShortcuts({ 'mod+z': undo, 'shift+mod+z': redo });

  const shown = useMemo(() => (item ? fill(layers, item, Math.min(current, items.length - 1), lang) : []), [layers, item, current, items.length, lang]);
  const make = async (i: Item, n: number, onPart: (p: number) => void, signal: AbortSignal): Promise<{ blob: Blob; name: string }> => {
    const marks = fill(layers, i, n, lang);
    if (i.video) {
      const flat = marks.every(l => l.blend === 'normal'), empty = new OffscreenCanvas(1, 1); empty.getContext('2d'); let sheet: OffscreenCanvas | null = null;
      const blob = await convertVideo(i.file, { format: 'mp4', width: out.edge && Math.max(i.width, i.height) > out.edge ? Math.round((i.width * out.edge) / Math.max(i.width, i.height)) : undefined, onProgress: onPart, signal, paint: (g, w, h) => { if (!flat) { renderComposite(g, empty, w, h, marks, assets); return; } if (sheet?.width !== w) { sheet = new OffscreenCanvas(w, h); renderComposite(sheet.getContext('2d')!, empty, w, h, marks, assets); } g.drawImage(sheet!, 0, 0); } });
      return { blob, name: `${i.name}-${t.fileSuffix}.mp4` };
    }
    const { bitmap: b, mime } = await decodeFile(i.file), k = out.edge ? Math.min(1, out.edge / Math.max(b.width, b.height)) : 1, c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
    const type = out.format === 'keep' ? (EXT[mime] ? mime : 'image/jpeg') : out.format, g = c.getContext('2d')!; if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
    renderComposite(g, b, c.width, c.height, marks, assets); b.close();
    const blob = await new Promise<Blob>((ok, no) => c.toBlob(x => (x ? ok(x) : no(new Error('encode'))), type, out.quality / 100));
    return { blob, name: `${i.name}-${t.fileSuffix}.${EXT[type]}` };
  };
  const save = async (list: Item[]) => {
    const ctl = new AbortController(); abort.current = ctl; await ensureFonts(layers); const files: Array<{ blob: Blob; name: string }> = [];
    for (const [n, i] of list.entries()) { if (ctl.signal.aborted) break; setJob({ done: n, total: list.length, part: 0 }); try { files.push(await make(i, items.indexOf(i), part => setJob({ done: n, total: list.length, part }), ctl.signal)); } catch (e) { if (!ctl.signal.aborted) toast.error(`${i.name}: ${t.errorExport.replace('{msg}', String((e as Error).message ?? e))}`); } await new Promise(r => setTimeout(r)); }
    setJob(null); if (ctl.signal.aborted || !files.length) return;
    if (files.length === 1) { downloadBlob(files[0].blob, files[0].name); toast.success(`${files[0].name}, ${formatBytes(files[0].blob.size, lang)}`); return; }
    const { default: JSZip } = await import('jszip'), z = new JSZip(); files.forEach((f, n) => z.file(z.file(f.name) ? `${n + 1}-${f.name}` : f.name, f.blob)); downloadBlob(await z.generateAsync({ type: 'blob', compression: 'STORE' }), 'watermarked.zip');
  };

  if (!item) return <><Toaster closeLabel={ui.close} /><DropZone accept={`${ACCEPTED_TYPES},video/*`} multiple acceptPaste onFiles={f => void add(f)} icon={<Stamp />} title={t.dropTitle} hint={t.dropHint} buttonLabel={ui.chooseFiles} dropLabel={ui.dropNow} className="min-h-[26rem]" /></>;

  const look = layer?.kind === 'logo' ? lookOf(layer.assetId) : null, setLook = (p: Partial<{ tint: string; clear: boolean }>) => look && put({ assetId: keyFor(look.id, { ...look, ...p }) });
  const range = (label: string, value: number, min: number, max: number, on: (n: number) => void, unit = '') => <Row stack label={label} value={`${Math.round(value)}${unit}`}><Slider label={label} min={min} max={max} value={value} onChange={on} /></Row>;
  const source = shot?.id === item.id ? shot.source : null;
  return (
    <DropZone accept={`${ACCEPTED_TYPES},video/*`} multiple acceptPaste onFiles={f => void add(f)} dropLabel={ui.dropNow} className="border-0! bg-transparent! p-0! rounded-none! cursor-default block! text-start">
      <Toaster closeLabel={ui.close} />
      <div className="grid gap-5 lg:grid-cols-[21rem_minmax(0,1fr)] items-start">
        <aside className="space-y-4 max-lg:order-2">
          <div className="flex flex-wrap gap-1.5 items-center">
            {layers.map(l => <Chip key={l.id} active={l.id === layer?.id} onClick={() => setPicked(l.id)}><span className="inline-flex items-center gap-1.5 max-w-36">{l.kind === 'text' ? <Type className="w-3.5 h-3.5 shrink-0" /> : <ImageIcon className="w-3.5 h-3.5 shrink-0" />}<span className="truncate">{l.kind === 'text' ? l.text || t.textMark : t.logoMark}</span></span></Chip>)}
            <Menu trigger={p => <Button {...p} size="sm" icon={<Plus />}>{t.addMark}</Button>}>
              <MenuItem onClick={() => push(applyPreset(createTextLayer(t.defaultWatermarkText), 'corner'))}>{t.textMark}</MenuItem>
              <MenuItem onClick={async () => { const f = (await pickLogo())[0]; if (f) void addLogo(f, f.name); }}>{t.logoMark}</MenuItem>
              <MenuItem onClick={() => setSigning(true)}>{t.signMark}</MenuItem>
            </Menu>
          </div>
          {signing && <Group><div className="p-4"><Signature t={t} onCancel={() => setSigning(false)} onDone={b => { setSigning(false); void addLogo(b, t.signMark, '#ffffff'); }} /></div></Group>}
          {layer && !signing && <>
            <Group>
              {layer.kind === 'text' ? <div className="p-4 space-y-3">
                <TextInput aria-label={t.sectionContent} value={layer.text} onChange={e => put({ text: e.target.value })} placeholder={t.textPlaceholder} />
                <div className="flex flex-wrap gap-1.5">{[['{n}', t.varNumber], ['{date}', t.varDate], ['{file}', t.varName]].map(([v, l]) => <Chip key={v} onClick={() => put({ text: `${layer.text} ${v}`.trim() })}>{l}</Chip>)}</div>
                <div className="flex gap-2"><Select label={t.labelFont} className="flex-1" value={layer.fontFamily} onChange={fontFamily => put({ fontFamily })} options={STUDIO_FONTS.map(f => ({ value: fontStack(f.family), label: f.family }))} /><ColorInput label={t.labelColor} value={layer.color} onChange={color => put({ color })} /></div>
              </div> : look && <>
                <Row label={t.oneColor}><span className="flex gap-1.5">{['', '#ffffff', '#000000'].map(c => <button key={c} type="button" aria-label={c || ui.none} title={c || ui.none} aria-pressed={look.tint === c} onClick={() => setLook({ tint: c })} className={cx('ui-focus w-8 h-8 rounded-full cursor-pointer shadow-[inset_0_0_0_1px_rgba(128,128,128,.5)]', look.tint === c && 'ring-2 ring-acc ring-offset-2 ring-offset-ui-surface')} style={{ background: c || 'conic-gradient(#ff453a,#ffd60a,#30d158,#0a84ff,#bf5af2,#ff453a)' }} />)}</span></Row>
                <Row label={t.clearWhite}><Switch label={t.clearWhite} checked={look.clear} onChange={clear => setLook({ clear })} /></Row></>}
            </Group>
            <div className="grid grid-cols-4 gap-2">{PRESET_IDS.map(p => <StyleTile key={p} label={t[`preset_${p}`]} thumb={item.thumb} layers={fill([preset(layer, p)], item, current, lang)} assets={assets} onClick={() => patch(layer.id, preset(layer, p))} />)}</div>
            <Group>
              <Row label={t.repeat}><Switch label={t.repeat} checked={layer.placement === 'tile'} onChange={on => put({ placement: on ? 'tile' : 'anchor' })} /></Row>
              {layer.placement !== 'tile' ? <Row label={t.where} hint={t.whereHint}><span role="group" aria-label={t.where} className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-ui-fill">{ANCHORS.map(a => <button key={a} type="button" aria-label={t[`anchor_${a}`]} title={t[`anchor_${a}`]} aria-pressed={layer.placement === 'anchor' && layer.anchor === a} onClick={() => put({ placement: 'anchor', anchor: a })} className={cx('ui-focus w-7 h-6 rounded-md cursor-pointer', layer.placement === 'anchor' && layer.anchor === a ? 'bg-acc' : 'bg-ui-surface hover:bg-ui-border-strong')} />)}</span></Row>
                : range(t.spacing, layer.tile.gapX, 0, 300, n => put({ tile: { ...layer.tile, gapX: n, gapY: n * 2 } }), ' %')}
              {range(t.labelSize, layer.scale, 1, layer.kind === 'logo' ? 100 : 40, scale => put({ scale }))}
              {range(t.labelOpacity, layer.opacity * 100, 3, 100, n => put({ opacity: n / 100 }), ' %')}
              {layer.placement === 'tile' ? range(t.labelRotation, layer.tile.angle, -90, 90, angle => put({ tile: { ...layer.tile, angle } }), '°') : range(t.labelRotation, layer.rotation, -180, 180, rotation => put({ rotation }), '°')}
            </Group>
            <Disclosure title={t.fineTune}><div className="divide-y divide-ui-border">
              {layer.kind === 'text' && <>
                <Row label={t.labelStroke}><Toggle on={layer.stroke.enabled} label={t.labelStroke} color={layer.stroke.color} set={(enabled, color) => put({ stroke: { ...layer.stroke, enabled, color } })} /></Row>
                <Row label={t.labelShadow}><Switch label={t.labelShadow} checked={layer.shadow.enabled} onChange={enabled => put({ shadow: { ...layer.shadow, enabled } })} /></Row>
                <Row label={t.labelPlate}><Toggle on={layer.plate.enabled} label={t.labelPlate} color={/^#/.test(layer.plate.color) ? layer.plate.color : '#000000'} set={(enabled, color) => put({ plate: { ...layer.plate, enabled, color: enabled && !layer.plate.enabled ? layer.plate.color : color } })} /></Row>
                {range(t.labelWeight, layer.fontWeight, 300, 900, n => put({ fontWeight: Math.round(n / 100) * 100 }))}
                {range(t.labelTracking, layer.letterSpacing, -10, 60, letterSpacing => put({ letterSpacing }), ' %')}
              </>}
              {layer.placement === 'anchor' && range(t.labelMargin, layer.margin, 0, 20, margin => put({ margin }), ' %')}
              <Row label={t.labelBlend}><Select label={t.labelBlend} value={layer.blend} onChange={v => put({ blend: v as Layer['blend'] })} options={BLEND_MODES.map(b => ({ value: b, label: t[`blend_${b}`] }))} /></Row>
            </div></Disclosure>
            <Button fill variant="ghost" icon={<Trash2 />} onClick={() => remove(layer)}>{t.removeMark}</Button>
          </>}
        </aside>
        <section className="min-w-0 space-y-3">
          <div className="flex items-center gap-1"><Button size="icon-sm" variant="ghost" aria-label={ui.undo} title={ui.undo} disabled={!canUndo} icon={<Undo2 />} onClick={undo} /><Button size="icon-sm" variant="ghost" aria-label={ui.redo} title={ui.redo} disabled={!canRedo} icon={<Redo2 />} onClick={redo} />
            <Button size="sm" variant="ghost" aria-label={t.holdOriginal} title={t.holdOriginal} icon={<Eye />} onPointerDown={() => setBare(true)} onPointerUp={() => setBare(false)} onPointerLeave={() => setBare(false)}><span className="hidden sm:inline">{t.holdOriginal}</span></Button>
            <Button variant="primary" className="ms-auto" disabled={!!job || !layers.length} icon={<Download />} onClick={() => void save(items)}>{items.length > 1 ? `${ui.downloadAll} (${items.length})` : ui.download}</Button></div>
          {job && <div className="rounded-ui-lg bg-ui-surface shadow-ui-card p-4 flex items-center gap-4"><div className="flex-1"><Progress label={t.exportingTitle} value={((job.done + job.part) / job.total) * 100} /></div><span className="text-sm text-ui-muted tabular-nums">{job.done + 1} / {job.total}</span><Button size="sm" onClick={() => { abort.current?.abort(); setJob(null); }}>{t.stop}</Button></div>}
          <div className="h-[52vh] min-h-80 lg:h-[66vh] rounded-[1.75rem] bg-ui-surface shadow-ui-card p-4">{source ? <Stage source={source} width={item.width} height={item.height} layers={shown} assets={assets} selected={layer?.id ?? ''} bare={bare} onSelect={setPicked} onPatch={patch} label={item.name} turnLabel={t.labelRotation} sizeLabel={t.labelSize} /> : <div className="grid place-items-center h-full text-ui-muted">{ui.working}</div>}</div>
          <div className="flex gap-2 overflow-x-auto p-1 -m-1">
            {items.map((i, n) => <div key={i.id} className="relative shrink-0 group"><button type="button" aria-label={i.name} aria-pressed={i === item} onClick={() => setCurrent(n)} className={cx('ui-focus relative block h-20 rounded-xl overflow-hidden cursor-pointer', i === item ? 'ring-3 ring-acc' : 'opacity-80 hover:opacity-100')}><Mini item={i} layers={fill(layers, i, n, lang)} assets={assets} />{i.video && <Film className="absolute bottom-1.5 start-1.5 w-4 h-4 text-white drop-shadow" />}</button>
              <button type="button" aria-label={`${ui.remove}: ${i.name}`} onClick={() => { setItems(l => l.filter(x => x !== i)); setCurrent(c => Math.max(0, c > n ? c - 1 : c)); }} className="ui-focus absolute top-1 end-1 grid place-items-center w-6 h-6 rounded-full bg-black/60 text-white cursor-pointer sm:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"><X className="w-3 h-3" /></button></div>)}
            <button type="button" aria-label={ui.addMore} title={ui.addMore} onClick={async () => void add(await pick())} className="ui-focus shrink-0 grid place-items-center w-20 h-20 rounded-xl border border-dashed border-ui-border-strong text-ui-muted hover:text-ui-text cursor-pointer"><Plus className="w-5 h-5" /></button>
          </div>
          <Disclosure pad title={t.fileOptions}><div className="grid sm:grid-cols-3 gap-4 pt-1 text-sm">
            <label className="space-y-2">{ui.format}<Select label={ui.format} className="w-full" value={out.format} onChange={v => setOut(o => ({ ...o, format: v as Out['format'] }))} options={[{ value: 'keep', label: t.keepFormat }, { value: 'image/jpeg', label: 'JPG' }, { value: 'image/png', label: 'PNG' }, { value: 'image/webp', label: 'WebP' }]} /></label>
            <label className="space-y-2">{t.labelMaxSize}<Select label={t.labelMaxSize} className="w-full" value={String(out.edge)} onChange={v => setOut(o => ({ ...o, edge: Number(v) }))} options={[0, 3840, 2560, 1920, 1280, 1080].map(e => ({ value: String(e), label: e ? `${e} px` : t.sizeOriginal }))} /></label>
            <label className="space-y-2"><span className="flex justify-between">{t.labelQuality}<span className="text-ui-muted tabular-nums">{out.quality}</span></span><Slider label={t.labelQuality} min={40} max={100} value={out.quality} onChange={quality => setOut(o => ({ ...o, quality }))} /></label>
          </div></Disclosure>
        </section>
      </div>
      {!item.video && layers.length > 0 && <div className="mt-6"><NextSteps t={t} lang={lang} from="watermark-snap" steps={[['compresssnap', 'nextCompress'], ['cropsnap', 'nextCrop'], ['formatflow', 'nextFormat']]} getResult={() => make(item, current, () => {}, new AbortController().signal)} /></div>}
    </DropZone>
  );
}

const Toggle = ({ on, label, color, set }: { on: boolean; label: string; color: string; set: (on: boolean, color: string) => void }) => <span className="flex items-center gap-2">{on && <ColorInput label={label} value={color} onChange={c => set(true, c)} />}<Switch label={label} checked={on} onChange={v => set(v, color)} /></span>;

function useDrawn(thumb: string, layers: Layer[], assets: Map<string, LogoAsset>, height: number) {
  const ref = useRef<HTMLCanvasElement>(null), img = useRef<HTMLImageElement | null>(null), sign = JSON.stringify(layers);
  useEffect(() => {
    let on = true; const paint = (i: HTMLImageElement) => { const c = ref.current; if (!c || !on) return; c.height = height * 2; c.width = Math.max(1, Math.round((c.height * i.naturalWidth) / i.naturalHeight)); renderComposite(c.getContext('2d')!, i, c.width, c.height, layers, assets); };
    if (img.current?.src === thumb && img.current.complete) paint(img.current); else { const i = new Image(); i.onload = () => paint(i); i.src = thumb; img.current = i; }
    return () => { on = false; };
  }, [thumb, sign, assets, height]); // eslint-disable-line react-hooks/exhaustive-deps
  return ref;
}
function Mini({ item, layers, assets }: { item: Item; layers: Layer[]; assets: Map<string, LogoAsset> }) { return <canvas ref={useDrawn(item.thumb, layers, assets, 80)} className="block h-20 w-auto" aria-hidden="true" />; }
function StyleTile({ label, thumb, layers, assets, onClick }: { label: string; thumb: string; layers: Layer[]; assets: Map<string, LogoAsset>; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="ui-focus rounded-xl cursor-pointer text-xs text-ui-muted hover:text-ui-text"><canvas ref={useDrawn(thumb, layers, assets, 64)} aria-hidden="true" className="block w-full aspect-[4/3] object-cover rounded-xl mb-1.5" />{label}</button>;
}
