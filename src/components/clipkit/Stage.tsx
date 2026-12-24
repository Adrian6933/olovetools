import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import type { Shape } from '../../lib/film/types';
import { drawLabel } from '../../lib/film/label';
import { usePlayer } from '../../lib/film/usePlayer';
import { choose, labelText, shapeOf, type Look } from '../../lib/clips/make';
import type { ReadyEntry } from '../../lib/clips/useClips';
import { loadFont } from '../../lib/studioFonts';
import { Button, Trim, cx } from '../ui';
import { CamBox } from '../film/CamBox';
import { TallView } from '../film/TallView';

interface Props { t: ToolProps['t']; entry: ReadyEntry; look: Look; onCut: (start: number, end: number | null) => void; onShape: (s: Shape) => void; autoPlay?: boolean }

/** One clip: watching it, cutting it and seeing how it is going to come out. */
export function Stage({ t, entry, look, onCut, onShape, autoPlay }: Props) {
  const q = choose(entry.clip.qualities, 'best'), player = usePlayer(q.list ? { list: q.url } : { file: q.url }), { ref, watch, ready, ratio } = player;
  const [time, setTime] = useState(0), [fonts, setFonts] = useState(0), sign = useRef<HTMLCanvasElement>(null);
  const length = entry.clip.seconds, end = entry.end ?? length, shape = shapeOf(entry, look), tall = shape.kind !== 'full' && !look.sound, text = labelText(entry, look.label), { label } = look;
  useEffect(() => watch(s => setTime(Math.round(s * 10) / 10)), [watch]);
  useEffect(() => { if (label.on) void loadFont(label.font, 700, text).then(() => setFonts(n => n + 1)); }, [label.on, label.font, text]);
  useEffect(() => { if (autoPlay && ready) void ref.current?.play().catch(() => undefined); }, [autoPlay, ready, ref]);
  const over = useCallback((ctx: CanvasRenderingContext2D, W: number, H: number) => { void fonts; drawLabel(ctx, W, H, label, text); }, [label, text, fonts]);
  const size = useMemo(() => ({ width: 1280, height: Math.round(1280 / ratio) }), [ratio]);
  useEffect(() => { const c = sign.current?.getContext('2d'); if (c) { c.clearRect(0, 0, size.width, size.height); over(c, size.width, size.height); } }, [over, size, tall]);
  const toggle = () => { if (player.playing) player.toggle(); else player.play(time < entry.start || time >= end - 0.2 ? entry.start : time, end); };

  return (
    <div className="min-w-0 space-y-4">
      <div className={cx('grid items-center gap-3', tall && 'grid-cols-[minmax(0,1fr)_30%] sm:grid-cols-[minmax(0,1fr)_24%]')}>
        <div className="relative mx-auto w-full overflow-hidden rounded-ui-lg bg-black" style={{ aspectRatio: ratio, maxWidth: `calc(56vh * ${ratio})` }}>
          <video ref={ref} playsInline preload="auto" poster={entry.clip.thumb || undefined} className="size-full" onClick={toggle} />
          {!tall && !look.sound && label.on && <canvas ref={sign} {...size} aria-hidden className="pointer-events-none absolute inset-0 size-full" />}
          {tall && shape.kind === 'cam' && ready && <CamBox t={t} box={shape.cam} onChange={cam => onShape({ ...shape, cam })} />}
          {!player.playing && shape.kind !== 'cam' && ready && <button type="button" aria-label={t.play} onClick={toggle} className="ui-focus absolute inset-0 m-auto grid size-16 place-items-center rounded-full bg-black/60 text-white cursor-pointer"><Play className="size-7 fill-current" /></button>}
          {player.failed && <p role="alert" className="absolute inset-0 grid place-items-center bg-black/80 p-6 text-center text-white">{t.error_play}</p>}
        </div>
        {tall && <TallView t={t} player={player} shape={shape} over={over} />}
      </div>
      <div className="flex items-center gap-3">
        <Button size="icon" variant="primary" className="shrink-0" aria-label={player.playing ? t.pause : t.play} icon={player.playing ? <Pause className="fill-current" /> : <Play className="fill-current" />} onClick={toggle} />
        <Trim className="flex-1" duration={length} start={entry.start} end={end} time={time} min={0.5} startLabel={t.cutStart} endLabel={t.cutEnd} onSeek={player.seek}
          onChange={(a, b) => { player.seek(Math.abs(a - entry.start) > 0.01 ? a : b); onCut(a, b >= length - 0.05 ? null : b); }} />
        {(entry.start > 0 || entry.end !== null) && <Button size="icon" variant="ghost" className="shrink-0" aria-label={t.whole} icon={<RotateCcw />} onClick={() => onCut(0, null)} />}
      </div>
    </div>
  );
}
