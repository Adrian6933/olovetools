import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BringToFront, Copy, CopyPlus, Download, ImagePlus, LayoutGrid, Redo2, Share, Trash2, Undo2 } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Chip, ColorInput, DropZone, Menu, MenuItem, NextSteps, Progress, Row, Segmented, Slider, Switch, Toaster, Trim, downloadBlob, formatBytes, toast, useFilePicker, useShortcuts, useUndo } from '../../components/ui';
import { useHandoffIntake } from '../../lib/useHandoff';
import { ACCEPTED_TYPES, decodeFile } from '../../lib/decodeImage';
import { loadFont } from '../../lib/studioFonts';
import { canEncodeMp4 } from '../../lib/encode';
import type { Layer, Meme, Picture } from './types';
import { Gallery } from './components/Gallery';
import { Stage } from './components/Stage';
import { StickersPanel } from './components/StickersPanel';
import { WordsPanel } from './components/WordsPanel';
import { blankDoc, fromPicture, makeSticker, makeText, newId, quietText } from './lib/doc';
import { FONTS, weightOf } from './lib/text';
import { START_COLOR, isMood } from './lib/stickers';
import { loadSvg, sheetOf, type Own } from './lib/render';
import type { Moving } from './lib/motion';
import type { Template } from './lib/templates';

const EMPTY = blankDoc(1000, 1000, '#ffffff'), TAKES = `${ACCEPTED_TYPES},.gif,image/gif,video/*,.mov,.mkv`;
const SHAPES: Array<[string, number]> = [['1:1', 1], ['4:5', 0.8], ['9:16', 9 / 16], ['16:9', 16 / 9]];
type Tab = 'text' | 'stickers' | 'picture';

