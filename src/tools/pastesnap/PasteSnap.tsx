import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ClipboardPaste, Copy, Crop, Download, EyeOff, MoveUpRight, Plus, Square, Undo2, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Chip, DropZone, Group, Kbd, Menu, MenuItem, NextSteps, Row, Segmented, Select, Slider, Switch, Toaster, cx, downloadBlob, formatBytes, toast, useFilePicker, usePersisted, useShortcuts } from '../../components/ui';
import { useHandoffIntake } from '../../lib/useHandoff';
import { ACCEPTED_TYPES, decodeFile, isSupportedImage } from '../../lib/decodeImage';
import { encodeBitmap } from './lib/encode';
import { FORMATS, getFormat, supportedFormats, type FormatId } from './lib/formats';
import { BACKDROPS, PLAIN, backdropCss, drawFrame, layoutOf, stitch, toPdf, type Box, type Look, type Mark } from './lib/frame';

interface Shot { id: number; name: string; bitmap: ImageBitmap; thumb: string; crop: Box; marks: Mark[]; size: number }
interface Out { format: FormatId; quality: number; max: number; auto: boolean }
type Tool = 'hide' | 'box' | 'arrow' | 'crop';
const TOOLS: Array<[Tool, React.ReactNode]> = [['hide', <EyeOff key="h" />], ['box', <Square key="b" />], ['arrow', <MoveUpRight key="a" />], ['crop', <Crop key="c" />]];
const INKS = ['#ff3b30', '#ffcc00', '#0a84ff', '#ffffff', '#000000'];
const isOut = (v: unknown): v is Out => !!v && FORMATS.some(f => f.id === (v as Out).format) && typeof (v as Out).quality === 'number';
let seq = 0;

