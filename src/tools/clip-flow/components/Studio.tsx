import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, FastForward, Flag, Pause, Play, Rewind, StepBack, StepForward, Volume2, VolumeX } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Select, Switch, cx, toast, useShortcuts } from '../../../components/ui';
import { SHAPE, type Shape } from '../../../lib/film/types';
import type { Cut, Moment, Source } from '../lib/types';
import { stamp } from '../../../lib/film/time';
import { useExport } from '../lib/useExport';
import { usePlayer } from '../../../lib/film/usePlayer';
import { CamBox } from '../../../components/film/CamBox';
import { CutList } from './CutList';
import { Moments } from './Moments';
import { ShapePanel } from '../../../components/film/ShapePanel';
import { TallView } from '../../../components/film/TallView';
import { Timeline } from './Timeline';

const SPEEDS = ['0.5', '1', '1.5', '2', '4'], LAST = 30, SHORTEST = 0.2;
const saved = (key: string): { cuts: Cut[]; shape: Shape } | null => { try { const d = JSON.parse(localStorage.getItem(`clipflow:${key}`) ?? 'null'); return Array.isArray(d?.cuts) ? { cuts: d.cuts, shape: { ...SHAPE, ...d.shape } } : null; } catch { return null; } };

interface Props { t: ToolProps['t']; lang: string; source: Source; moments: Moment[]; onMoments: (m: Moment[]) => void; onClose: () => void }

