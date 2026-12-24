import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { ArrowRightLeft, Image, Music, Sparkles, Type, VolumeX } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { cx } from '../../../components/ui';
import { stamp } from '../../../lib/film/time';
import { SHORTEST, clamp, lay, lengthOf, reorder, trim, type Piece, type Title, type Track } from '../lib/model';
import type { Playing } from '../lib/usePlayer';
import type { Project } from '../lib/useProject';

const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600], MAGNET = 8;
type Side = 'start' | 'end';

/** Texts or songs that share an instant go in different rows. */
function rows<T extends { id: string }>(list: T[], from: (x: T) => number, to: (x: T) => number): Map<string, number> {
  const ends: number[] = [], out = new Map<string, number>();
  for (const x of [...list].sort((a, b) => from(a) - from(b))) { let r = ends.findIndex(e => e <= from(x) + 1e-3); if (r < 0) r = ends.length; ends[r] = to(x); out.set(x.id, r); }
  return out;
}

export function Timeline({ t, lang, project, playing, zoom }: { t: ToolProps['t']; lang: string; project: Project; playing: Playing; zoom: number }) {
  const { film, edit, picked, pick, shelf, length } = project, { now, seek, pause, watch } = playing;
  const box = useRef<HTMLDivElement>(null), needle = useRef<HTMLDivElement>(null), [wide, setWide] = useState(800), [busy, setBusy] = useState(false), [shift, setShift] = useState<{ id: string; by: number; to: number } | null>(null);
  const spots = useMemo(() => lay(film.pieces), [film.pieces]), end = Math.max(length, 1), fitted = ((wide - 40) / end) * zoom, still = useRef(fitted);
  // While something is being stretched the scale stays, or it would run away from the finger.
  if (!busy) still.current = fitted;
  const px = still.current, whole = Math.max(wide, end * px + 40), step = STEPS.find(s => s * px >= 64) ?? 600;

  useEffect(() => { const el = box.current; if (!el) return; const o = new ResizeObserver(() => setWide(el.clientWidth)); o.observe(el); return () => o.disconnect(); }, []);
  useEffect(() => watch(time => {
    const x = time * px, el = box.current;
    if (needle.current) needle.current.style.transform = `translateX(${x}px)`;
    if (el && zoom > 1 && (x < el.scrollLeft || x > el.scrollLeft + el.clientWidth - 60)) el.scrollLeft = Math.max(0, x - 60);
  }), [watch, px, zoom]);

  /** Follows the finger from where it went down. `move` gets seconds. */
  const drag = (e: PointerEvent<HTMLElement>, move: (by: number, pixels: number) => void, done?: (moved: boolean) => void) => {
    if (e.button) return;
    e.stopPropagation();
    const el = e.currentTarget, x = e.clientX, scroll = box.current!.scrollLeft;
    let moved = false;
    el.setPointerCapture(e.pointerId);
    const go = (m: globalThis.PointerEvent) => { const by = m.clientX - x + box.current!.scrollLeft - scroll; if (!moved && Math.abs(by) < 5) return; if (!moved) { moved = true; setBusy(true); pause(); } move(by / px, by); };
    const stop = (ok: boolean) => { el.removeEventListener('pointermove', go); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', out); setBusy(false); done?.(ok && moved); };
    const up = () => stop(true), out = () => stop(false);
    el.addEventListener('pointermove', go);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', out);
  };
  const at = (e: { clientX: number }) => { const r = box.current!.getBoundingClientRect(); return clamp((e.clientX - r.left + box.current!.scrollLeft - 12) / px, 0, length); };
  const scrub = (e: PointerEvent<HTMLElement>) => { pause(); const from = at(e); seek(from); drag(e, by => seek(from + by)); };
  /** Sticks to the ends of the pieces and to the needle. */
  const stick = (time: number): number => { const marks = [0, now(), ...spots.flatMap(s => [s.at, s.end])], m = marks.reduce((a, b) => (Math.abs(b - time) < Math.abs(a - time) ? b : a)); return Math.abs(m - time) * px < MAGNET ? m : time; };

  const setPiece = (id: string, next: Piece) => edit(f => ({ ...f, pieces: f.pieces.map(p => (p.id === id ? next : p)) }));
  const pull = (e: PointerEvent<HTMLElement>, p: Piece, side: Side) => {
    pick({ kind: 'piece', id: p.id });
    const whole = shelf[p.src]?.seconds || p.end, i = film.pieces.findIndex(x => x.id === p.id);
    drag(e, by => {
      const next = p.kind === 'image' ? trim(p, 'end', p.end + (side === 'end' ? by : -by) * p.speed, whole) : trim(p, side, p[side] + by * p.speed, whole), s = lay(film.pieces.map(x => (x.id === p.id ? next : x)))[i];
      setPiece(p.id, next);
      // The picture shows the very edge that is being moved.
      requestAnimationFrame(() => seek(side === 'start' ? s.at + s.over : s.end - 0.03));
    });
  };
  const carry = (e: PointerEvent<HTMLElement>, p: Piece, i: number) => {
    const s = spots[i], tap = at(e);
    let to = i;
    drag(e, (_, by) => { const mid = (s.at + s.end) / 2 + by / px; to = spots.filter(x => x !== s && (x.at + x.end) / 2 < mid).length; setShift({ id: p.id, by, to }); }, moved => {
      setShift(null);
      if (moved) edit(f => ({ ...f, pieces: reorder(f.pieces, i, to) }));
      pick({ kind: 'piece', id: p.id });
      if (!moved) { pause(); seek(tap); }
    });
  };
  const slide = <T extends { id: string }>(e: PointerEvent<HTMLElement>, x: T, kind: 'title' | 'track', from: number, long: number, put: (start: number) => Partial<T>) => {
    pick({ kind, id: x.id });
    const key = kind === 'title' ? 'titles' : 'tracks';
    drag(e, by => { const a = stick(from + by), b = stick(from + by + long) - long, start = Math.max(0, a !== from + by ? a : b); edit(f => ({ ...f, [key]: (f[key] as unknown as T[]).map(k => (k.id === x.id ? { ...k, ...put(start) } : k)) })); });
  };
  const patchTitle = (id: string, next: Partial<Title>) => edit(f => ({ ...f, titles: f.titles.map(x => (x.id === id ? { ...x, ...next } : x)) }));
  const patchTrack = (id: string, next: Partial<Track>) => edit(f => ({ ...f, tracks: f.tracks.map(x => (x.id === id ? { ...x, ...next } : x)) }));

  const spanOf = (x: Track) => (x.loop ? Math.max(SHORTEST, length - x.at) : x.end - x.start);
  const titleRows = rows(film.titles, x => x.start, x => x.end), trackRows = rows(film.tracks, x => x.at, x => x.at + spanOf(x));
  const count = (m: Map<string, number>) => Math.max(0, ...[...m.values()].map(n => n + 1));
  const grip = (side: Side, label: string, down: (e: PointerEvent<HTMLElement>) => void, nudge: (by: number) => void) => (
    <span role="slider" tabIndex={0} aria-label={label} aria-valuenow={0} onPointerDown={down} onKeyDown={(e: KeyboardEvent) => { const by = { ArrowLeft: -0.1, ArrowRight: 0.1 }[e.key]; if (by) { e.preventDefault(); e.stopPropagation(); nudge(e.shiftKey ? by * 10 : by); } }}
      className={cx('ui-focus absolute inset-y-0 z-10 flex w-3.5 cursor-ew-resize touch-none items-center justify-center bg-acc', side === 'start' ? 'left-0 rounded-l-[inherit]' : 'right-0 rounded-r-[inherit]')}><i className="h-4 w-0.5 rounded-full bg-acc-ink/70" /></span>
  );
  const bar = (key: string, on: boolean, left: number, long: number, row: number, high: number, name: string, down: (e: PointerEvent<HTMLElement>) => void, choose: () => void, children: ReactNode) => (
    <div key={key} role="button" tabIndex={0} aria-pressed={on} aria-label={name} onPointerDown={down} onKeyDown={e => { if (e.key === 'Enter') choose(); }} style={{ left: left * px, width: Math.max(10, long * px - 1), top: row * (high + 3), height: high }}
      className={cx('ui-focus absolute cursor-grab overflow-hidden rounded-ui-sm text-[12px] font-medium select-none active:cursor-grabbing', on ? 'touch-none ring-2 ring-acc' : 'touch-pan-x')}>{children}</div>
  );

  return (
    <div ref={box} className="relative overflow-x-auto overscroll-x-contain rounded-ui-lg bg-ui-fill" onPointerDown={e => { if (e.target === e.currentTarget) pick(null); }}>
      <div className="relative px-3 pb-3" style={{ width: whole }}>
        <div onPointerDown={scrub} className="relative h-7 cursor-col-resize touch-none text-[11px] text-ui-muted tabular-nums select-none">
          {Array.from({ length: Math.floor(end / step) + 1 }, (_, i) => <span key={i} className="absolute top-1.5 -translate-x-1/2 first:translate-x-0" style={{ left: i * step * px }}>{stamp(i * step, step < 1)}</span>)}
        </div>
        {film.titles.length > 0 && <div className="relative mb-1.5" style={{ height: count(titleRows) * 27 - 3 }}>
          {film.titles.map(x => { const on = picked?.id === x.id; return bar(x.id, on, x.start, x.end - x.start, titleRows.get(x.id)!, 24, x.sticker ? t[`an_${x.sticker.kind}`] : x.text || t.addTitle, e => slide<Title>(e, x, 'title', x.start, x.end - x.start, start => ({ start, end: start + x.end - x.start })), () => pick({ kind: 'title', id: x.id }), <>
            <span className={cx('flex h-full items-center gap-1.5 bg-acc/25 text-ui-text', on ? 'px-5' : 'px-2')}>{x.sticker ? <Sparkles className="size-3 shrink-0" /> : <Type className="size-3 shrink-0" />}<span className="truncate">{x.sticker ? t[`an_${x.sticker.kind}`] : x.text.split('\n')[0]}</span></span>
            {on && grip('start', t.trimStart, e => drag(e, by => patchTitle(x.id, { start: clamp(stick(x.start + by), 0, x.end - 0.3) })), by => patchTitle(x.id, { start: clamp(x.start + by, 0, x.end - 0.3) }))}
            {on && grip('end', t.trimEnd, e => drag(e, by => patchTitle(x.id, { end: clamp(stick(x.end + by), x.start + 0.3, length) })), by => patchTitle(x.id, { end: clamp(x.end + by, x.start + 0.3, length) }))}
          </>); })}
        </div>}
        <div className="relative h-16">
          {spots.map(({ piece: p, at: from, end: to, over }, i) => {
            const on = picked?.id === p.id, s = shelf[p.src], long = (to - from) * px, moving = shift?.id === p.id, thumb = s ? (64 * s.w) / s.h : 64, n = Math.min(60, Math.ceil(long / thumb));
            return (
              <div key={p.id} role="button" tabIndex={0} aria-pressed={on} aria-label={`${s?.name ?? ''}, ${stamp(lengthOf(p), true)}`} onPointerDown={e => carry(e, p, i)} onKeyDown={e => { if (e.key === 'Enter') { pick({ kind: 'piece', id: p.id }); seek(from); } }}
                style={{ left: from * px, width: Math.max(6, long - 2), transform: moving ? `translateX(${shift.by}px)` : undefined }}
                className={cx('ui-focus absolute inset-y-0 cursor-grab overflow-hidden rounded-ui bg-ui-fill-strong select-none active:cursor-grabbing', on ? 'touch-none ring-2 ring-acc' : 'touch-pan-x', moving && 'z-20 opacity-80 shadow-ui-pop')}>
                <span className="absolute inset-0 flex">{s?.strip.length ? Array.from({ length: n }, (_, k) => { const sec = p.start + (((k + 0.5) * thumb) / px) * p.speed, src = p.kind === 'image' ? s.strip[0] : s.strip[clamp(Math.floor((sec / s.seconds) * s.strip.length), 0, s.strip.length - 1)]; return src && <img key={k} src={src} alt="" draggable={false} style={{ width: thumb }} className="h-full shrink-0 object-cover" />; }) : null}</span>
                {long > 70 && <span className={cx('absolute bottom-1 flex max-w-[calc(100%-1rem)] items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[11px] font-medium text-white', on ? 'left-5' : 'left-1.5')}>{p.kind === 'image' ? <Image className="size-3 shrink-0" /> : p.mute ? <VolumeX className="size-3 shrink-0" /> : null}<span className="truncate">{s?.name}</span>{p.speed !== 1 && <b className="shrink-0">{p.speed.toLocaleString(lang)}×</b>}</span>}
                {over > 0 && <span className="absolute inset-y-0 left-0 bg-linear-to-r from-black/60 to-transparent" style={{ width: over * px }} />}
                {on && grip('start', t.trimStart, e => pull(e, p, 'start'), by => setPiece(p.id, p.kind === 'image' ? trim(p, 'end', p.end - by, 0) : trim(p, 'start', p.start + by, s?.seconds ?? p.end)))}
                {on && grip('end', t.trimEnd, e => pull(e, p, 'end'), by => setPiece(p.id, trim(p, 'end', p.end + by, s?.seconds ?? p.end)))}
              </div>
            );
          })}
          {spots.map(({ piece: p, at: from, over }, i) => i > 0 && !shift && (over > 0 || picked?.id === p.id) && <span key={p.id} aria-hidden className="pointer-events-none absolute top-1 z-10 flex size-5 -translate-x-1/2 items-center justify-center rounded-full bg-ui-surface text-ui-text shadow-ui-knob" style={{ left: (from + over / 2) * px }}><ArrowRightLeft className="size-3" /></span>)}
          {shift && <i className="absolute -inset-y-1 z-30 w-1 -translate-x-1/2 rounded-full bg-acc" style={{ left: (spots.filter(s => s.piece.id !== shift.id)[shift.to]?.at ?? length) * px }} />}
        </div>
        {film.tracks.length > 0 && <div className="relative mt-1.5" style={{ height: count(trackRows) * 37 - 3 }}>
          {film.tracks.map(x => { const on = picked?.id === x.id, s = shelf[x.src], long = Math.min(spanOf(x), Math.max(SHORTEST, length - x.at)), bars = s?.wave ?? [], each = x.end - x.start; return bar(x.id, on, x.at, long, trackRows.get(x.id)!, 34, s?.name ?? '', e => slide<Track>(e, x, 'track', x.at, each, start => ({ at: start })), () => pick({ kind: 'track', id: x.id }), <>
            <svg aria-hidden preserveAspectRatio="none" viewBox={`0 0 ${long * px} 34`} className="absolute inset-0 size-full bg-ui-fill-strong text-acc">
              <path fill="currentColor" opacity={0.75} d={bars.length ? Array.from({ length: Math.min(2000, Math.floor((long * px) / 3)) }, (_, k) => { const sec = x.start + (((k * 3) / px) % each), h = Math.max(1, (bars[Math.floor((sec / s.seconds) * bars.length)] ?? 0) * 26 * Math.min(1, x.volume)); return `M${k * 3} ${17 - h / 2}h2v${h}h-2z`; }).join('') : ''} />
            </svg>
            <span className={cx('absolute bottom-1 flex max-w-[calc(100%-1rem)] items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[11px] text-white', on ? 'left-5' : 'left-1.5')}><Music className="size-3 shrink-0" /><span className="truncate">{s?.name}</span></span>
            {on && grip('start', t.trimStart, e => drag(e, by => { const to = clamp(x.start + by, Math.max(0, x.start - x.at), x.end - 0.5); patchTrack(x.id, { start: to, at: x.at + to - x.start }); }), by => { const to = clamp(x.start + by, Math.max(0, x.start - x.at), x.end - 0.5); patchTrack(x.id, { start: to, at: x.at + to - x.start }); })}
            {on && !x.loop && grip('end', t.trimEnd, e => drag(e, by => patchTrack(x.id, { end: clamp(x.end + by, x.start + 0.5, s?.seconds ?? x.end) })), by => patchTrack(x.id, { end: clamp(x.end + by, x.start + 0.5, s?.seconds ?? x.end) }))}
          </>); })}
        </div>}
        <div ref={needle} className="pointer-events-none absolute inset-y-0 left-3 z-30 w-px bg-ui-text"><i className="absolute top-0 -left-1.5 h-4 w-3 rounded-b-full rounded-t-sm bg-ui-text" /></div>
      </div>
    </div>
  );
}
