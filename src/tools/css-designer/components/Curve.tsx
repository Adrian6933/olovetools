import { useRef } from 'react';
import type { ToolProps } from '../../../sites/props';
import { cx } from '../../../components/ui';
import { easeCss } from '../lib/css';
import { EASES } from '../lib/ideas';
import type { Design } from '../types';

type Ease = Design['move']['ease']; const X = (v: number) => 20 + v * 100, Y = (v: number) => 130 - v * 80;
/** How a movement speeds up and slows down, with two points to drag. */
export default function Curve({ t, ease, onChange }: { t: ToolProps['t']; ease: Ease; onChange: (e: Ease) => void }) {
  const svg = useRef<SVGSVGElement>(null), [a, b, c, d] = ease, line = ([p, q, r, s]: Ease, x = X, y = Y) => `M${x(0)} ${y(0)}C${x(p)} ${y(q)} ${x(r)} ${y(s)} ${x(1)} ${y(1)}`;
  const set = (i: 0 | 2, x: number, y: number) => { const next = [...ease] as Ease; next[i] = Math.round(Math.max(0, Math.min(1, x)) * 100) / 100; next[i + 1] = Math.round(Math.max(-0.3, Math.min(1.6, y)) * 100) / 100; onChange(next); };
  const drag = (i: 0 | 2) => (e: React.PointerEvent) => { e.preventDefault(); const el = e.currentTarget as SVGElement; el.setPointerCapture(e.pointerId); const go = (q: PointerEvent) => { const r = svg.current!.getBoundingClientRect(), k = 140 / r.width; set(i, ((q.clientX - r.left) * k - 20) / 100, (130 - (q.clientY - r.top) * k) / 80); }, end = () => { el.removeEventListener('pointermove', go as EventListener); el.removeEventListener('pointerup', end); }; el.addEventListener('pointermove', go as EventListener); el.addEventListener('pointerup', end); };
  const keys = (i: 0 | 2) => (e: React.KeyboardEvent) => { const by = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, [number, number]>)[e.key]; if (by) { e.preventDefault(); set(i, ease[i] + by[0] * 0.05, ease[i + 1] + by[1] * 0.05); } };
  return (
    <div className="flex gap-4 items-center">
      <svg ref={svg} viewBox="0 0 140 150" className="w-36 shrink-0 rounded-ui bg-ui-fill touch-none">
        <path d={`M${X(0)} ${Y(0)}H${X(1)}M${X(0)} ${Y(1)}H${X(1)}`} stroke="var(--color-ui-border-strong)" strokeDasharray="3 3" /><path d={`M${X(0)} ${Y(0)}L${X(a)} ${Y(b)}M${X(1)} ${Y(1)}L${X(c)} ${Y(d)}`} stroke="var(--color-ui-muted)" /><path d={line(ease)} fill="none" stroke="var(--ui-accent)" strokeWidth="3" strokeLinecap="round" />
        {([0, 2] as const).map(i => <circle key={i} tabIndex={0} role="slider" aria-label={`${t.curve} ${i / 2 + 1}`} aria-valuenow={ease[i]} aria-valuetext={`${ease[i]}, ${ease[i + 1]}`} cx={X(ease[i])} cy={Y(ease[i + 1])} r="7" fill="#fff" stroke="var(--ui-accent)" strokeWidth="2.5" className="cursor-grab active:cursor-grabbing outline-none focus-visible:stroke-[4px]" onPointerDown={drag(i)} onKeyDown={keys(i)} />)}
      </svg>
      <div className="grid grid-cols-2 gap-2 flex-1">{EASES.map((e, i) => <button key={i} type="button" aria-label={`${t.curve}: ${easeCss(e)}`} aria-pressed={e.join() === ease.join()} onClick={() => onChange(e)} className={cx('ui-focus rounded-ui p-1.5 cursor-pointer', e.join() === ease.join() ? 'bg-acc/15 text-acc-text' : 'bg-ui-fill text-ui-muted hover:text-ui-text')}><svg viewBox="0 0 60 44" className="w-full h-9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d={line(e, v => 10 + v * 40, v => 36 - v * 24)} /></svg></button>)}</div>
    </div>
  );
}