export function Studio({ t, lang, source, moments, onMoments, onClose }: Props) {
  const [quality, setQuality] = useState(0), [before] = useState(() => saved(source.key));
  const [cuts, setCuts] = useState<Cut[]>(before?.cuts ?? []), [shape, setShape] = useState<Shape>(before?.shape ?? SHAPE), [exact, setExact] = useState(false);
  const [active, setActive] = useState<number | null>(null), [mark, setMark] = useState<number | null>(null), [speed, setSpeed] = useState('1'), [muted, setMuted] = useState(false);
  const player = usePlayer(source.blob ? { blob: source.blob } : { list: source.qualities![quality].url }, source.from), clock = useRef<HTMLSpanElement>(null), length = source.seconds;
  const out = useExport(source, { quality, shape, exact }, useCallback(() => toast(t.ui.failed, 'error'), [t]));
  const { watch, now, seek, ref } = player;

  useEffect(() => watch(s => { if (clock.current) clock.current.textContent = stamp(s, true); }), [watch]);
  useEffect(() => { try { localStorage.setItem(`clipflow:${source.key}`, JSON.stringify({ cuts, shape })); } catch { /* full or blocked: the work goes on */ } }, [cuts, shape, source.key]);
  useEffect(() => { if (ref.current) ref.current.playbackRate = Number(speed); }, [speed, ref, quality]);

  const add = useCallback((start: number, end: number, name = '') => {
    const a = Math.max(0, Math.min(start, length - SHORTEST)), b = Math.min(length, Math.max(end, a + SHORTEST));
    const cut: Cut = { id: Math.max(0, ...cuts.map(c => c.id)) + 1, name, start: a, end: b };
    setCuts(all => [...all, cut].sort((x, y) => x.start - y.start));
    setActive(cut.id);
  }, [cuts, length]);
  const change = useCallback((id: number, next: Partial<Cut>) => setCuts(all => all.map(c => {
    if (c.id !== id) return c;
    const start = Math.max(0, Math.min(next.start ?? c.start, length)), end = Math.max(0, Math.min(next.end ?? c.end, length));
    // The end that is being moved gives way, never the other one.
    return { ...c, ...next, start: next.start !== undefined && next.end === undefined ? Math.min(start, end - SHORTEST) : start, end: next.end !== undefined && next.start === undefined ? Math.max(end, start + SHORTEST) : end };
  })), [length]);

  const begin = () => { setMark(now()); setActive(null); };
  const finish = () => { if (mark === null) return; const s = now(); add(Math.min(mark, s), Math.max(mark, s)); setMark(null); };
  const step = (by: number) => seek(now() + by), frame = 1 / (source.qualities?.[quality]?.fps ?? 30);
  useShortcuts({
    space: player.toggle, k: player.toggle, i: begin, o: finish, s: () => add(now() - LAST, now()),
    arrowleft: () => step(-5), arrowright: () => step(5), 'shift+arrowleft': () => step(-60), 'shift+arrowright': () => step(60), ',': () => step(-frame), '.': () => step(frame),
    m: () => setMuted(x => !x), escape: () => setMark(null), delete: () => active !== null && setCuts(all => all.filter(c => c.id !== active)),
  });
  const tall = shape.kind !== 'full', top = useRef<HTMLDivElement>(null);
  useEffect(() => { top.current?.scrollIntoView({ block: 'start' }); }, []);
  return (
    <div ref={top} className="scroll-mt-18 space-y-5">
      <header className="flex items-center gap-3">
        <Button size="icon" variant="ghost" aria-label={t.other} icon={<ArrowLeft />} onClick={onClose} />
        <div className="min-w-0 flex-1"><h2 className="truncate text-[17px] font-semibold">{source.title}</h2>{source.who && <p className="truncate text-[15px] text-ui-muted">{source.who}</p>}</div>
        {source.qualities && source.qualities.length > 1 && <Select label={t.quality} value={String(quality)} onChange={q => setQuality(Number(q))} options={source.qualities.map((q, i) => ({ value: String(i), label: q.name }))} />}
      </header>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="min-w-0 space-y-4">
          <div className={cx('grid items-center gap-3', tall && 'grid-cols-[minmax(0,1fr)_28%] sm:grid-cols-[minmax(0,1fr)_22%]')}>
            <div className="relative mx-auto w-full overflow-hidden rounded-ui-lg bg-black" style={{ aspectRatio: player.ratio, maxWidth: `calc(58vh * ${player.ratio})` }}>
              <video ref={ref} playsInline muted={muted} preload="auto" className="size-full" onClick={player.toggle} />
              {shape.kind === 'cam' && player.ready && <CamBox t={t} box={shape.cam} onChange={cam => setShape({ ...shape, cam })} />}
              {player.failed && <p role="alert" className="absolute inset-0 grid place-items-center bg-black/80 p-6 text-center text-white">{t.error_stream}</p>}
            </div>
            {tall && <TallView t={t} player={player} shape={shape} />}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <Button size="icon" variant="ghost" aria-label={t.frameBack} icon={<StepBack />} className="max-sm:hidden" onClick={() => step(-frame)} />
            <Button size="icon" variant="ghost" aria-label={t.back5} icon={<Rewind />} onClick={() => step(-5)} />
            <Button size="icon" variant="primary" aria-label={player.playing ? t.pause : t.play} icon={player.playing ? <Pause className="fill-current" /> : <Play className="fill-current" />} onClick={player.toggle} />
            <Button size="icon" variant="ghost" aria-label={t.ahead5} icon={<FastForward />} onClick={() => step(5)} />
            <Button size="icon" variant="ghost" aria-label={t.frameAhead} icon={<StepForward />} className="max-sm:hidden" onClick={() => step(frame)} />
            <span className="px-3 text-[15px] tabular-nums max-sm:order-first max-sm:w-full max-sm:text-center"><span ref={clock}>0:00.0</span> <span className="text-ui-muted">/ {stamp(length)}</span></span>
            <span className="ms-auto flex items-center gap-1">
              <Button size="icon" variant="ghost" aria-label={muted ? t.soundOn : t.soundOff} icon={muted ? <VolumeX /> : <Volume2 />} onClick={() => setMuted(!muted)} />
              <Select label={t.ui.speed} value={speed} onChange={setSpeed} options={SPEEDS.map(s => ({ value: s, label: `${Number(s).toLocaleString(lang)}×` }))} />
            </span>
          </div>

          <Timeline t={t} length={length} player={player} cuts={cuts} moments={moments} mark={mark} active={active} onActive={setActive} onChange={change} />

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Button className={cx('h-14', mark !== null && 'ring-2 ring-[var(--ui-accent)]')} icon={<Flag />} onClick={begin}>{mark === null ? t.startsHere : stamp(mark, true)}</Button>
            <Button className="h-14" variant={mark === null ? 'secondary' : 'primary'} disabled={mark === null} onClick={finish}>{t.endsHere}</Button>
            <Button className="h-14 max-sm:col-span-2" onClick={() => add(now() - LAST, now())}>{t.lastSeconds.replace('{n}', String(LAST))}</Button>
          </div>
          <p className="text-[13px] text-ui-muted max-lg:hidden">{t.keys}</p>
          <Moments t={t} lang={lang} source={source} moments={moments} cuts={cuts} onMoments={onMoments} onPlay={m => player.play(m.start, m.end)} onAdd={m => add(m.start, m.end, m.title)} />
        </div>

        <div className="space-y-5 lg:sticky lg:top-18">
          <ShapePanel t={t} lang={lang} shape={shape} onChange={setShape}>
            <label className="flex items-center justify-between gap-4 text-[15px]"><span>{t.exact}<span className="block text-[13px] text-ui-muted">{t.exactHint}</span></span><Switch label={t.exact} checked={exact} onChange={setExact} /></label>
          </ShapePanel>
          <CutList t={t} lang={lang} cuts={cuts} active={active} out={out} onActive={c => { setActive(c.id); seek(c.start); }} onPlay={c => { setActive(c.id); player.play(c.start, c.end); }} onChange={change} onRemove={id => setCuts(all => all.filter(c => c.id !== id))} />
        </div>
      </div>
    </div>
  );
}
