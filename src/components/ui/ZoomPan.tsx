import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { cx } from './cx';

interface View { z: number; x: number; y: number }
const FIT: View = { z: 1, x: 0, y: 0 };

/** Wheel (or pinch) zooms to the pointer, drag pans once zoomed in, double click goes back to fit. */
export function ZoomPan({ children, max = 24, className, labels, disabled, controls = true, pan = true, resetKey }: {
  children: React.ReactNode; max?: number; className?: string; labels: { in: string; out: string; fit: string }; disabled?: boolean; controls?: boolean; /** Off while a brush needs the drag; pinch and wheel still zoom. */ pan?: boolean; resetKey?: unknown;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [v, setV] = useState<View>(FIT);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const clampView = useCallback((n: View): View => {
    const el = box.current;
    if (!el || n.z <= 1.001) return FIT;
    const mx = ((n.z - 1) * el.clientWidth) / 2, my = ((n.z - 1) * el.clientHeight) / 2;
    return { z: n.z, x: Math.max(-mx, Math.min(mx, n.x)), y: Math.max(-my, Math.min(my, n.y)) };
  }, []);
  const zoomAt = useCallback((f: number, cx?: number, cy?: number) => setV(o => {
    const r = box.current!.getBoundingClientRect(), z = Math.max(1, Math.min(max, o.z * f)), k = z / o.z;
    const px = (cx ?? r.left + r.width / 2) - r.left - r.width / 2, py = (cy ?? r.top + r.height / 2) - r.top - r.height / 2;
    return clampView({ z, x: px - (px - o.x) * k, y: py - (py - o.y) * k });
  }), [max, clampView]);

  useEffect(() => setV(FIT), [resetKey]);
  useEffect(() => {
    const el = box.current;
    if (!el || disabled) return;
    // Plain wheel keeps scrolling the page until the person is already zoomed in or asks with Ctrl/⌘.
    const wheel = (e: WheelEvent) => { if (!e.ctrlKey && !e.metaKey && !el.dataset.zoomed) return; e.preventDefault(); zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), e.clientX, e.clientY); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [disabled, zoomAt]);

  const move = (e: React.PointerEvent) => {
    const prev = pts.current.get(e.pointerId);
    if (!prev || disabled) return;
    const other = [...pts.current].find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      const before = Math.hypot(prev.x - other.x, prev.y - other.y), now = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      if (before > 0) zoomAt(now / before, (e.clientX + other.x) / 2, (e.clientY + other.y) / 2);
    } else if (pan) setV(o => clampView({ ...o, x: o.x + e.clientX - prev.x, y: o.y + e.clientY - prev.y }));
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const drop = (e: React.PointerEvent) => { pts.current.delete(e.pointerId); };
  const btn = 'ui-focus grid place-items-center h-9 min-w-9 px-2 rounded-full cursor-pointer hover:bg-white/15 disabled:opacity-40 text-xs tabular-nums';
  return (
    <div ref={box} data-zoomed={v.z > 1 || undefined} className={cx('relative overflow-hidden', v.z > 1 && 'touch-none', v.z > 1 && pan && 'cursor-grab active:cursor-grabbing', className)}
      onPointerDown={e => { if (disabled || (e.target as HTMLElement).closest('button')) return; pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (v.z > 1 && pan) e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} onPointerLeave={e => { if (!e.currentTarget.hasPointerCapture(e.pointerId)) drop(e); }}
      onDoubleClick={e => { if (!disabled && pan && !(e.target as HTMLElement).closest('button')) (v.z > 1 ? setV(FIT) : zoomAt(3, e.clientX, e.clientY)); }}>
      <div className="w-full h-full" style={{ transform: `translate(${v.x}px,${v.y}px) scale(${v.z})`, imageRendering: v.z > 6 ? 'pixelated' : undefined, '--zoom': v.z } as React.CSSProperties}>{children}</div>
      {controls && !disabled && (
        <div className="absolute bottom-3 end-3 flex items-center rounded-full bg-black/55 backdrop-blur-md text-white p-0.5">
          <button type="button" className={btn} aria-label={labels.out} title={labels.out} disabled={v.z <= 1} onClick={() => zoomAt(1 / 1.6)}><Minus className="w-4 h-4" /></button>
          <button type="button" className={btn} aria-label={labels.fit} title={labels.fit} onClick={() => setV(FIT)}>{Math.round(v.z * 100)}%</button>
          <button type="button" className={btn} aria-label={labels.in} title={labels.in} disabled={v.z >= max} onClick={() => zoomAt(1.6)}><Plus className="w-4 h-4" /></button>
        </div>
      )}
    </div>
  );
}
