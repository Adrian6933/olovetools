import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Anchor, Apple, Award, Bike, Bird, Book, Box, Brush, Camera, Car, Cat, Cloud, Coffee, Compass, Crown, Diamond, Dices, Dog, Download, Dumbbell, Feather, Flame, Flower2, Gamepad2, Ghost, Gift, Globe, Heart, House, Leaf, Lightbulb, Mountain, Music, PawPrint, Pizza, Plane, Rocket, Scissors, Shield, ShoppingBag, Sparkles, Star, Sun, Trees, Utensils, Wrench, Zap } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Code, ColorInput, CopyButton, Disclosure, DropZone, Group, NextSteps, Row, Segmented, Select, Slider, Switch, TextInput, Toaster, cx, downloadBlob, formatBytes, toast, useFilePicker, usePersisted } from '../../components/ui';
import { useHandoffIntake } from '../../lib/useHandoff';
import { STUDIO_FONTS, fontStack, loadFont } from '../../lib/studioFonts';
import { BrowserTabs, HomeScreen, SearchResult, type Frames } from './components/Previews';
import { canvasToBlob, canvasToImageData, frameAt, renderMaster } from './lib/engine';
import { buildIco } from './lib/ico';
import { ALL_ASSETS, ASSET_FILES, DEFAULT_ASSETS, buildPack, buildSnippet, buildSvg } from './lib/pack';
import { ACCEPTED, loadSource } from './lib/source';
import type { AssetId, IconSettings, ShapeKind, SourceImage } from './types';

type From = 'image' | 'text' | 'emoji' | 'icon';
interface Draft { from: From; icon: string; s: IconSettings; files: AssetId[] }
const ICONS = [Zap, Rocket, Heart, Star, Flame, Leaf, Coffee, Camera, Music, Book, Cat, Dog, PawPrint, Bird, Globe, Compass, Mountain, Trees, Flower2, Sun, Cloud, House, ShoppingBag, Gift, Pizza, Utensils, Apple, Dumbbell, Bike, Car, Plane, Anchor, Gamepad2, Ghost, Crown, Diamond, Award, Shield, Lightbulb, Sparkles, Feather, Brush, Scissors, Wrench, Box];
const EMOJI = [...'🚀⚡🔥🌿☕🎧📷🎮🍕🍋🥑🐱🐶🦊🐝🦄🌈🌙🪴🏠💡💎🎨📚✈️🏔️🎁🧠🍀🎯'.matchAll(/\p{Extended_Pictographic}\uFE0F?/gu)].map(m => m[0]);
/** Plate, second colour for the gradient, and what goes on top. */
const LOOKS: Array<[string, string, string]> = [['#0a84ff', '#5e5ce6', '#ffffff'], ['#111111', '#3a3a3c', '#ffffff'], ['#ff375f', '#ff9f0a', '#ffffff'], ['#30d158', '#0fa3b1', '#ffffff'], ['#ffd60a', '#ff9f0a', '#1c1c1e'], ['#bf5af2', '#5e5ce6', '#ffffff'], ['#fff4e0', '#ffd8c2', '#c2410c'], ['#ffffff', '#e5e7eb', '#111111']];
const SHAPES: ShapeKind[] = ['squircle', 'circle', 'rounded', 'square', 'none'];
const ROUND: Record<ShapeKind, string> = { squircle: 'rounded-[32%]', circle: 'rounded-full', rounded: 'rounded-[20%]', square: '', none: 'rounded-md border-2 border-dashed border-current bg-transparent!' };
const FIRST: IconSettings = { mode: 'emoji', emoji: '🚀', text: 'O', textColor: '#ffffff', fontFamily: fontStack('Inter'), fontWeight: 800, fontScale: 70, shape: 'squircle', fill: 'gradient', bgColor: '#0a84ff', bgColor2: '#5e5ce6', gradientAngle: 135, padding: 14, borderWidth: 0, borderColor: '#ffffff', offsetX: 0, offsetY: 0, scale: 1, rotation: 0, trim: true, clipToShape: true, appleBg: '#ffffff', sharpenSmall: true, appName: '', appShortName: '', themeColor: '#0a84ff', darkWhite: false };
const isDraft = (v: unknown): v is Draft => { const d = v as Draft; return !!d?.s && ['image', 'text', 'emoji', 'icon'].includes(d.from) && typeof d.icon === 'string' && Array.isArray(d.files) && Object.keys(FIRST).every(k => typeof d.s[k as keyof IconSettings] === typeof FIRST[k as keyof IconSettings]); };
const any = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];
/** A plate that is not see-through has to fill the whole square on iOS, so its own colour goes underneath. */
const ready = (s: IconSettings, name: string): IconSettings => ({ ...s, appName: s.appName || name, appShortName: (s.appName || name).slice(0, 12), themeColor: s.shape === 'none' ? '#ffffff' : s.bgColor, appleBg: s.shape === 'none' ? s.appleBg : s.bgColor });

