import React, { useRef } from 'react';
import { cx } from './cx';

export const clock = (s: number, ms = true): string => {
  const v = Math.max(0, s), m = Math.floor(v / 60), h = Math.floor(m / 60);
  const sec = ms ? (v % 60).toFixed(1).padStart(4, '0') : String(Math.floor(v % 60)).padStart(2, '0');
  return h ? `${h}:${String(m % 60).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};

/** Timeline with two handles and a playhead. `children` is the strip behind it: stills or a waveform. */
export function Trim({ duration, start, end, time, onChange, onSeek, startLabel, endLabel, min = 0.1, className, children }: {
  duration: number; start: number; end: number; time?: number; onChange: (start: number, end: number) => void; onSeek?: (t: number) => void;
  startLabel: string; endLabel: string; min?: number; className?: string; children?: React.ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<'start' | 'end' | 'seek' | null>(null);
  const pct = (t: number) => `${duration ? (t / duration) * 100 : 0}%`;
  const at = (x: number) => { const r = box.current!.getBoundingClientRect(); return Math.min(duration, Math.max(0, ((x - r.left) / r.width) * duration)); };
  const move = (k: 'start' | 'end', t: number) => (k === 'start' ? onChange(Math.max(0, Math.min(t, end - min)), end) : onChange(start, Math.min(duration, Math.max(t, start + min))));
  const apply = (x: number) => { const t = at(x); if (drag.current === 'seek') onSeek?.(t); else if (drag.current) { move(drag.current, t); onSeek?.(t); } };
  const handle = (k: 'start' | 'end') => {
    const v = k === 'start' ? start : end;
    return (
      <button
        type="button" role="slider" aria-label={k === 'start' ? startLabel : endLabel} aria-valuemin={0} aria-valuemax={Number(duration.toFixed(2))} aria-valuenow={Number(v.toFixed(2))} aria-valuetext={clock(v)}
        onPointerDown={e => { e.stopPropagation(); drag.current = k; box.current!.setPointerCapture(e.pointerId); }}
        onKeyDown={e => { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1 }[e.key]; if (d) { e.preventDefault(); move(k, v + d * (e.shiftKey ? 1 : 0.1)); } }}
        className={cx('ui-focus absolute inset-y-0 z-20 w-4 grid place-items-center bg-acc cursor-ew-resize touch-none before:absolute before:-inset-x-2 before:inset-y-0', k === 'start' ? '-translate-x-full rounded-s-lg' : 'rounded-e-lg')}
        style={{ left: pct(v) }}
      ><span className="w-0.5 h-5 rounded-full bg-acc-ink/80" /></button>
    );
  };
  return (
    <div dir="ltr" className={cx('px-4', className)}>
      <div
        ref={box} className="relative h-16 select-none touch-none cursor-pointer"
        onPointerDown={e => { drag.current = 'seek'; e.currentTarget.setPointerCapture(e.pointerId); apply(e.clientX); }}
        onPointerMove={e => { if (drag.current) apply(e.clientX); }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
      >
        <div className="absolute inset-0 overflow-hidden bg-ui-fill rounded-lg">{children}</div>
        <div className="absolute inset-y-0 left-0 bg-ui-bg/70 rounded-s-lg" style={{ width: pct(start) }} />
        <div className="absolute inset-y-0 right-0 bg-ui-bg/70 rounded-e-lg" style={{ width: `${100 - (duration ? (end / duration) * 100 : 100)}%` }} />
        <div className="absolute inset-y-0 border-y-[3px] border-acc pointer-events-none" style={{ left: pct(start), right: `${100 - (duration ? (end / duration) * 100 : 100)}%` }} />
        {time !== undefined && <div className="absolute -inset-y-1 z-10 w-0.5 -ml-px rounded-full bg-ui-text shadow pointer-events-none" style={{ left: pct(time) }} />}
        {handle('start')}{handle('end')}
      </div>
    </div>
  );
}
