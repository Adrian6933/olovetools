import { useCallback, useEffect, useRef, useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, cx } from '../../../components/ui';
import type { Cut, Moment } from '../lib/types';
import type { Player } from '../../../lib/film/usePlayer';
import { stamp } from '../../../lib/film/time';

const STEPS = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
interface Props { t: ToolProps['t']; length: number; player: Player; cuts: Cut[]; moments: Moment[]; mark: number | null; active: number | null; onActive: (id: number | null) => void; onChange: (id: number, next: Partial<Cut>) => void }
interface Drag { what: 'seek' | 'pan' | 'start' | 'end' | 'move'; id?: number; from: number; cut?: Cut }

/** Above, a stretch up close to place the edges; below, the whole video to go anywhere. */
export function Timeline({ t, length, player, cuts, moments, mark, active, onActive, onChange }: Props) {
  const near = useRef<HTMLDivElement>(null), far = useRef<HTMLDivElement>(null), heads = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)], drag = useRef<Drag | null>(null);
  const [span, setSpan] = useState(() => Math.min(length, 180)), [from, setFrom] = useState(0), view = useRef({ from, span });
  view.current = { from, span };
  const goTo = useCallback((at: number, size = view.current.span) => setFrom(Math.max(0, Math.min(at, length - size))), [length]);
  const { watch, now, seek } = player;

  useEffect(() => watch(s => {
    const v = view.current, spots = [((s - v.from) / v.span) * 100, (s / length) * 100];
    heads.forEach((h, i) => { if (h.current) { h.current.style.left = `${spots[i]}%`; h.current.style.opacity = spots[i] < 0 || spots[i] > 100 ? '0' : '1'; } });
    // The close-up follows the needle, unless a hand is on it.
    if (!drag.current && (s < v.from || s > v.from + v.span * 0.96)) goTo(s - v.span * 0.1);
  }), [watch, length, goTo, from, span]); // eslint-disable-line react-hooks/exhaustive-deps

  const zoom = useCallback((k: number, about = now()) => {
    const v = view.current, size = Math.max(4, Math.min(length, v.span * k)), part = Math.min(1, Math.max(0, (about - v.from) / v.span));
    setSpan(size);
    goTo(about - part * size, size);
  }, [goTo, length, now]);
  const timeAt = (x: number) => { const r = near.current!.getBoundingClientRect(); return view.current.from + ((x - r.left) / r.width) * view.current.span; };

  useEffect(() => {
    const el = near.current!;
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoom(Math.exp(e.deltaY / 200), timeAt(e.clientX)); }
      else if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) { e.preventDefault(); goTo(view.current.from + ((e.deltaX || e.deltaY) / el.clientWidth) * view.current.span); }
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [goTo, zoom]);

  const down = (e: React.PointerEvent, what: Drag['what'], cut?: Cut) => {
    if (e.button) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { what, id: cut?.id, cut, from: timeAt(e.clientX) };
    if (cut) onActive(cut.id);
    if (what === 'seek') seek(timeAt(e.clientX));
    if (what === 'pan') pan(e.clientX);
  };
  const pan = (x: number) => { const r = far.current!.getBoundingClientRect(), s = Math.max(0, Math.min(1, (x - r.left) / r.width)) * length; seek(s); goTo(s - view.current.span / 2); };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (d.what === 'pan') return pan(e.clientX);
    const s = timeAt(e.clientX);
    if (d.what === 'seek') return seek(s);
    if (d.what === 'move') { const by = Math.max(-d.cut!.start, Math.min(length - d.cut!.end, s - d.from)); if (Math.abs(by) > view.current.span * 0.004) onChange(d.id!, { start: d.cut!.start + by, end: d.cut!.end + by }); return; }
    onChange(d.id!, { [d.what]: s });
    seek(s);
  };
  const up = () => { drag.current = null; };
  const keys = (e: React.KeyboardEvent, c: Cut, edge: 'start' | 'end') => {
    const by = { ArrowLeft: -0.1, ArrowRight: 0.1 }[e.key];
    if (by) { e.preventDefault(); e.stopPropagation(); const s = c[edge] + by * (e.shiftKey ? 10 : 1); onChange(c.id, { [edge]: s }); seek(s); }
  };

  const gap = STEPS.find(s => span / s <= 8) ?? 7200, ticks: number[] = [];
  for (let s = Math.ceil(from / gap) * gap; s <= from + span; s += gap) ticks.push(s);
  const seen = (a: number, b: number) => b > from && a < from + span, near100 = (s: number) => `${((s - from) / span) * 100}%`, far100 = (s: number) => `${(s / length) * 100}%`;
  const handle = 'ui-focus absolute inset-y-0 z-10 w-4 touch-none cursor-ew-resize bg-acc grid place-items-center after:h-5 after:w-0.5 after:rounded-full after:bg-[var(--ui-accent-ink)]';
  return (
    <div className="space-y-2 select-none" dir="ltr">
      <div ref={near} className="relative h-24 touch-pan-y overflow-hidden rounded-ui bg-ui-surface shadow-ui-card" onPointerDown={e => down(e, 'seek')} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {ticks.map(s => <span key={s} className="absolute top-0 h-full border-s border-ui-border ps-1.5 pt-1 text-[11px] text-ui-muted tabular-nums" style={{ left: near100(s) }}>{stamp(s, gap < 1)}</span>)}
        {moments.filter(m => seen(m.start, m.end)).map(m => <span key={m.start} title={m.title} className="absolute bottom-0 rounded-t-sm bg-acc/35" style={{ left: near100(m.start), width: `${((m.end - m.start) / span) * 100}%`, height: `${10 + m.weight * 45}%` }} />)}
        {mark !== null && seen(mark, mark) && <span className="absolute inset-y-0 w-1 bg-acc" style={{ left: near100(mark) }} />}
        {cuts.filter(c => seen(c.start, c.end)).map((c, i) => (
          <div key={c.id} className={cx('absolute top-7 bottom-2 min-w-1 overflow-hidden rounded-ui-sm', c.id === active ? 'z-10 bg-acc text-acc-ink' : 'bg-acc/45')} style={{ left: near100(c.start), width: `${((c.end - c.start) / span) * 100}%` }}>
            <div className="absolute inset-0 truncate px-5 py-1.5 text-[13px] font-medium cursor-grab touch-none" onPointerDown={e => down(e, 'move', c)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>{c.name || i + 1}</div>
            {c.id === active && (['start', 'end'] as const).map(edge => (
              <span key={edge} role="slider" tabIndex={0} aria-label={edge === 'start' ? t.start : t.end} aria-valuemin={0} aria-valuemax={length} aria-valuenow={c[edge]} aria-valuetext={stamp(c[edge], true)}
                className={cx(handle, edge === 'start' ? 'start-0' : 'end-0')} onKeyDown={e => keys(e, c, edge)} onPointerDown={e => down(e, edge, c)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
            ))}
          </div>
        ))}
        <div ref={heads[0]} className="pointer-events-none absolute inset-y-0 z-20 w-0.5 -ms-px bg-ui-text" />
      </div>
      <div className="flex items-center gap-1">
        <div ref={far} className="relative h-10 flex-1 touch-none overflow-hidden rounded-ui-sm bg-ui-fill cursor-pointer" onPointerDown={e => down(e, 'pan')} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          {moments.map(m => <span key={m.start} className="absolute bottom-0 w-0.5 bg-acc/70" style={{ left: far100(m.start), height: `${15 + m.weight * 85}%` }} />)}
          {cuts.map(c => <span key={c.id} className="absolute top-0 h-1.5 min-w-1 rounded-full bg-acc" style={{ left: far100(c.start), width: far100(c.end - c.start) }} />)}
          <span className="absolute inset-y-0 min-w-1.5 rounded-ui-sm border-2 border-ui-text/60 bg-ui-text/10" style={{ left: far100(from), width: far100(span) }} />
          <div ref={heads[1]} className="pointer-events-none absolute inset-y-0 w-0.5 bg-ui-text" />
        </div>
        <Button size="icon" variant="ghost" aria-label={t.zoomOut} icon={<ZoomOut />} onClick={() => zoom(2)} />
        <Button size="icon" variant="ghost" aria-label={t.zoomIn} icon={<ZoomIn />} onClick={() => zoom(0.5)} />
      </div>
    </div>
  );
}
