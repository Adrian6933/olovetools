import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Dices, Download, ImagePlus, Lock, LockOpen, Palette, Plus, Redo2, Undo2, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Code, CopyButton, DropZone, NextSteps, Segmented, Select, Slider, Toaster, copyText, cx, downloadBlob, toast, useFilePicker, usePersisted, useShortcuts, useUndo } from '../../components/ui';
import { useHandoffIntake } from '../../lib/useHandoff';
import { ACCEPTED_TYPES, decodeFile } from '../../lib/decodeImage';
import { InUse } from './components/InUse';
import { Photo, type Dot } from './components/Photo';
import { contrastRatio, harmony, nameColor, oklchToRgb, readableInk, rgbToHex, rgbToHsl, rgbToOklch, simulateCvd, type CvdType, type HarmonyKind, type RGB } from './lib/color';
import { disposeEngine, runHistogram } from './lib/engine';
import { EXPORT_EXTENSION, buildExport, slugs, type ExportFormat } from './lib/exporters';
import { drawCard, locate, toAse, toProcreate, type CardStyle } from './lib/files';
import { DEFAULT_FILTERS, solvePalette, type Filters, type Histogram } from './lib/quantize';

interface Swatch extends Dot { share: number; locked: boolean }
interface Pic { name: string; canvas: HTMLCanvasElement; data: ImageData; hist: Histogram }
type Mood = 'all' | 'vivid' | 'light' | 'dark';
type Style = 'hex' | 'rgb' | 'hsl' | 'oklch';
const MOODS: Record<Mood, Filters> = { all: DEFAULT_FILTERS, vivid: { ...DEFAULT_FILTERS, minChroma: 0.09 }, light: { ...DEFAULT_FILTERS, minLightness: 0.68 }, dark: { ...DEFAULT_FILTERS, maxLightness: 0.5 } };
const HARMONIES: HarmonyKind[] = ['complementary', 'analogous', 'triadic', 'splitComplementary', 'tetradic', 'monochrome'], VISIONS: CvdType[] = ['protanopia', 'deuteranopia', 'tritanopia'], MAX = 10;
const TEXTS: Array<[ExportFormat, string]> = [['css', 'CSS'], ['tailwind', 'Tailwind'], ['scss', 'SCSS'], ['json', 'JSON'], ['svg', 'SVG'], ['gpl', 'GIMP, Inkscape'], ['text', 'TXT']];
const hex = (c: RGB) => rgbToHex(c.r, c.g, c.b);
const write = (c: RGB, s: Style): string => { if (s === 'rgb') return `rgb(${c.r}, ${c.g}, ${c.b})`; if (s === 'hsl') { const h = rgbToHsl(c.r, c.g, c.b); return `hsl(${Math.round(h.h)}, ${Math.round(h.s)}%, ${Math.round(h.l)}%)`; } if (s === 'oklch') { const o = rgbToOklch(c.r, c.g, c.b); return `oklch(${(o.l * 100).toFixed(1)}% ${o.c.toFixed(3)} ${o.h.toFixed(1)})`; } return hex(c); };
const isStyle = (v: unknown): v is Style => ['hex', 'rgb', 'hsl', 'oklch'].includes(v as string);
const TINTS = [0.97, 0.92, 0.84, 0.74, 0.64, 0.54, 0.44, 0.34, 0.25, 0.17];
let seq = 0;