export default function FaviconBolt({ lang, t }: ToolProps) {
  const ui = t.ui;
  const [d, setD] = usePersisted<Draft>('faviconbolt:draft', { from: 'emoji', icon: '', s: FIRST, files: DEFAULT_ASSETS }, isDraft);
  const [upload, setUpload] = useState<SourceImage | null>(null), [drawn, setDrawn] = useState<SourceImage | null>(null);
  const [frames, setFrames] = useState<Frames | null>(null);
  const [busy, setBusy] = useState(false);
  const [guide, setGuide] = useState('html');
  const pick = useFilePicker(ACCEPTED), grid = useRef<HTMLDivElement>(null), drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const { from } = d, set = useCallback((p: Partial<IconSettings>) => setD(o => ({ ...o, s: { ...o.s, ...p } })), [setD]);
  const source = from === 'image' ? upload : from === 'icon' ? drawn : null, blank = from === 'image' && !upload;
  const s: IconSettings = { ...ready(d.s, t.sampleName), mode: from === 'image' || from === 'icon' ? 'image' : from };

  const open = useCallback(async (f: File) => { const r = await loadSource(f); if ('error' in r) { toast.error(t[`error_${r.error}`]); return; } setUpload(r.source); setD(o => ({ ...o, from: 'image', s: { ...o.s, scale: 1, offsetX: 0, offsetY: 0, rotation: 0, shape: 'none', padding: 0 } })); }, [t, setD]);
  useHandoffIntake(f => void open(f));
  useEffect(() => { if (from === 'icon' && !d.icon) { const svg = grid.current?.querySelector('svg'); if (svg) setD(o => ({ ...o, icon: svg.outerHTML })); } }, [from, d.icon, setD]);
  useEffect(() => { if (!d.icon) return; let on = true; const svg = d.icon.replace(/ class="[^"]*"/, '').replace(/width="\d+" height="\d+"/, 'width="512" height="512"').replaceAll('currentColor', d.s.textColor); void loadSource(new File([svg], 'icon.svg', { type: 'image/svg+xml' })).then(r => { if (on && 'source' in r) setDrawn(r.source); }); return () => { on = false; }; }, [d.icon, d.s.textColor]);
  const key = JSON.stringify(s);
  useEffect(() => {
    if (blank || (from === 'icon' && !source)) { setFrames(null); return; } let on = true; const made: string[] = [];
    const id = setTimeout(async () => {
      if (from === 'text') await loadFont(d.s.fontFamily.split('"')[1] ?? 'Inter', d.s.fontWeight, d.s.text);
      const m = renderMaster({ settings: s, source }), a = renderMaster({ settings: s, source, flattenTo: s.appleBg }), r = renderMaster({ settings: s, source, maskable: true, flattenTo: s.appleBg });
      const [s16, s32, s48, big, apple, round] = await Promise.all([[m, 16], [m, 32], [m, 48], [m, 512], [a, 180], [r, 192]].map(async ([c, n]) => { const u = URL.createObjectURL(await canvasToBlob(frameAt(c as typeof m, n as number, true))); made.push(u); return u; }));
      if (on) setFrames({ s16, s32, s48, big, apple, round });
    }, 60);
    return () => { on = false; clearTimeout(id); setTimeout(() => made.forEach(u => URL.revokeObjectURL(u)), 1500); };
  }, [key, source, from, blank]); // eslint-disable-line react-hooks/exhaustive-deps

  const surprise = () => { const [bgColor, bgColor2, textColor] = any(LOOKS); const kind = any(['emoji', 'icon', 'text'] as const), icons = grid.current?.querySelectorAll('svg'); setD(o => ({ ...o, from: kind, icon: icons?.length ? any([...icons]).outerHTML : o.icon, s: { ...o.s, emoji: any(EMOJI), fontFamily: fontStack(any(STUDIO_FONTS.slice(0, 7)).family), bgColor, bgColor2, textColor, fill: any(['solid', 'gradient'] as const), shape: any(SHAPES.slice(0, 3)), rotation: 0, offsetX: 0, offsetY: 0, scale: 1, padding: 14 } })); };
  const save = async (kind: 'zip' | 'ico' | 'svg' | 'png') => {
    if (busy) return; setBusy(true);
    try {
      if (kind === 'zip') { const p = await buildPack(s, source, d.files); downloadBlob(p.zip, 'favicon.zip'); toast.success(`favicon.zip, ${formatBytes(p.bytes, lang)}`); return; }
      const m = renderMaster({ settings: s, source });
      downloadBlob(kind === 'png' ? await canvasToBlob(frameAt(m, 512, false)) : kind === 'ico' ? buildIco([16, 32, 48].map(size => ({ size, pixels: canvasToImageData(frameAt(m, size, true)) }))) : new Blob([await buildSvg(s, source, m)], { type: 'image/svg+xml' }), `favicon.${kind}`);
    } catch { toast.error(t.error_generate); } finally { setBusy(false); }
  };
  const code = buildSnippet(s, new Set(d.files)), name = s.appName;
  const range = (label: string, value: number, min: number, max: number, on: (n: number) => void, unit = ' %') => <Row stack label={label} value={`${Math.round(value)}${unit}`}><Slider label={label} min={min} max={max} value={value} onChange={on} /></Row>;
  return (
    <DropZone accept={ACCEPTED} acceptPaste onFiles={f => void open(f[0])} dropLabel={ui.dropNow} className="border-0! bg-transparent! p-0! rounded-none! cursor-default block! text-start">
      <Toaster closeLabel={ui.close} />
      <div className="grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)] items-start">
        <aside className="space-y-4">
          <Segmented fill label={t.source} value={from} onChange={v => setD(o => ({ ...o, from: v, s: v !== 'image' && o.s.shape === 'none' ? { ...o.s, shape: 'squircle', padding: 14 } : o.s }))} options={[{ value: 'emoji', label: t.label_mode_emoji }, { value: 'icon', label: t.iconMode }, { value: 'text', label: t.label_mode_text }, { value: 'image', label: t.label_mode_image }]} />
          <div className="rounded-ui-xl bg-ui-surface shadow-ui-card p-4 space-y-3">
            {from === 'emoji' && <><TextInput aria-label={t.label_emoji_input} value={d.s.emoji} onChange={e => set({ emoji: e.target.value })} className="text-center text-2xl! h-14" /><div className="grid grid-cols-6 gap-1">{EMOJI.map(e => <button key={e} type="button" onClick={() => set({ emoji: e })} className={cx('ui-focus aspect-square rounded-xl text-2xl cursor-pointer hover:bg-ui-fill', d.s.emoji === e && 'bg-acc-soft')}>{e}</button>)}</div></>}
            <div ref={grid} hidden={from !== 'icon'} className={cx(from === 'icon' && 'grid grid-cols-7 gap-1')}>{ICONS.map((I, i) => <button key={i} type="button" aria-label={I.displayName ?? `${t.iconMode} ${i + 1}`} onClick={e => setD(o => ({ ...o, icon: e.currentTarget?.querySelector('svg')?.outerHTML ?? grid.current!.querySelectorAll('svg')[i].outerHTML }))} className="ui-focus aspect-square rounded-xl grid place-items-center cursor-pointer text-ui-muted hover:bg-ui-fill hover:text-ui-text"><I className="w-5 h-5" /></button>)}</div>
            {from === 'text' && <><TextInput aria-label={t.label_text_input} value={d.s.text} maxLength={3} onChange={e => set({ text: e.target.value })} className="text-center text-2xl! h-14 font-semibold" />
              <div className="grid grid-cols-5 gap-1.5">{STUDIO_FONTS.map(f => <button key={f.family} type="button" title={f.family} aria-label={f.family} aria-pressed={d.s.fontFamily === fontStack(f.family)} onClick={() => set({ fontFamily: fontStack(f.family), fontWeight: Math.min(800, f.weights[1]) })} className={cx('ui-focus h-12 rounded-xl text-lg cursor-pointer truncate', d.s.fontFamily === fontStack(f.family) ? 'bg-acc text-acc-ink' : 'bg-ui-fill')} style={{ fontFamily: fontStack(f.family), fontWeight: Math.min(800, f.weights[1]) }}>{d.s.text || 'A'}</button>)}</div></>}
            {from === 'image' && <Button fill onClick={async () => { const f = (await pick())[0]; if (f) void open(f); }}>{upload ? upload.name : ui.chooseFile}</Button>}
            {from === 'image' && <p className="text-sm text-ui-muted text-center">{t.imageHint}</p>}
          </div>
          <div className="grid grid-cols-5 gap-2">{SHAPES.map(v => <button key={v} type="button" aria-pressed={d.s.shape === v} onClick={() => set({ shape: v, padding: v === 'none' ? 0 : d.s.padding || 14 })} className="ui-focus rounded-xl cursor-pointer text-xs text-ui-muted"><span className={cx('grid place-items-center h-14 rounded-xl mb-1', d.s.shape === v ? 'bg-acc-soft text-acc-text' : 'bg-ui-fill text-ui-subtle')}><i className={cx('w-7 h-7 bg-current', ROUND[v])} /></span>{t[`shape_${v}`]}</button>)}</div>
          {(d.s.shape !== 'none' || from === 'text' || from === 'icon') && <div className="flex justify-between">{LOOKS.map(([a, b, c]) => <button key={a} type="button" aria-label={a} title={a} aria-pressed={d.s.bgColor === a} onClick={() => set({ bgColor: a, bgColor2: b, textColor: d.s.shape === 'none' ? (c === '#ffffff' ? a : c) : c })} className={cx('ui-focus w-9 h-9 rounded-full cursor-pointer shadow-[inset_0_0_0_1px_rgba(128,128,128,.35)]', d.s.bgColor === a && 'ring-2 ring-acc ring-offset-2 ring-offset-ui-bg')} style={{ background: `linear-gradient(135deg,${a},${b})` }} />)}</div>}
          <Group>
            {d.s.shape !== 'none' && <><Row label={t.label_bg_color}><ColorInput label={t.label_bg_color} value={d.s.bgColor} onChange={bgColor => set({ bgColor })} /></Row>
              <Row label={t.fill_gradient}><Switch label={t.fill_gradient} checked={d.s.fill === 'gradient'} onChange={on => set({ fill: on ? 'gradient' : 'solid' })} /></Row>
              {d.s.fill === 'gradient' && <Row label={t.label_bg_color2}><ColorInput label={t.label_bg_color2} value={d.s.bgColor2} onChange={bgColor2 => set({ bgColor2 })} /></Row>}</>}
            {(from === 'text' || from === 'icon') && <Row label={t.drawColor}><ColorInput label={t.drawColor} value={d.s.textColor} onChange={textColor => set({ textColor })} /></Row>}
            {d.s.shape === 'none' && <Row label={t.darkWhite} hint={t.darkWhiteHint}><Switch label={t.darkWhite} checked={d.s.darkWhite} onChange={darkWhite => set({ darkWhite })} /></Row>}
            {range(t.label_font_scale, d.s.scale * 100, 30, 200, n => set({ scale: n / 100 }))}
          </Group>
          <Disclosure title={t.fineTune}><div className="divide-y divide-ui-border">{range(t.label_padding, d.s.padding, 0, 40, padding => set({ padding }))}{range(t.label_rotation, d.s.rotation, -180, 180, rotation => set({ rotation }), '°')}{d.s.shape !== 'none' && range(t.label_border_width, d.s.borderWidth, 0, 15, borderWidth => set({ borderWidth }))}{d.s.borderWidth > 0 && <Row label={t.label_border_color}><ColorInput label={t.label_border_color} value={d.s.borderColor} onChange={borderColor => set({ borderColor })} /></Row>}{d.s.shape === 'none' && <Row label={t.label_apple_bg}><ColorInput label={t.label_apple_bg} value={d.s.appleBg} onChange={appleBg => set({ appleBg })} /></Row>}</div></Disclosure>
        </aside>
        <section className="min-w-0 space-y-6">
          <div className="flex flex-wrap items-center gap-2"><TextInput aria-label={t.label_app_name} value={d.s.appName} onChange={e => set({ appName: e.target.value })} placeholder={t.sampleName} className="flex-1 min-w-40 max-w-72" /><Button icon={<Dices />} onClick={surprise}>{t.surprise}</Button><Button variant="primary" className="ms-auto" icon={<Download />} disabled={busy || !frames} onClick={() => void save('zip')}>{t.downloadPack}</Button></div>
          {!frames ? <div className="grid place-items-center h-96 rounded-ui-xl bg-ui-surface shadow-ui-card text-ui-muted text-center p-8">{blank ? t.dropzonePrompt : ui.working}</div> : <>
            <div className="grid sm:grid-cols-2 gap-4">{[false, true].map(k => <div key={String(k)} className={cx('rounded-[1.1rem] shadow-ui-card overflow-hidden', k ? 'bg-[#292a2d]' : 'bg-white')}><BrowserTabs icon={frames.s32} name={name} dark={k} white={d.s.darkWhite && d.s.shape === 'none'} /><div className="grid place-items-center h-52">
              <img src={frames.big} alt={k ? '' : name} draggable={false} className="w-32 h-32 cursor-move touch-none select-none" style={{ filter: k && d.s.darkWhite && d.s.shape === 'none' ? 'brightness(0) invert(1)' : undefined }} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, ox: d.s.offsetX, oy: d.s.offsetY }; }} onPointerMove={e => { const g = drag.current; if (g) set({ offsetX: Math.max(-50, Math.min(50, g.ox + ((e.clientX - g.x) / 128) * 100)), offsetY: Math.max(-50, Math.min(50, g.oy + ((e.clientY - g.y) / 128) * 100)) }); }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} /></div></div>)}</div>
            <div className="grid sm:grid-cols-3 gap-4 items-start"><HomeScreen icon={frames.apple} name={name} label="iPhone" /><HomeScreen round icon={frames.round} name={name} label="Android" />
              <div className="rounded-[1.75rem] bg-ui-surface shadow-ui-card p-5"><div className="flex items-end justify-between gap-3">{([[16, frames.s16], [32, frames.s32], [48, frames.s48]] as const).map(([n, u]) => <figure key={n} className="text-center text-xs text-ui-muted"><img src={u} width={n} height={n} alt={`${n} px`} className="mx-auto mb-2" />{n} px</figure>)}</div><img src={frames.s16} alt="" className="w-full max-w-36 mx-auto mt-5 [image-rendering:pixelated]" /><p className="text-center text-sm text-ui-muted mt-3">{t.zoomed}</p></div></div>
            <SearchResult icon={frames.s48} name={name} text={t.resultText} />
            <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-3"><h2 className="text-lg font-semibold me-auto">{t.putIt}</h2><Select label={t.putIt} value={guide} onChange={setGuide} options={[['html', 'HTML'], ['next', 'Next.js'], ['wp', 'WordPress'], ['shopify', 'Shopify'], ['wix', 'Wix, Squarespace']].map(([value, label]) => ({ value, label }))} />{guide === 'html' && <CopyButton text={code} label={ui.copy} />}</div>
              <p className="text-ui-muted text-[15px]">{t[`guide_${guide}`]}</p>
              {guide === 'html' && <Code lang="markup" code={code} />}
              <div className="flex flex-wrap gap-2">{(['ico', 'svg', 'png'] as const).map(k => <Button key={k} size="sm" onClick={() => void save(k)}>{k === 'png' ? 'PNG 512' : k.toUpperCase()}</Button>)}</div>
            </section>
            <Disclosure pad title={t.label_output_files}><ul className="grid sm:grid-cols-2 gap-x-6">{ALL_ASSETS.map(a => <li key={a}><label className="flex gap-3 py-2 cursor-pointer text-sm"><input type="checkbox" className="ui-focus accent-[var(--ui-accent)] w-4 h-4 mt-0.5" checked={d.files.includes(a)} onChange={() => setD(o => ({ ...o, files: o.files.includes(a) ? o.files.filter(x => x !== a) : ALL_ASSETS.filter(x => x === a || o.files.includes(x)) }))} /><span><span className="block">{ASSET_FILES[a]}</span><span className="text-ui-muted">{t[`asset_${a}`]}</span></span></label></li>)}</ul></Disclosure>
            <NextSteps t={t} lang={lang} from="favicon-bolt" steps={[['qr-bolt', 'nextQr'], ['compresssnap', 'nextCompress'], ['formatflow', 'nextFormat']]} getResult={async () => ({ blob: await canvasToBlob(frameAt(renderMaster({ settings: s, source }), 512, false)), name: 'icon.png' })} />
          </>}
        </section>
      </div>
    </DropZone>
  );
}
