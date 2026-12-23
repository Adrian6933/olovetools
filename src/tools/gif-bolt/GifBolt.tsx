import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowLeftRight, ArrowRight, Clapperboard, CopyPlus, Download, ImagePlus, Pencil, Trash2, Undo2, Video } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Card, Chip, ColorInput, DropZone, NextSteps, NumberInput, Progress, Row, Segmented, Select, Slider, Stat, Switch, Toaster, Trim, clock, downloadBlob, formatBytes, toast, useDebounced, useFilePicker, usePersisted, useUndo } from '../../components/ui';
import { useHandoffIntake } from '../../lib/useHandoff';
import { ACCEPTED_TYPES } from '../../lib/decodeImage';
import { canEncodeMp4 } from '../../lib/encode';
import { loadFont } from '../../lib/studioFonts';
import { thumbnails, type Cut } from '../../lib/video';
import { Stage } from '../meme-bolt/components/Stage';
import { WordsPanel } from '../meme-bolt/components/WordsPanel';
import { blankDoc, makeText } from '../meme-bolt/lib/doc';
import { FONTS } from '../meme-bolt/lib/text';
import type { Own } from '../meme-bolt/lib/render';
import type { Layer, Meme } from '../meme-bolt/types';
import { Strip } from './components/Strip';
import { even, makeGif, makeMp4, openClip, openStills, player, rate, sampleVideo, sequence, type Clip, type Job, type Made, type Motion, type Quality, type Still, type View } from './lib/clip';

const TAKES = `${ACCEPTED_TYPES},.gif,image/gif,video/*,.mov,.mkv`, NONE: Own = new Map();
const MOTION: Motion = { speed: 1, order: 'forward', fps: 12, hold: 0.8, fade: 0, forever: true }, VIEW: View = { ratio: null, zoom: 1, x: 0, y: 0, whole: false, paper: '#ffffff', clear: false };
const SHAPES: Array<[string, number]> = [['1:1', 1], ['4:5', 0.8], ['9:16', 9 / 16], ['16:9', 16 / 9]], LIMITS = [0, 10e6, 5e6, 2e6, 1e6, 500e3];
const isQuality = (v: unknown): v is Quality => v === 'best' || v === 'good' || v === 'light', isLimit = (v: unknown): v is number => LIMITS.includes(v as number);