export default function MemeBolt({ lang, t }: ToolProps) {
  const ui = t.ui;
  const doc = useUndo<Meme>(EMPTY, 500), meme = doc.value;
  const [open, setOpen] = useState(false), [name, setName] = useState('meme'), [picture, setPicture] = useState<Picture>(null), [moving, setMoving] = useState<Moving | null>(null), [cut, setCut] = useState({ start: 0, end: 0 });
  const [own, setOwn] = useState<Own>(() => new Map()), [selected, setSelected] = useState(''), [tab, setTab] = useState<Tab>('text'), [epoch, setEpoch] = useState(0), [busy, setBusy] = useState<number | null>(null);
  const born = useRef({ w: 1000, h: 1000 }), box = useRef<HTMLTextAreaElement>(null), stop = useRef<AbortController | null>(null), top = useRef<HTMLDivElement>(null);
  const pick = useFilePicker(TAKES), pickOwn = useFilePicker(ACCEPTED_TYPES, true);
  useEffect(() => { void Promise.all(['Anton', 'Bricolage Grotesque'].map(f => loadFont(f, weightOf(f), 'Aa'))).then(() => setEpoch(n => n + 1)); }, []);
  const fonts = meme.layers.map(l => (l.kind === 'text' ? l.font : '')).join();
  useEffect(() => { let live = true; void Promise.all(FONTS.filter(f => fonts.includes(f.family)).map(f => loadFont(f.family, f.weight, meme.layers.map(l => (l.kind === 'text' ? l.text : '')).join('') || 'Aa'))).then(() => { if (live) setEpoch(n => n + 1); }); return () => { live = false; }; }, [fonts]); // eslint-disable-line react-hooks/exhaustive-deps

  const begin = (m: Meme, p: Picture, v: Moving | null, called: string) => { moving?.close(); born.current = { w: m.width, h: m.height }; doc.reset(m); setPicture(p); setMoving(v); if (v) setCut(v.cut); setName(called); setSelected(''); setTab('text'); setOpen(true); requestAnimationFrame(() => { const y = top.current?.getBoundingClientRect().top ?? 0; if (y < 0) top.current?.scrollIntoView({ block: 'start' }); }); };
  const take = useCallback(async (f: File) => {
    const called = (f.name || 'meme').replace(/\.[^.]+$/, ''), words: [string, string] = [t.topText, t.bottomText];
    try {
      const { openGif, openVideo } = await import('./lib/motion');
      if (/gif$/i.test(f.type || f.name)) { const v = await openGif(f); if (v) { begin(fromPicture(v.width, v.height, words), null, v, called); return; } }
      if (f.type.startsWith('video/') || /\.(mov|mkv|mp4|webm)$/i.test(f.name)) { const v = await openVideo(f); begin(fromPicture(v.width, v.height, words), null, v, called); return; }
      const { bitmap } = await decodeFile(f); begin(fromPicture(bitmap.width, bitmap.height, words), { image: bitmap, width: bitmap.width, height: bitmap.height }, null, called);
    } catch { toast.error(t.cantOpen); }
  }, [t, moving]); // eslint-disable-line react-hooks/exhaustive-deps
  useHandoffIntake(f => void take(f));
  const useTemplate = async (q: Template, m: Meme) => { const image = await loadSvg(q.svg); begin({ ...m, layers: m.layers.map(l => ({ ...l, id: newId() })) }, { image, width: q.width, height: q.height }, null, q.id); };

  const patch = (id: string, p: Partial<Layer>) => doc.set(m => ({ ...m, layers: m.layers.map(l => (l.id === id ? ({ ...l, ...p } as Layer) : l)) }));
  const add = (l: Layer) => { doc.set(m => ({ ...m, layers: [...m.layers, l] })); setSelected(l.id); };
  const drop = (id: string) => { doc.set(m => ({ ...m, layers: m.layers.filter(l => l.id !== id) })); if (id === selected) setSelected(''); };
  const layer = meme.layers.find(l => l.id === selected);
  const write = () => { if (layer?.kind !== 'text') return; setTab('text'); requestAnimationFrame(() => { box.current?.focus(); box.current?.select(); }); };
  const addText = () => { const used = meme.layers.filter(l => l.kind === 'text').length; add(makeText('', 50, [50, 30, 70, 89, 11][used % 5])); requestAnimationFrame(() => box.current?.focus()); };
  const addOwn = async () => { const files = await pickOwn(), next = new Map(own), made: Layer[] = []; for (const f of files) try { const { bitmap } = await decodeFile(f, 1200), id = `own:${newId()}`; next.set(id, { image: bitmap, width: bitmap.width, height: bitmap.height }); made.push(makeSticker(id, 34)); } catch { toast.error(t.cantOpen); } if (!made.length) return; setOwn(next); doc.set(m => ({ ...m, layers: [...m.layers, ...made] })); setSelected(made[made.length - 1].id); };
  const addArt = (art: string) => add({ ...makeSticker(art, isMood(art) ? 28 : art.startsWith('emoji:') ? 18 : 26), color: START_COLOR[art] ?? '#ff3b4e' });
  const twin = () => { if (layer) add({ ...layer, id: newId(), x: Math.min(95, layer.x + 5), y: Math.min(95, layer.y + 5) }); };
  const front = () => { if (layer) doc.set(m => ({ ...m, layers: [...m.layers.filter(l => l.id !== layer.id), layer] })); };
  const nudge = (x: number, y: number) => () => { if (layer) patch(layer.id, { x: layer.x + x, y: layer.y + y }); };
  useShortcuts({ 'mod+z': doc.undo, 'shift+mod+z': doc.redo, 'mod+d': twin, delete: () => { if (layer) drop(layer.id); }, backspace: () => { if (layer) drop(layer.id); }, escape: () => setSelected(''), arrowleft: nudge(-0.5, 0), arrowright: nudge(0.5, 0), arrowup: nudge(0, -0.5), arrowdown: nudge(0, 0.5) });
  const bar = (side: 'top' | 'bottom', v: number) => { const had = meme[side] > 0; doc.set(m => ({ ...m, [side]: v, layers: !had && v > 0 && side === 'top' ? [...m.layers, quietText(t.barText, 50, -v / 2, { h: v * 0.8, size: 7 })] : m.layers.map(l => (l.kind === 'text' && (side === 'top' ? l.y < 0 : l.y > 100) && v > 0 ? { ...l, y: side === 'top' ? -v / 2 : 100 + v / 2, h: v * 0.8 } : l)).filter(l => v > 0 || (side === 'top' ? l.y >= 0 : l.y <= 100)) })); };
  const shape = (r: number | null) => doc.set(m => ({ ...m, width: r ? Math.round(Math.sqrt(born.current.w * born.current.h * r)) : born.current.w, height: r ? Math.round(Math.sqrt((born.current.w * born.current.h) / r)) : born.current.h }));
  const ratio = meme.width / meme.height, asBorn = Math.abs(ratio - born.current.w / born.current.h) < 0.005;

  const still = async (mime = 'image/png') => { const { exportStill } = await import('./lib/motion'), s = sheetOf(meme), blob = await exportStill(meme, moving ? moving.now() : picture, own, mime, Math.max(1, Math.min(2, 1200 / Math.max(s.width, s.height)))); return { blob, name: `${name}.${mime === 'image/jpeg' ? 'jpg' : mime.slice(6)}` }; };
  const clip = async (format: 'gif' | 'mp4') => { const { exportMoving } = await import('./lib/motion'), c = new AbortController(); stop.current = c; setBusy(0); moving!.video?.pause(); try { return { blob: await exportMoving(meme, { ...moving!, cut }, own, format, setBusy, c.signal), name: `${name}.${format}` }; } finally { setBusy(null); void moving!.video?.play().catch(() => undefined); } };
  const save = async (make: () => Promise<{ blob: Blob; name: string }>) => { try { const f = await make(); downloadBlob(f.blob, f.name); toast.success(`${f.name}, ${formatBytes(f.blob.size, lang)}`); } catch (e) { if (!/abort|cancel/i.test((e as Error).name)) toast.error(ui.failed); } };
  const copy = async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': still().then(f => f.blob) })]); toast.success(ui.copied); } catch { toast.error(ui.failed); } };
  const share = async () => { try { const f = moving ? await clip(canEncodeMp4() ? 'mp4' : 'gif') : await still(), file = new File([f.blob], f.name, { type: f.blob.type }); if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }); else downloadBlob(f.blob, f.name); } catch (e) { if ((e as Error).name !== 'AbortError') toast.error(ui.failed); } };

  if (!open) return (
    <div ref={top} className="space-y-10">
      <Toaster closeLabel={ui.close} />
      <DropZone accept={TAKES} acceptPaste onFiles={f => void take(f[0])} icon={<ImagePlus />} title={t.dropTitle} hint={t.dropHint} buttonLabel={ui.chooseFile} dropLabel={ui.dropNow} />
      <div><div className="flex flex-wrap items-center justify-between gap-3 mb-5"><h2 className="font-display text-2xl">{t.orTemplate}</h2><Button size="sm" onClick={() => begin({ ...blankDoc(1080, 1080, '#ffd23f'), layers: [quietText(t.writeHere, 50, 50, { h: 70, size: 13 })] }, null, null, 'meme')}>{t.blank}</Button></div><Gallery t={t} epoch={epoch} onPick={(q, m) => void useTemplate(q, m)} /></div>
    </div>
  );
  return (
    <DropZone accept={TAKES} acceptPaste onFiles={f => void take(f[0])} dropLabel={ui.dropNow} className="border-0! bg-transparent! p-0! rounded-none! cursor-default block! text-start">
      <Toaster closeLabel={ui.close} />
      <div ref={top} className="space-y-5 lg:space-y-0 lg:grid lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-8 items-start scroll-mt-24">
        <div className="sticky top-2 lg:top-24 z-20 space-y-3">
          <div className="relative h-[38svh] lg:h-[min(72vh,46rem)] rounded-[1.75rem] bg-ui-surface lg:bg-ui-fill shadow-ui-card lg:shadow-none p-3 lg:p-6">
            <Stage meme={meme} picture={picture} moving={moving} own={own} epoch={epoch} selected={selected} onSelect={id => { setSelected(id); const l = meme.layers.find(q => q.id === id); if (l) setTab(l.kind === 'text' ? 'text' : 'stickers'); }} onPatch={patch} onWrite={write} labels={{ stage: t.stage, turn: t.turn, size: t.size, wide: t.wide }} />
            {busy !== null && <div className="absolute inset-x-0 bottom-4 mx-auto w-72 max-w-[calc(100%-2rem)] rounded-ui-lg bg-ui-surface shadow-ui-pop p-3 flex items-center gap-3"><div className="flex-1"><Progress label={ui.working} value={busy * 100} /></div><Button size="sm" onClick={() => stop.current?.abort()}>{t.stop}</Button></div>}
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-full bg-ui-surface shadow-ui-card p-1.5 w-fit mx-auto">
            {([[ui.undo, <Undo2 />, doc.undo, doc.canUndo], [ui.redo, <Redo2 />, doc.redo, doc.canRedo], [t.twin, <CopyPlus />, twin, !!layer], [t.toFront, <BringToFront />, front, !!layer], [ui.remove, <Trash2 />, () => layer && drop(layer.id), !!layer]] as const).map(([label, icon, run, on]) => <Button key={label} size="icon-sm" variant="ghost" aria-label={label} title={label} icon={icon} disabled={!on} onClick={() => void run()} />)}
          </div>
        </div>
        <aside className="space-y-4">
          <div className="grid grid-cols-[1fr_auto_auto] gap-2">
            <Menu trigger={p => <Button {...p} fill variant="primary" icon={<Download />} disabled={busy !== null}>{ui.download}</Button>}>
              {moving && canEncodeMp4() && <MenuItem onClick={() => void save(() => clip('mp4'))}>{moving.kind === 'video' ? t.asVideo : 'MP4'}</MenuItem>}{moving && <MenuItem onClick={() => void save(() => clip('gif'))}>GIF</MenuItem>}
              {(['image/png', 'image/jpeg', 'image/webp'] as const).slice(0, moving ? 1 : 3).map(m => <MenuItem key={m} onClick={() => void save(() => still(m))}>{moving ? t.asStill : m === 'image/jpeg' ? 'JPG' : m.slice(6).toUpperCase()}</MenuItem>)}
            </Menu>
            <Button size="icon" aria-label={ui.copy} title={ui.copy} icon={<Copy />} onClick={() => void copy()} /><Button size="icon" aria-label={ui.share} title={ui.share} icon={<Share />} disabled={busy !== null} onClick={() => void share()} />
          </div>
          <Segmented fill label={t.panel} value={tab} onChange={setTab} options={[{ value: 'text', label: t.text }, { value: 'stickers', label: t.stickers }, { value: 'picture', label: t.picture }]} />
          {tab === 'text' && <WordsPanel meme={meme} selected={selected} t={t as never} box={box} onSelect={setSelected} onPatch={patch} onAdd={addText} onRemove={drop} />}
          {tab === 'stickers' && <StickersPanel t={t as never} layer={layer?.kind === 'sticker' ? layer : undefined} onAdd={addArt} onOwn={() => void addOwn()} onPatch={patch} />}
          {tab === 'picture' && <div className="space-y-4">
            {moving?.kind === 'video' && <Trim duration={moving.seconds} start={cut.start} end={cut.end} startLabel={t.from} endLabel={t.to} min={0.3} onChange={(start, end) => { setCut({ start, end }); moving.cut = { start, end }; if (moving.video) moving.video.currentTime = start; }} />}
            <div className="flex flex-wrap gap-2"><Chip active={asBorn} onClick={() => shape(null)}>{t.original}</Chip>{SHAPES.map(([label, r]) => <Chip key={label} active={!asBorn && Math.abs(ratio - r) < 0.01} onClick={() => shape(r)}>{label}</Chip>)}</div>
            {!asBorn && <Row label={t.whole}><Switch label={t.whole} checked={meme.whole} onChange={whole => doc.set(m => ({ ...m, whole }))} /></Row>}
            <Row stack label={t.barTop}><Slider label={t.barTop} min={0} max={60} value={meme.top} onChange={v => bar('top', v)} /></Row><Row stack label={t.barBottom}><Slider label={t.barBottom} min={0} max={60} value={meme.bottom} onChange={v => bar('bottom', v)} /></Row>
            <Row label={t.paper}><ColorInput label={t.paper} value={meme.paper} onChange={paper => doc.set(m => ({ ...m, paper }))} /></Row>
          </div>}
          <div className="flex gap-2 pt-2 border-t border-ui-line"><Button size="sm" fill icon={<LayoutGrid />} onClick={() => { moving?.close(); setMoving(null); setOpen(false); }}>{t.templates}</Button><Button size="sm" fill icon={<ImagePlus />} onClick={async () => { const f = (await pick())[0]; if (f) void take(f); }}>{t.otherPicture}</Button></div>
          {!moving && <NextSteps t={t} lang={lang} from="meme-bolt" steps={[['compresssnap', 'nextCompress'], ['watermark-snap', 'nextWatermark'], ['socialbolt', 'nextSocial']]} getResult={() => still()} />}
        </aside>
      </div>
    </DropZone>
  );
}