export default function ColorSnap({ lang, t }: ToolProps) {
  const ui = t.ui;
  const [pic, setPic] = useState<Pic | null>(null);
  const [busy, setBusy] = useState(false);
  const { value: list, set: setList, undo, redo, reset, canUndo, canRedo } = useUndo<Swatch[]>([], 400);
  const [mood, setMood] = useState<Mood>('all');
  const [picked, setPicked] = useState(0);
  const [style, setStyle] = usePersisted<Style>('colorsnap:style', 'hex', isStyle);
  const [vision, setVision] = useState<'normal' | CvdType>('normal');
  const [format, setFormat] = useState<ExportFormat>('css');
  const [card, setCard] = useState<CardStyle>('strip');
  const [turn, setTurn] = useState(0);
  const pick = useFilePicker(ACCEPTED_TYPES), dragged = useRef<number | null>(null), preview = useRef<HTMLCanvasElement>(null);
  useEffect(() => () => disposeEngine(), []);

  const solve = useCallback((p: Pic, size: number, m: Mood, keep: Swatch[]) => {
    const locked = keep.slice(0, size), found = solvePalette(p.hist, { size, quality: 'balanced', filters: MOODS[m], locked }).swatches, fresh = found.filter(c => !c.locked), spots = locate(p.data, [...locked, ...fresh]).slice(locked.length);
    if (!fresh.length && locked.length < size) toast.info(t.noneInMood);
    return [...locked.map(l => ({ ...l, share: found.find(f => f.locked && hex(f) === hex(l))?.share ?? l.share })), ...fresh.map((c, i) => ({ id: ++seq, r: Math.round(c.r), g: Math.round(c.g), b: Math.round(c.b), share: c.share, locked: false, ...spots[i] }))].sort((a, b) => rgbToOklch(b.r, b.g, b.b).l - rgbToOklch(a.r, a.g, a.b).l);
  }, [t]);
  const open = useCallback(async (f: File) => {
    setBusy(true);
    try {
      const { bitmap: b } = await decodeFile(f), hist = await runHistogram(b, 'balanced'), k = Math.min(1, 1600 / Math.max(b.width, b.height)), canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(b.width * k)); canvas.height = Math.max(1, Math.round(b.height * k));
      const g = canvas.getContext('2d', { willReadFrequently: true })!; g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, canvas.width, canvas.height); b.close();
      const p: Pic = { name: (f.name || 'image').replace(/\.[^.]+$/, ''), canvas, data: g.getImageData(0, 0, canvas.width, canvas.height), hist }, first = solve(p, 6, 'all', []);
      setPic(p); setMood('all'); reset(first); setPicked([...first].sort((x, y) => rgbToOklch(y.r, y.g, y.b).c - rgbToOklch(x.r, x.g, x.b).c)[0]?.id ?? 0);
    } catch { toast.error(t.error_decode); } finally { setBusy(false); }
  }, [t, solve, reset]);
  useHandoffIntake(f => void open(f));
  const again = (size: number, m: Mood) => { if (!pic) return; setMood(m); const next = solve(pic, size, m, list.filter(s => s.locked)); setList(next); if (!next.some(s => s.id === picked)) setPicked(next[0]?.id ?? 0); };
  const add = (c: RGB, at?: { x: number; y: number }) => { if (list.length >= MAX) { toast.info(t.full); return; } const id = ++seq; setList(l => [...l, { id, ...c, share: 0, locked: true, ...(at ?? (pic ? locate(pic.data, [c])[0] : { x: 0.5, y: 0.5 })) }]); setPicked(id); };
  const copy = async (text: string) => { if (await copyText(text)) toast.success(`${ui.copied}: ${text.length > 40 ? `${text.slice(0, 40)}…` : text}`); else toast.error(ui.failed); };
  useShortcuts({ 'mod+z': undo, 'shift+mod+z': redo });
  useEffect(() => { const c = preview.current; if (!c || !pic || !list.length) return; const id = setTimeout(() => { const d = drawCard(pic.canvas, list, card); c.width = d.width; c.height = d.height; c.getContext('2d')!.drawImage(d, 0, 0); }, 120); return () => clearTimeout(id); }, [pic, list, card]);

  const call = (c: RGB) => { const { hue, tone } = nameColor(c), h = t.colorNames[hue] as string, q = tone ? (t.colorTones[tone] as string) : '', s = !q ? h : ['es', 'fr', 'pt'].includes(lang) ? `${h} ${q}` : ['ja', 'zh'].includes(lang) ? `${q}${h}` : `${q} ${h}`; return s.charAt(0).toUpperCase() + s.slice(1); };
  const pairs = useMemo(() => list.flatMap((a, i) => list.slice(i + 1).map(b => ({ a, b, r: contrastRatio(a, b) }))).filter(p => p.r >= 3).sort((x, y) => y.r - x.r).slice(0, 8), [list]);

  if (!pic) return <><Toaster closeLabel={ui.close} /><DropZone accept={ACCEPTED_TYPES} acceptPaste onFiles={f => void open(f[0])} icon={<Palette />} title={busy ? ui.working : t.dropzonePrompt} hint={t.dropHint} buttonLabel={ui.chooseFile} dropLabel={ui.dropNow} className="min-h-[24rem]" /></>;
  const seen = (c: RGB) => (vision === 'normal' ? c : simulateCvd(c, vision)), now = list.find(s => s.id === picked) ?? list[0], o = now && rgbToOklch(now.r, now.g, now.b), names = slugs(list), text = buildExport(format, list, pic.name), heading = 'text-xl font-semibold tracking-tight';
  return (
    <DropZone accept={ACCEPTED_TYPES} acceptPaste onFiles={f => void open(f[0])} dropLabel={ui.dropNow} className="border-0! bg-transparent! p-0! rounded-none! cursor-default block! text-start">
      <Toaster closeLabel={ui.close} />
      <div className="space-y-10">
        <section className="space-y-4">
          <Photo canvas={pic.canvas} data={pic.data} dots={list} selected={now?.id ?? 0} onSelect={setPicked} onAdd={(x, y, c) => add(c, { x, y })} onMove={(id, x, y, c) => setList(l => l.map(s => (s.id === id ? { ...s, ...c, x, y, locked: true } : s)))} label={pic.name} dotLabel={t.dot} />
          <p className="text-center text-sm text-ui-muted">{t.photoHint}</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 justify-center">
            <Segmented label={t.mood} value={mood} onChange={m => again(Math.max(3, list.length), m)} options={(['all', 'vivid', 'light', 'dark'] as const).map(value => ({ value, label: t[`mood_${value}`] }))} />
            <label className="flex items-center gap-3 text-sm text-ui-muted">{t.sizeLabel}<Slider label={t.sizeLabel} min={2} max={MAX} value={list.length} onChange={n => again(n, mood)} className="w-32" /><span className="tabular-nums w-5 text-ui-text">{list.length}</span></label>
            <span className="flex gap-1"><Button size="icon-sm" variant="ghost" aria-label={ui.undo} title={ui.undo} disabled={!canUndo} icon={<Undo2 />} onClick={undo} /><Button size="icon-sm" variant="ghost" aria-label={ui.redo} title={ui.redo} disabled={!canRedo} icon={<Redo2 />} onClick={redo} /><Button size="sm" icon={<ImagePlus />} onClick={async () => { const f = (await pick())[0]; if (f) void open(f); }}>{t.changeImage}</Button></span>
          </div>
        </section>
        <section className="space-y-3">
          <ul className="flex max-md:flex-col rounded-[1.75rem] overflow-hidden md:h-80 ring-1 ring-ui-border">
            {list.map((s, i) => { const c = seen(s), ink = hex(readableInk(c)); return (
              <li key={s.id} draggable onDragStart={() => { dragged.current = s.id; }} onDragOver={e => { e.preventDefault(); const from = dragged.current; if (from === null || from === s.id) return; setList(l => { const m = l.find(x => x.id === from), rest = l.filter(x => x.id !== from); if (!m) return l; rest.splice(i, 0, m); return rest; }); }} onDragEnd={() => { dragged.current = null; }} style={{ background: hex(c), color: ink }} className="group relative flex-1 min-w-0 flex md:flex-col md:justify-end items-center md:items-stretch md:hover:flex-[1.35] transition-[flex] duration-200 motion-reduce:transition-none">
                <button type="button" onClick={() => { setPicked(s.id); void copy(write(s, style)); }} className="ui-focus flex-1 min-w-0 text-start p-4 md:pb-5 flex md:flex-col md:justify-end max-md:items-center gap-x-4 cursor-pointer"><span className="block font-mono font-semibold text-[15px] md:text-base truncate">{style === 'hex' ? hex(s) : write(s, style)}</span><span className="block text-sm truncate opacity-80">{call(s)}</span></button>
                <span className="flex md:absolute md:top-3 md:inset-x-3 max-md:pe-2 gap-1 md:opacity-0 group-hover:opacity-100 focus-within:opacity-100"><Icon label={s.locked ? t.unlock : t.lock} onClick={() => setList(l => l.map(x => (x.id === s.id ? { ...x, locked: !x.locked } : x)))}>{s.locked ? <Lock /> : <LockOpen />}</Icon><Icon label={`${ui.remove} ${hex(s)}`} onClick={() => setList(l => l.filter(x => x.id !== s.id))}><X /></Icon></span>
                {s.locked && <Lock aria-hidden="true" className="absolute max-md:hidden top-5 left-5 w-4 h-4 group-hover:hidden" />}
              </li>); })}
          </ul>
          <div className="flex flex-wrap items-center gap-3"><Segmented label={ui.format} value={style} onChange={setStyle} options={(['hex', 'rgb', 'hsl', 'oklch'] as const).map(value => ({ value, label: value.toUpperCase() }))} /><Button size="sm" icon={<Copy />} onClick={() => void copy(list.map(s => write(s, style)).join('\n'))}>{t.copyAll}</Button><span className="ms-auto flex items-center gap-2 text-sm text-ui-muted">{t.cvdTitle}<Select label={t.cvdTitle} value={vision} onChange={setVision} options={[{ value: 'normal', label: t.cvdNormal }, ...VISIONS.map(v => ({ value: v, label: t[`cvd_${v}`] }))]} /></span></div>
        </section>
        <section className="space-y-4"><div className="flex items-center gap-3"><h2 className={cx(heading, 'me-auto')}>{t.inUse}</h2><Button size="sm" icon={<Dices />} onClick={() => setTurn(n => n + 1)}>{t.shuffle}</Button></div>{list.length > 1 && <InUse colors={list.map(seen)} turn={turn} texts={{ title: t.sampleTitle, body: t.sampleBody, button: t.sampleButton, brand: t.sampleBrand, month: t.sampleMonth }} />}</section>
        {now && o && <section className="space-y-4">
          <h2 className={heading}>{t.around} <span className="font-mono">{hex(now)}</span></h2>
          <div className="flex rounded-[1.25rem] overflow-hidden h-20">{TINTS.map(l => { const c = oklchToRgb(l, o.c * Math.min(1, 1.25 - Math.abs(l - o.l)) * (l > 0.9 ? 0.5 : 1), o.h), h = hex({ r: Math.round(c.r), g: Math.round(c.g), b: Math.round(c.b) }); return <button key={l} type="button" aria-label={`${ui.copy} ${h}`} title={h} onClick={() => void copy(h)} className="ui-focus flex-1 cursor-pointer" style={{ background: h }} />; })}</div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">{HARMONIES.map(k => <div key={k}><p className="text-sm text-ui-muted mb-1.5">{t[`harmony_${k}`]}</p><div className="flex gap-1.5">{harmony(now, k).map((c, i) => <button key={i} type="button" aria-label={`${t.addToPalette} ${hex(c)}`} title={`${t.addToPalette} ${hex(c)}`} onClick={() => add(c)} className="ui-focus group flex-1 h-12 rounded-xl cursor-pointer grid place-items-center" style={{ background: hex(c), color: hex(readableInk(c)) }}><Plus className="w-4 h-4 opacity-0 group-hover:opacity-100" /></button>)}</div></div>)}</div>
        </section>}
        {pairs.length > 0 && <section className="space-y-4"><div><h2 className={heading}>{t.pairs}</h2><p className="text-ui-muted text-[15px]">{t.pairsHint}</p></div><div className="grid grid-cols-2 sm:grid-cols-4 gap-3">{pairs.map(({ a, b, r }) => <div key={`${a.id}-${b.id}`} className="rounded-[1.25rem] overflow-hidden text-center">{[[a, b], [b, a]].map(([bg, fg], i) => <p key={i} className="py-3 text-lg font-semibold" style={{ background: hex(seen(bg)), color: hex(seen(fg)) }}>{i ? `${r.toFixed(1)} : 1` : t.sampleWord}</p>)}<p className="py-2 text-xs bg-ui-surface text-ui-muted">{r >= 4.5 ? t.pairAll : t.pairBig}</p></div>)}</div></section>}
        <section className="grid lg:grid-cols-2 gap-6 items-start">
          <div className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5 space-y-4 min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className={cx(heading, 'me-auto')}>{t.takeIt}</h2><Select label={t.takeIt} value={format} onChange={setFormat} options={TEXTS.map(([value, label]) => ({ value, label }))} /><CopyButton text={text} label={ui.copy} /></div><div className="max-h-72 overflow-auto"><Code lang={format === 'json' ? 'json' : format === 'svg' ? 'markup' : 'css'} code={text} /></div>
            <div className="flex flex-wrap gap-2"><Button size="sm" icon={<Download />} onClick={() => downloadBlob(new Blob([text]), `${pic.name}-palette.${EXPORT_EXTENSION[format]}`)}>{ui.download}</Button><Button size="sm" onClick={() => downloadBlob(toAse(list, names), `${pic.name}.ase`)}>Adobe (.ase)</Button><Button size="sm" onClick={async () => downloadBlob(await toProcreate(list, pic.name), `${pic.name}.swatches`)}>Procreate</Button></div></div>
          <div className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5 space-y-4 min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className={cx(heading, 'me-auto')}>{t.shareIt}</h2><Segmented label={t.shareIt} value={card} onChange={setCard} options={(['strip', 'dots', 'polaroid'] as const).map(value => ({ value, label: t[`card_${value}`] }))} /></div><canvas ref={preview} aria-label={t.shareIt} role="img" className="block mx-auto max-w-full max-h-[26rem] rounded-xl shadow-lg" /><Button fill variant="primary" icon={<Download />} onClick={() => preview.current?.toBlob(b => b && downloadBlob(b, `${pic.name}-palette.png`))}>{t.downloadCard}</Button></div>
        </section>
        <NextSteps t={t} lang={lang} from="colorsnap" steps={[['hex-to-rgb', 'nextHex'], ['css-designer', 'nextCss'], ['compresssnap', 'nextCompress']]} getResult={() => new Promise(ok => preview.current!.toBlob(b => ok({ blob: b!, name: `${pic.name}-palette.png` })))} />
      </div>
    </DropZone>
  );
}
const Icon = ({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) => <button type="button" aria-label={label} title={label} onClick={onClick} className="ui-focus grid place-items-center w-9 h-9 rounded-full cursor-pointer hover:bg-black/15 [&_svg]:w-4 [&_svg]:h-4">{children}</button>;
