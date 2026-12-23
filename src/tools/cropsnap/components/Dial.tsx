import React, { useRef } from 'react';

/** Ruler to straighten with, like the one in a phone's photo editor. Double click goes back to zero. */
export function Dial({ value, onChange, label, min = -45, max = 45 }: { value: number; onChange: (n: number) => void; label: string; min?: number; max?: number }) {
  const grab = useRef<{ x: number; v: number } | null>(null), PX = 7;
  const set = (n: number) => { const v = Math.max(min, Math.min(max, Math.round(n * 10) / 10)); onChange(Math.abs(v) < 0.25 ? 0 : v); };
  return (
    <div role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={`${value}°`} title={label}
      className="ui-focus relative h-14 w-full max-w-md mx-auto overflow-hidden rounded-xl cursor-ew-resize touch-none select-none text-white"
      style={{ maskImage: 'linear-gradient(90deg,transparent,#000 25%,#000 75%,transparent)' }}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); grab.current = { x: e.clientX, v: value }; }} onPointerMove={e => { if (grab.current) set(grab.current.v - (e.clientX - grab.current.x) / PX); }}
      onPointerUp={() => { grab.current = null; }} onPointerCancel={() => { grab.current = null; }} onDoubleClick={() => onChange(0)}
      onKeyDown={e => { const d = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : 0; if (d) { e.preventDefault(); e.stopPropagation(); set(value + d * (e.shiftKey ? 1 : 0.1)); } if (e.key === 'Home') onChange(0); }}>
      <span className="absolute inset-x-0 top-0 text-center text-sm font-medium tabular-nums">{value.toFixed(1)}°</span>
      <svg className="absolute left-1/2 bottom-0" width={(max - min) * PX + 2} height="26" style={{ transform: `translateX(${-(value - min) * PX - 1}px)` }} aria-hidden="true">
        {Array.from({ length: max - min + 1 }, (_, i) => { const n = i + min, big = n % 5 === 0; return <line key={i} x1={i * PX + 1} x2={i * PX + 1} y1={n === 0 ? 2 : big ? 9 : 14} y2="22" stroke="currentColor" strokeWidth={n === 0 ? 2 : 1} opacity={n === 0 ? 1 : big ? 0.75 : 0.35} />; })}
      </svg>
      <span className="absolute left-1/2 bottom-1 w-0.5 h-6 -translate-x-1/2 rounded bg-acc" />
    </div>
  );
}