export default function GifBolt({ lang, t }: ToolProps) {
  const ui = t.ui, num = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 });
  const [clip, setClip] = useState<Clip | null>(null), [opening, setOpening] = useState(false), [cut, setCut] = useState<Cut>({ start: 0, end: 0 }), [motion, setMotion] = useState(MOTION), [view, setView] = useState(VIEW), [width, setWidth] = useState(480);
  const [quality, setQuality] = usePersisted<Quality>('gifbolt:quality', 'good', isQuality), [limit, setLimit] = usePersisted('gifbolt:limit', 0, isLimit);
  const frames = useUndo<Still[]>([], 0), [sample, setSample] = useState<{ stills: Still[]; fps: number } | null>(null), [film, setFilm] = useState<string[]>([]), [chosen, setChosen] = useState<Set<number>>(new Set());
  const words = useUndo<Layer[]>([], 500), [selected, setSelected] = useState(''), [epoch, setEpoch] = useState(0), box = useRef<HTMLTextAreaElement>(null), top = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<number | null>(null), [made, setMade] = useState<(Made & { url: string }) | null>(null), stop = useRef<AbortController | null>(null);
  const pick = useFilePicker(TAKES, true);
  const mo = (p: Partial<Motion>) => setMotion(m => ({ ...m, ...p })), vi = (p: Partial<View>) => setView(v => ({ ...v, ...p }));

  const take = useCallback(async (files: File[]) => {
    if (!files.length) return; setOpening(true);
    try {
      const c = await openClip(files); setClip(c); setMade(null); setChosen(new Set()); setView(VIEW); setMotion(MOTION); words.reset([]); setSelected(''); setFilm([]); setSample(null); setWidth(even(Math.min(480, c.width)));
      if (c.kind === 'video') { setCut({ start: 0, end: Math.min(c.seconds, 5) }); void thumbnails(c.file, 16, 96).then(setFilm).catch(() => undefined); } else frames.reset(c.stills);
    } catch { toast.error(t.cantOpen); } finally { setOpening(false); }
  }, [t]); // eslint-disable-line react-hooks/exhaustive-deps
  useHandoffIntake((f, _from, more) => void take([f, ...more]));
  useEffect(() => () => { if (made) URL.revokeObjectURL(made.url); }, [made]);
  const fonts = words.value.map(l => (l.kind === 'text' ? l.font : '')).join();
  useEffect(() => { void Promise.all(FONTS.filter(f => fonts.includes(f.family)).map(f => loadFont(f.family, f.weight, 'Aa'))).then(() => setEpoch(n => n + 1)); }, [fonts]);

  // A video is sampled again only when its frames really change.
  const ask = useDebounced(useMemo(() => ({ clip, cut, speed: motion.speed, fps: motion.fps }), [clip, cut, motion.speed, motion.fps]), 260);
  useEffect(() => {
    if (ask.clip?.kind !== 'video' || ask.clip !== clip) return; let live = true; const m = { ...MOTION, speed: ask.speed, fps: ask.fps };
    void sampleVideo(ask.clip, ask.cut, m, () => live).then(s => { if (s) setSample({ stills: s, fps: rate(ask.cut, m) }); }).catch(() => { if (live) toast.error(t.cantOpen); });
    return () => { live = false; };
  }, [ask]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => sample?.stills.forEach(s => (s.image as ImageBitmap).close()), [sample]);

  const stills = clip?.kind === 'video' ? sample?.stills ?? [] : frames.value, natural = clip ? clip.width / clip.height : 1, ratio = view.ratio ?? natural, w = even(width), h = even(width / ratio);
  const most = clip ? even(Math.min(1080, ratio > natural ? clip.width : clip.height * ratio)) : 480;
  const steps = useMemo(() => (clip ? sequence(clip.kind, stills, motion, sample?.fps ?? motion.fps) : []), [clip, stills, motion, sample]), seconds = steps.reduce((s, x) => s + x.ms, 0) / 1000;
  const moving = useMemo(() => (steps.length ? player(steps, stills, w, h, view) : null), [steps, stills, w, h, view]);
  const doc: Meme = useMemo(() => ({ ...blankDoc(1000, Math.round(1000 / ratio), view.clear ? 'transparent' : view.paper), layers: words.value }), [ratio, view.paper, view.clear, words.value]);
  const heavy = w * h * 4 * steps.length > 900e6;
  const patch = (id: string, p: Partial<Layer>) => words.set(l => l.map(x => (x.id === id ? ({ ...x, ...p } as Layer) : x)));
  const addText = () => { const l = makeText('', 50, words.value.length ? 12 : 88, { h: 24, size: 11 }); words.set(x => [...x, l]); setSelected(l.id); requestAnimationFrame(() => box.current?.focus()); };
  const pan = (dx: number, dy: number) => setView(v => { const k = (v.whole ? Math.min : Math.max)(w / clip!.width, h / clip!.height) * v.zoom, rx = (w - clip!.width * k) / 2, ry = (h - clip!.height * k) / 2, lim = (n: number) => Math.max(-1, Math.min(1, n)); return { ...v, x: Math.abs(rx) > 0.5 ? lim(v.x - (dx * w) / rx) : 0, y: Math.abs(ry) > 0.5 ? lim(v.y - (dy * h) / ry) : 0 }; });

  const job = (c: AbortController, wide = w, tall = h): Job => ({ clip: clip!.kind === 'video' ? clip! : { ...clip!, stills: frames.value }, cut, motion, view, words: doc, width: wide, height: tall, quality, limit, onProgress: setBusy, signal: c.signal });
  const work = async <T,>(f: (c: AbortController) => Promise<T>): Promise<T | null> => { const c = new AbortController(); stop.current = c; setBusy(0); try { return await f(c); } catch (e) { if (!c.signal.aborted) { toast.error(t.failedLong); } return null; } finally { setBusy(null); } };
  const create = async () => { const r = await work(c => makeGif(job(c))); if (r) { setMade({ ...r, url: URL.createObjectURL(r.blob) }); requestAnimationFrame(() => { const y = top.current?.getBoundingClientRect().top ?? 0; if (y < 0) top.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }); } };
  const video = async () => { const k = Math.min(1, 1080 / most), b = await work(c => makeMp4(job(c, even(most * k), even((most * k) / ratio)))); if (b) downloadBlob(b, `${clip!.name}.mp4`); };

  const set = (f: (s: Still[]) => Still[]) => { frames.set(f); };
  const ids = chosen, some = ids.size > 0, swap = (by: number) => set(l => { const out = [...l], order = by < 0 ? out.map((_, i) => i) : out.map((_, i) => out.length - 1 - i); for (const i of order) { const j = i + by; if (ids.has(out[i].id) && j >= 0 && j < out.length && !ids.has(out[j].id)) [out[i], out[j]] = [out[j], out[i]]; } return out; });
  const one = frames.value.find(s => ids.has(s.id)), secs = (s: Still) => `${num.format((s.ms || motion.hold * 1000) / 1000)}s`;

  if (!clip) return <><Toaster closeLabel={ui.close} /><DropZone accept={TAKES} multiple acceptPaste onFiles={f => void take(f)} icon={<Clapperboard />} title={t.dropTitle} hint={opening ? ui.working : t.dropHint} buttonLabel={ui.chooseFiles} dropLabel={ui.dropNow} className="min-h-[24rem]" /></>;
  return (
    <DropZone accept={TAKES} multiple acceptPaste onFiles={f => void take(f)} dropLabel={ui.dropNow} className="border-0! bg-transparent! p-0! rounded-none! cursor-default block! text-start">
      <Toaster closeLabel={ui.close} />
      <div ref={top} className="space-y-5 scroll-mt-24">
        <div className="sticky top-18 z-20 lg:static rounded-[2rem] bg-black overflow-hidden shadow-ui-card">
          <div className="relative h-[34svh] lg:h-[min(56vh,38rem)] p-3 lg:p-6">
            {made ? <img src={made.url} alt={t.result} className="w-full h-full object-contain" /> : <Stage meme={doc} picture={null} moving={moving} own={NONE} epoch={epoch} selected={selected} onSelect={setSelected} onPatch={patch} onWrite={() => box.current?.focus()} onPan={pan} labels={{ stage: t.preview, turn: t.turn, size: t.size, wide: t.wide }} />}
            {busy !== null && <div className="absolute inset-x-0 bottom-4 mx-auto w-80 max-w-[calc(100%-2rem)] rounded-ui-lg bg-ui-surface shadow-ui-pop p-3 flex items-center gap-3"><div className="flex-1"><Progress label={ui.working} value={busy * 100} /></div><Button size="sm" onClick={() => stop.current?.abort()}>{t.stop}</Button></div>}
          </div>
        </div>
        {made ? (
          <Card className="p-5 sm:p-7 space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-5"><Stat label={t.weight} value={formatBytes(made.blob.size, lang)} /><Stat label={t.size} value={`${made.width} × ${made.height}`} /><Stat label={t.length} value={`${num.format(made.seconds)} s`} /><Stat label={t.frames} value={String(made.frames)} /></div>
            {made.shrunk && <p className="text-ui-muted text-[15px]">{made.blob.size <= limit ? t.shrunk : t.stillBig}</p>}
            <div className="flex flex-wrap gap-2"><Button variant="primary" icon={<Download />} onClick={() => downloadBlob(made.blob, `${clip.name}.gif`)}>{t.saveGif}</Button>{canEncodeMp4() && <Button icon={<Video />} disabled={busy !== null} onClick={() => void video()}>{t.saveMp4}</Button>}<Button variant="ghost" icon={<Pencil />} onClick={() => setMade(null)}>{t.keepEditing}</Button></div>
            <NextSteps t={t} lang={lang} from="gif-bolt" steps={[['meme-bolt', 'nextMeme'], ['formatflow', 'nextFormat']]} getResult={async () => ({ blob: made.blob, name: `${clip.name}.gif` })} />
          </Card>
        ) : <>
          {clip.kind === 'video' ? (
            <div><Trim duration={clip.seconds} start={cut.start} end={cut.end} startLabel={t.start} endLabel={t.end} min={0.2} onChange={(start, end) => { setCut(o => (end - start > 60 ? (start !== o.start ? { start, end: start + 60 } : { start: end - 60, end }) : { start, end })); }}><div className="flex h-full">{film.map((s, i) => <img key={i} src={s} alt="" className="h-full min-w-0 flex-1 object-cover" />)}</div></Trim><p className="mt-2 text-center text-ui-muted text-sm tabular-nums">{clock(cut.start)} – {clock(cut.end)}</p></div>
          ) : (
            <div>
              <Strip stills={frames.value} chosen={chosen} seconds={secs} label={t.frames} onChoose={setChosen} onMove={(a, b) => set(l => { const out = [...l], [x] = out.splice(a, 1); out.splice(b, 0, x); return out; })} />
              <div className="flex flex-wrap items-center gap-1.5">
                <Button size="sm" icon={<ImagePlus />} onClick={async () => { const f = await pick(); if (f.length) try { const more = await openStills(f); set(l => [...l, ...more]); } catch { toast.error(t.cantOpen); } }}>{t.addPhotos}</Button>
                <Button size="icon-sm" variant="ghost" aria-label={ui.undo} title={ui.undo} disabled={!frames.canUndo} icon={<Undo2 />} onClick={frames.undo} />
                {some && <><Button size="icon-sm" variant="ghost" aria-label={t.earlier} title={t.earlier} icon={<ArrowLeft />} onClick={() => swap(-1)} /><Button size="icon-sm" variant="ghost" aria-label={t.later} title={t.later} icon={<ArrowRight />} onClick={() => swap(1)} /><Button size="icon-sm" variant="ghost" aria-label={t.twin} title={t.twin} icon={<CopyPlus />} onClick={() => set(l => l.flatMap(s => (ids.has(s.id) ? [s, { ...s, id: -Date.now() - Math.random() }] : [s])))} /><Button size="icon-sm" variant="ghost" aria-label={ui.remove} title={ui.remove} icon={<Trash2 />} disabled={ids.size >= frames.value.length} onClick={() => { set(l => l.filter(s => !ids.has(s.id))); setChosen(new Set()); }} />
                  {one && <span className="flex items-center gap-2 text-sm text-ui-muted ms-2">{t.stays}<NumberInput label={t.stays} value={(one.ms || motion.hold * 1000) / 1000} min={0.02} max={20} step={0.1} unit="s" onChange={v => set(l => l.map(s => (ids.has(s.id) ? { ...s, ms: Math.round(v * 1000) } : s)))} /></span>}</>}
              </div>
            </div>
          )}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5 items-start">
            <Card className="p-5 space-y-1"><h2 className="font-display text-lg pb-2">{t.movement}</h2>
              <Segmented fill label={t.direction} value={motion.order} onChange={order => mo({ order })} options={[{ value: 'forward', ariaLabel: t.forward, label: <ArrowRight className="w-4 h-4" /> }, { value: 'back', ariaLabel: t.backward, label: <ArrowLeft className="w-4 h-4" /> }, { value: 'both', ariaLabel: t.both, label: <ArrowLeftRight className="w-4 h-4" /> }]} />
              {clip.kind === 'photos' ? <><Row stack label={t.hold} value={`${num.format(motion.hold)} s`}><Slider label={t.hold} min={0.1} max={5} step={0.1} value={motion.hold} onChange={hold => { mo({ hold }); }} /></Row><Row stack label={t.fade} value={motion.fade ? `${num.format(motion.fade)} s` : ui.none}><Slider label={t.fade} min={0} max={1.5} step={0.1} value={motion.fade} onChange={fade => mo({ fade })} /></Row></>
                : <Row stack label={t.speed} value={`${num.format(motion.speed)}×`}><Slider label={t.speed} min={0.25} max={4} step={0.25} value={motion.speed} onChange={speed => mo({ speed })} /></Row>}
              {clip.kind === 'video' && <Row label={t.smooth}><Select label={t.smooth} value={String(motion.fps)} onChange={v => mo({ fps: Number(v) })} options={[8, 10, 12, 15, 20, 25].map(v => ({ value: String(v), label: `${v} fps` }))} /></Row>}
              <Row label={t.forever}><Switch label={t.forever} checked={motion.forever} onChange={forever => mo({ forever })} /></Row>
            </Card>
            <Card className="p-5 space-y-1"><h2 className="font-display text-lg pb-2">{t.framing}</h2>
              <div className="flex flex-wrap gap-1.5 pb-1"><Chip active={view.ratio === null} onClick={() => vi({ ratio: null, x: 0, y: 0 })}>{t.original}</Chip>{SHAPES.map(([label, r]) => <Chip key={label} active={view.ratio === r} onClick={() => vi({ ratio: r })}>{label}</Chip>)}</div>
              <Row stack label={t.zoom} hint={t.dragHint}><Slider label={t.zoom} min={1} max={4} step={0.05} value={view.zoom} onChange={zoom => vi({ zoom })} /></Row>
              <Row stack label={t.width} value={`${w} × ${h} px`}><Slider label={t.width} min={80} max={Math.max(80, most)} step={2} value={Math.min(w, Math.max(80, most))} onChange={setWidth} /></Row>
              <div className="py-2"><Segmented fill label={t.quality} value={quality} onChange={setQuality} options={(['best', 'good', 'light'] as const).map(value => ({ value, label: t[`q_${value}`] }))} /></div>
              {(view.ratio !== null || clip.kind === 'photos') && <Row label={t.whole}><Switch label={t.whole} checked={view.whole} onChange={whole => vi({ whole })} /></Row>}
              {clip.kind !== 'video' && <Row label={t.clear}><Switch label={t.clear} checked={view.clear} onChange={clear => vi({ clear })} /></Row>}
              {!view.clear && (view.whole || clip.kind !== 'video') && <Row label={t.paper}><ColorInput label={t.paper} value={view.paper} onChange={paper => vi({ paper })} /></Row>}
            </Card>
            <Card className="p-5 md:col-span-2 lg:col-span-1"><h2 className="font-display text-lg pb-3">{t.text}</h2><WordsPanel meme={doc} selected={selected} t={t as never} box={box} onSelect={setSelected} onPatch={patch} onAdd={addText} onRemove={id => words.set(l => l.filter(x => x.id !== id))} /></Card>
          </div>
          <div className="sticky bottom-3 z-20 mx-auto w-fit max-w-full rounded-[1.75rem] bg-ui-surface shadow-ui-pop p-3 flex flex-wrap items-center justify-center gap-3">
            <Select label={t.limit} value={String(limit)} onChange={v => setLimit(Number(v))} options={LIMITS.map(v => ({ value: String(v), label: v ? t.under.replace('{0}', v >= 1e6 ? `${v / 1e6} MB` : `${v / 1e3} KB`) : t.noLimit }))} />
            <Button variant="primary" disabled={busy !== null || !steps.length || heavy} onClick={() => void create()}>{t.create}</Button>
            <span className="text-sm text-ui-muted tabular-nums max-sm:w-full max-sm:text-center max-sm:order-first">{heavy ? t.tooHeavy : t.summary.replace('{0}', num.format(seconds)).replace('{1}', String(steps.length))}</span>
          </div>
          <div className="flex justify-center"><Button size="sm" variant="ghost" icon={<ImagePlus />} onClick={async () => { const f = await pick(); if (f.length) void take(f); }}>{t.other}</Button></div>
        </>}
      </div>
    </DropZone>
  );
}