export default function PasteSnap({ lang, t }: ToolProps) {
  const ui = t.ui;
  const [shots, setShots] = useState<Shot[]>([]);
  const [current, setCurrent] = useState(0);
  const [tool, setTool] = useState<Tool>('hide');
  const [ink, setInk] = useState(INKS[0]);
  const [look, setLook] = useState<Look>(PLAIN);
  const [out, setOut] = usePersisted<Out>('pastesnap:out', { format: 'png', quality: 85, max: 0, auto: false }, isOut);
  const [formats, setFormats] = useState<FormatId[]>(['png', 'jpeg', 'webp']);
  const [live, setLive] = useState<Box | null>(null);
  const [mac, setMac] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null), start = useRef<{ x: number; y: number } | null>(null), auto = useRef(out); auto.current = out;
  const all = useRef(shots); all.current = shots;
  const pick = useFilePicker(ACCEPTED_TYPES, true);
  const shot = shots[Math.min(current, shots.length - 1)];

  useEffect(() => { setMac(/Mac|iPhone|iPad/.test(navigator.platform)); supportedFormats().then(s => setFormats(FORMATS.map(f => f.id).filter(id => s.has(id)))); return () => all.current.forEach(s => s.bitmap.close()); }, []);

  const produce = useCallback(async (s: Shot, l: Look, o: Out, color: string) => {
    const c = document.createElement('canvas');
    drawFrame(c, s.bitmap, s.crop, s.marks, l, color);
    const { blob } = await encodeBitmap(await createImageBitmap(c), { format: o.format, quality: o.quality / 100, maxDimension: o.max, background: '#ffffff' });
    return { blob, name: `${s.name}.${getFormat(o.format).ext}` };
  }, []);

  const add = useCallback(async (files: File[]) => {
    const fresh: Shot[] = [];
    for (const f of files) {
      if (!isSupportedImage(f)) { toast.error(`${f.name} ${t.rejectUnsupported}`); continue; }
      try {
        const { bitmap } = await decodeFile(f), k = 160 / Math.max(bitmap.width, bitmap.height), c = Object.assign(document.createElement('canvas'), { width: Math.max(1, bitmap.width * k), height: Math.max(1, bitmap.height * k) });
        c.getContext('2d')!.drawImage(bitmap, 0, 0, c.width, c.height);
        const generic = !f.name || /^image\.\w+$/i.test(f.name), d = new Date(), p = (n: number) => String(n).padStart(2, '0');
        fresh.push({ id: ++seq, name: generic ? `${t.fileStem}-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}` : f.name.replace(/\.[^.]+$/, ''), bitmap, thumb: c.toDataURL(), crop: { x: 0, y: 0, w: bitmap.width, h: bitmap.height }, marks: [], size: f.size });
      } catch { toast.error(`${f.name} ${t.rejectDecode}`); }
    }
    if (!fresh.length) return;
    setShots(o => { setCurrent(o.length + fresh.length - 1); return [...o, ...fresh]; });
    if (auto.current.auto) for (const s of fresh) { const r = await produce(s, PLAIN, auto.current, INKS[0]); downloadBlob(r.blob, r.name); }
  }, [t, produce]);
  useHandoffIntake((f, _from, more) => void add([f, ...more]));

  const paste = async () => {
    try {
      const files: File[] = [];
      for (const item of await navigator.clipboard.read()) { const type = item.types.find(x => x.startsWith('image/')); if (type) files.push(new File([await item.getType(type)], 'image.png', { type })); }
      if (files.length) void add(files); else toast.info(t.clipboardEmpty);
    } catch { toast.error(t.clipboardDenied); }
  };

  useEffect(() => {
    if (!shot || !canvas.current) return;
    const marks = live && tool !== 'crop' ? [...shot.marks, { id: -1, kind: tool, ...live } as Mark] : shot.marks;
    const id = requestAnimationFrame(() => {
      const c = canvas.current;
      if (!c) return;
      const l = drawFrame(c, shot.bitmap, shot.crop, marks, look, ink);
      if (live && tool === 'crop') { const g = c.getContext('2d')!, x = l.x + live.x - shot.crop.x, y = l.y + live.y - shot.crop.y; g.save(); g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.rect(0, 0, c.width, c.height); g.rect(x, y, live.w, live.h); g.fill('evenodd'); g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, c.width / 500); g.strokeRect(x, y, live.w, live.h); g.restore(); }
    });
    return () => cancelAnimationFrame(id);
  }, [shot, look, live, tool, ink]);

  const patch = (p: Partial<Shot>) => setShots(l => l.map(s => (s.id === shot.id ? { ...s, ...p } : s)));
  const at = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect(), l = layoutOf(shot.crop.w, shot.crop.h, look), clampTo = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
    return { x: clampTo(((e.clientX - r.left) / r.width) * l.width - l.x + shot.crop.x, shot.crop.x, shot.crop.x + shot.crop.w), y: clampTo(((e.clientY - r.top) / r.height) * l.height - l.y + shot.crop.y, shot.crop.y, shot.crop.y + shot.crop.h) };
  };
  const drop = () => {
    const b = live; start.current = null; setLive(null);
    if (!b || Math.hypot(b.w, b.h) < 8) return;
    if (tool === 'crop') { const c = { x: Math.round(Math.min(b.x, b.x + b.w)), y: Math.round(Math.min(b.y, b.y + b.h)), w: Math.round(Math.abs(b.w)), h: Math.round(Math.abs(b.h)) }; if (c.w > 4 && c.h > 4) { patch({ crop: c }); setTool('hide'); } }
    else patch({ marks: [...shot.marks, { id: ++seq, kind: tool, ...b }] });
  };
  const touched = !!shot && (shot.marks.length > 0 || shot.crop.w < shot.bitmap.width || shot.crop.h < shot.bitmap.height);
  const undo = () => { if (!shot) return; if (shot.marks.length) patch({ marks: shot.marks.slice(0, -1) }); else patch({ crop: { x: 0, y: 0, w: shot.bitmap.width, h: shot.bitmap.height } }); };
  const save = async () => { const r = await produce(shot, look, out, ink); downloadBlob(r.blob, r.name); toast.success(`${r.name}, ${formatBytes(r.blob.size, lang)}`); };
  const copy = async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': produce(shot, look, { ...out, format: 'png', max: 0 }, ink).then(r => r.blob) })]); toast.success(ui.copied); } catch { toast.error(t.copyFail); } };
  const canvases = () => shots.map(s => { const c = document.createElement('canvas'); drawFrame(c, s.bitmap, s.crop, s.marks, look, ink); return c; });
  const together = async (how: 'v' | 'h' | 'pdf' | 'zip') => {
    if (how === 'pdf') { downloadBlob(await toPdf(canvases()), `${shots[0].name}.pdf`); return; }
    if (how === 'zip') { const { default: JSZip } = await import('jszip'), z = new JSZip(), used = new Set<string>(); for (const s of shots) { const r = await produce(s, look, out, ink); let n = r.name; for (let i = 2; used.has(n); i++) n = r.name.replace(/(\.\w+)$/, `-${i}$1`); used.add(n); z.file(n, r.blob); } downloadBlob(await z.generateAsync({ type: 'blob' }), 'images.zip'); return; }
    const c = stitch(canvases(), how === 'v'), { blob } = await encodeBitmap(await createImageBitmap(c), { format: out.format, quality: out.quality / 100, maxDimension: out.max, background: '#ffffff' });
    downloadBlob(blob, `${shots[0].name}-${shots.length}.${getFormat(out.format).ext}`);
  };
  const remove = (i: number) => { shots[i].bitmap.close(); setShots(l => l.filter((_, k) => k !== i)); setCurrent(c => Math.max(0, c >= i ? c - 1 : c)); };

  useShortcuts({ 'mod+z': undo, 'mod+s': () => { if (shot) void save(); }, 'mod+c': () => { if (shot && !getSelection()?.toString()) void copy(); } });

  if (!shot) return (
    <>
      <Toaster closeLabel={ui.close} />
      <DropZone accept={ACCEPTED_TYPES} multiple acceptPaste onFiles={f => void add(f)} title={t.dropPrompt} dropLabel={ui.dropNow} className="min-h-[24rem] cursor-default">
        <div className="flex flex-col items-center text-center gap-6 py-10 px-6">
          <div aria-hidden="true" className="flex items-end gap-3">{[mac ? '⌘' : 'Ctrl', 'V'].map(k => <kbd key={k} className="grid place-items-center h-20 min-w-20 px-5 rounded-[1.25rem] bg-ui-raised text-2xl font-semibold text-ui-text shadow-[inset_0_-5px_0_rgb(128_128_128/.28),0_0_0_1px_rgb(128_128_128/.22)]">{k}</kbd>)}</div>
          <div><p className="text-xl font-semibold">{t.pasteTitle}</p><p className="mt-1 text-[15px] text-ui-muted text-balance">{t.pasteHint}</p></div>
          <div className="flex flex-wrap justify-center gap-2"><Button variant="primary" icon={<ClipboardPaste />} onClick={() => void paste()}>{t.pasteBtn}</Button><Button onClick={async () => void add(await pick())}>{ui.chooseFiles}</Button></div>
          <label className="flex items-center gap-3 text-sm text-ui-muted cursor-pointer"><Switch label={t.autoSave} checked={out.auto} onChange={v => setOut(o => ({ ...o, auto: v }))} />{t.autoSave}</label>
        </div>
      </DropZone>
    </>
  );

  const def = getFormat(out.format);
  return (
    <DropZone accept={ACCEPTED_TYPES} multiple acceptPaste onFiles={f => void add(f)} dropLabel={ui.dropNow} className="border-0! bg-transparent! p-0! rounded-none! cursor-default block!">
      <Toaster closeLabel={ui.close} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem] items-start text-start lg:-mx-24 xl:-mx-32">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Segmented label={t.toolsLabel} value={tool} onChange={setTool} options={TOOLS.map(([id, icon]) => ({ value: id, label: <>{icon}<span className="max-sm:hidden">{t[`tool_${id}`]}</span></>, ariaLabel: t[`tool_${id}`] }))} />
            {(tool === 'box' || tool === 'arrow') && <div className="flex gap-1.5" role="group" aria-label={ui.color}>{INKS.map(c => <button key={c} type="button" aria-label={c} aria-pressed={ink === c} onClick={() => setInk(c)} className={cx('ui-focus w-7 h-7 rounded-full cursor-pointer shadow-[inset_0_0_0_1px_rgba(128,128,128,.4)]', ink === c && 'ring-2 ring-ui-text ring-offset-2 ring-offset-ui-bg')} style={{ background: c }} />)}</div>}
            <Button size="icon-sm" variant="ghost" className="ms-auto" aria-label={ui.undo} title={ui.undo} disabled={!touched} icon={<Undo2 />} onClick={undo} />
          </div>
          <div className="rounded-ui-xl bg-ui-surface shadow-ui-card p-3 grid place-items-center ui-checker min-h-64">
            <canvas ref={canvas} role="img" aria-label={shot.name} className="max-w-full max-h-[62vh] rounded-ui-sm touch-none cursor-crosshair shadow-ui-card"
              onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); start.current = at(e); }}
              onPointerMove={e => { const s = start.current; if (!s) return; const p = at(e); setLive({ ...s, w: p.x - s.x, h: p.y - s.y }); }}
              onPointerUp={drop} onPointerCancel={() => { start.current = null; setLive(null); }} />
          </div>
          <p className="text-[13px] text-ui-muted text-center">{t[`tip_${tool}`]}</p>
          <div className="flex gap-2 overflow-x-auto p-1 -m-1">
            {shots.map((s, i) => (
              <div key={s.id} className="relative shrink-0 group"><button type="button" aria-label={s.name} aria-pressed={s === shot} onClick={() => setCurrent(i)} className={cx('ui-focus block w-20 h-16 rounded-xl overflow-hidden bg-ui-fill cursor-pointer', s === shot && 'ring-2 ring-acc')}><img src={s.thumb} alt="" className="w-full h-full object-cover" /></button>
                <button type="button" aria-label={`${t.removeBtn}: ${s.name}`} onClick={() => remove(i)} className="ui-focus absolute top-1 end-1 grid place-items-center w-6 h-6 rounded-full bg-black/60 text-white cursor-pointer sm:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"><X className="w-3 h-3" /></button></div>
            ))}
            <button type="button" aria-label={ui.addMore} title={ui.addMore} onClick={async () => void add(await pick())} className="ui-focus shrink-0 grid place-items-center w-20 h-16 rounded-xl border border-dashed border-ui-border-strong text-ui-muted cursor-pointer hover:text-ui-text"><Plus className="w-5 h-5" /></button>
          </div>
        </div>

        <aside className="space-y-4">
          <Group>
            <div className="p-4 space-y-3">
              <input value={shot.name} onChange={e => patch({ name: e.target.value.replace(/[\\/:*?"<>|]/g, '') })} aria-label={ui.fileName} className="ui-focus w-full h-11 rounded-ui-sm bg-ui-fill px-3.5 text-[15px] outline-none" />
              <Button fill variant="primary" icon={<Download />} onClick={() => void save()}>{ui.download}</Button>
              <Button fill icon={<Copy />} onClick={() => void copy()}>{t.copyImage}</Button>
              {shots.length > 1 && <Menu align="end" trigger={p => <Button {...p} fill variant="ghost">{t.allTogether.replace('{n}', String(shots.length))}</Button>}><MenuItem onClick={() => void together('zip')}>ZIP</MenuItem><MenuItem onClick={() => void together('pdf')}>PDF</MenuItem><MenuItem onClick={() => void together('v')}>{t.stackV}</MenuItem><MenuItem onClick={() => void together('h')}>{t.stackH}</MenuItem></Menu>}
            </div>
            <Row label={t.format}><Select label={t.format} value={out.format} onChange={format => setOut(o => ({ ...o, format }))} options={formats.map(f => ({ value: f, label: f === 'jpeg' ? 'JPG' : f === 'webp' ? 'WebP' : f.toUpperCase() }))} /></Row>
            {def.lossy && <Row stack label={t.labelQuality} value={`${out.quality}`}><Slider label={t.labelQuality} min={30} max={100} value={out.quality} onChange={quality => setOut(o => ({ ...o, quality }))} /></Row>}
            <Row label={t.labelMaxSize}><Select label={t.labelMaxSize} value={String(out.max)} onChange={v => setOut(o => ({ ...o, max: Number(v) }))} options={[['0', t.sizeOriginal], ['2560', '2560 px'], ['1920', '1920 px'], ['1280', '1280 px'], ['800', '800 px']].map(([value, label]) => ({ value, label }))} /></Row>
            <Row label={t.autoSave}><Switch label={t.autoSave} checked={out.auto} onChange={v => setOut(o => ({ ...o, auto: v }))} /></Row>
          </Group>
          <Group title={t.backdrop}>
            <div className="p-4 grid grid-cols-5 gap-2">
              <button type="button" aria-label={ui.none} aria-pressed={!look.bg} onClick={() => setLook(PLAIN)} className={cx('ui-focus aspect-square rounded-full cursor-pointer grid place-items-center bg-ui-fill text-ui-muted', !look.bg && 'ring-2 ring-acc')}><X className="w-4 h-4" /></button>
              {Object.keys(BACKDROPS).map(k => <button key={k} type="button" aria-label={k} aria-pressed={look.bg === k} onClick={() => setLook(l => (l.bg ? { ...l, bg: k } : { bg: k, pad: 8, radius: 3, shadow: 60, ratio: '' }))} className={cx('ui-focus aspect-square rounded-full cursor-pointer shadow-[inset_0_0_0_1px_rgba(128,128,128,.35)]', look.bg === k && 'ring-2 ring-acc ring-offset-2 ring-offset-ui-surface')} style={{ background: backdropCss(k) }} />)}
            </div>
            {look.bg && <>
              <Row stack label={t.margin}><Slider label={t.margin} min={0} max={30} value={look.pad} onChange={pad => setLook(l => ({ ...l, pad }))} /></Row>
              <Row stack label={t.corners}><Slider label={t.corners} min={0} max={12} step={0.5} value={look.radius} onChange={radius => setLook(l => ({ ...l, radius }))} /></Row>
              <Row stack label={t.shadow}><Slider label={t.shadow} min={0} max={120} value={look.shadow} onChange={shadow => setLook(l => ({ ...l, shadow }))} /></Row>
              <div className="p-4 flex flex-wrap gap-1.5">{['', '1:1', '4:5', '16:9', '9:16'].map(r => <Chip key={r} active={look.ratio === r} onClick={() => setLook(l => ({ ...l, ratio: r }))}>{r || ui.auto}</Chip>)}</div>
            </>}
          </Group>
          <p className="text-[13px] text-ui-muted text-center tabular-nums">{shot.crop.w} × {shot.crop.h} px <Kbd>{mac ? '⌘' : 'Ctrl'} S</Kbd></p>
        </aside>
      </div>
      <div className="mt-6"><NextSteps t={t} lang={lang} from="pastesnap" steps={[['compresssnap', 'nextCompress'], ['cleansnap', 'nextClean'], ['watermark-snap', 'nextWatermark'], ['meme-bolt', 'nextMeme']]} getResult={async () => produce(shot, look, out, ink)} /></div>
    </DropZone>
  );
}
