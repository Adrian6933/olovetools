import React, { useEffect, useRef, useState } from 'react';
import { cx } from '../../../components/ui';

const STEP = 16, MID = 40;
/** The zip itself. `at` is how far it is closed, from 0 to 1; it doubles as the progress bar. */
export function Zipper({ at, label, className }: { at: number; label?: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null), [W, setW] = useState(960);
  useEffect(() => { const seen = new ResizeObserver(([e]) => setW(Math.max(STEP * 8, Math.round(e.contentRect.width / STEP) * STEP))); seen.observe(ref.current!); return () => seen.disconnect(); }, []);
  const x = Math.round(Math.max(18, Math.min(W - 18, at * W))), gap = (p: number) => (p <= x ? 0 : Math.round(300 * (1 - Math.exp(-(p - x) * 0.011))) / 10), edge = (dir: 1 | -1) => Array.from({ length: 33 }, (_, i) => { const p = (i / 32) * W; return `${i ? 'L' : 'M'}${p} ${MID + dir * (13 + gap(p))}`; }).join('');
  return (
    <div ref={ref} className={cx('overflow-hidden', className)} {...(label ? { role: 'progressbar', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(at * 100) } : { 'aria-hidden': true })}>
      <svg viewBox={`0 0 ${W} 80`} preserveAspectRatio="none" className="block w-full h-20 [&_*]:motion-safe:transition-transform [&_*]:duration-300 [&_*]:ease-out" aria-hidden="true">
        {([-1, 1] as const).map(d => <path key={d} d={edge(d)} fill="none" stroke="var(--color-ui-border-strong)" strokeWidth="2" />)}
        {Array.from({ length: W / STEP }, (_, i) => { const p = i * STEP + STEP / 2, up = i % 2 ? 1 : -1; return <rect key={i} x={p - 5} y={MID - 8 + (up === 1 ? 2 : -2)} width="10" height="12" rx="3" fill={p <= x ? 'var(--ui-accent)' : 'var(--color-ui-subtle)'} opacity={p <= x ? 1 : 0.55} style={{ transform: `translateY(${up * gap(p)}px)` }} />; })}
        <g style={{ transform: `translateX(${x}px)` }}><path d={`M-17 ${MID - 13}q0-6 6-6h22q6 0 6 6v16q0 14-17 19q-17-5-17-19z`} fill="var(--color-ui-text)" /><rect x="-5" y={MID - 9} width="10" height="14" rx="4" fill="var(--color-ui-surface)" /><rect x="-3.500" y={MID - 2} width="7" height="34" rx="3.500" fill="var(--color-ui-text)" stroke="var(--color-ui-surface)" strokeWidth="2" /></g>
      </svg>
    </div>
  );
}
