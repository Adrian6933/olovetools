import React, { useEffect, useRef, useState } from 'react';
import { cx } from '../../../components/ui';
import type { Peaks } from '../lib/clip';

export interface Range { a: number; b: number }

/** Waveform in bars. Drag to select, drag an edge to adjust, click to move the playhead. */
export function Wave({ peaks, duration, rate, view, onView, sel, onSel, head, onHead, fadeIn, fadeOut, label, className }: {
  peaks: Peaks; duration: number; rate: number; view: Range; onView: (v: Range) => void; sel: Range | null; onSel: (r: Range | null) => void; head: number; onHead: (t: number) => void; fadeIn: number; fadeOut: number; label: string; className?: string;
}) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [w, setW] = useState(0);
  const [theme, setTheme] = useState(0);
  const drag = useRef<{ kind: 'new' | 'a' | 'b'; from: number; x: number } | null>(null);
  const span = view.b - view.a;
  const x = (t: number) => ((t - view.a) / span) * w;

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(box.current!);
    const mo = new MutationObserver(() => setTheme(n => n + 1));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    return () => { ro.disconnect(); mo.disconnect(); };
  }, []);

  useEffect(() => {
    const c = canvas.current!, h = c.clientHeight, dpr = devicePixelRatio || 1;
    if (!w || !h) return;
    c.width = w * dpr; c.height = h * dpr;
    const g = c.getContext('2d')!, css = getComputedStyle(c), on = css.getPropertyValue('--color-acc').trim() || css.color, off = css.color;
    g.scale(dpr, dpr);
    const step = 5, bar = 3, per = (span * rate) / peaks.bucket / (w / step), start = (view.a * rate) / peaks.bucket;
    const s0 = sel ? x(sel.a) : 0, s1 = sel ? x(sel.b) : w, lo = sel?.a ?? 0, hi = sel?.b ?? duration;
    for (let i = 0; i * step < w; i++) {
      let m = 0;
      const from = Math.floor(start + i * per), to = Math.max(from + 1, Math.floor(start + (i + 1) * per));
      for (let k = from; k < to; k++) if (peaks.max[k] > m) m = peaks.max[k];
      const px = i * step + 1, t = view.a + ((px + 1) / w) * span;
      if (t > duration) break;
      const fade = Math.min(1, fadeIn ? (t - lo) / fadeIn : 1, fadeOut ? (hi - t) / fadeOut : 1), inside = px >= s0 - 1 && px <= s1;
      const bh = Math.max(3, Math.pow(m, 0.8) * (h - 12) * (inside ? Math.max(0.04, Math.sin((Math.max(0, fade) * Math.PI) / 2)) : 1));
      g.fillStyle = inside ? on : off; g.globalAlpha = inside ? 1 : 0.35;
      g.beginPath(); g.roundRect(px, (h - bh) / 2, bar, bh, 1.5); g.fill();
    }
  }, [peaks, view.a, view.b, w, sel, duration, rate, fadeIn, fadeOut, theme]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = box.current!;
    const wheel = (e: WheelEvent) => {
      const r = el.getBoundingClientRect(), at = view.a + ((e.clientX - r.left) / r.width) * span;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const next = Math.min(duration, Math.max(0.05, span * Math.exp(e.deltaY * 0.004))), a = Math.min(duration - next, Math.max(0, at - ((at - view.a) / span) * next));
        onView({ a, b: a + next });
      } else if (span < duration - 0.001 && (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey)) {
        e.preventDefault();
        const d = ((e.deltaX || e.deltaY) / r.width) * span, a = Math.min(duration - span, Math.max(0, view.a + d));
        onView({ a, b: a + span });
      }
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });

  const at = (cx: number) => { const r = box.current!.getBoundingClientRect(); return Math.min(duration, Math.max(0, view.a + ((cx - r.left) / r.width) * span)); };
  const down = (e: React.PointerEvent, kind: 'new' | 'a' | 'b') => { e.stopPropagation(); box.current!.setPointerCapture(e.pointerId); drag.current = { kind, from: kind === 'a' ? sel!.b : kind === 'b' ? sel!.a : at(e.clientX), x: e.clientX }; };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || (d.kind === 'new' && Math.abs(e.clientX - d.x) < 4)) return;
    const t = at(e.clientX);
    onSel({ a: Math.min(t, d.from), b: Math.max(t, d.from) });
  };
  const up = (e: React.PointerEvent) => { const d = drag.current; drag.current = null; if (d?.kind === 'new' && Math.abs(e.clientX - d.x) < 4) { onHead(at(e.clientX)); if (sel) onSel(null); } };
  const edge = (k: 'a' | 'b') => {
    const v = sel![k], left = x(v);
    if (left < -8 || left > w + 8) return null;
    return <button type="button" role="slider" aria-label={`${label} ${k === 'a' ? 1 : 2}`} aria-valuemin={0} aria-valuemax={Number(duration.toFixed(2))} aria-valuenow={Number(v.toFixed(2))} onPointerDown={e => down(e, k)}
      onKeyDown={e => { const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!n) return; e.preventDefault(); const t = Math.min(duration, Math.max(0, v + n * (e.shiftKey ? 1 : 0.05))); onSel(k === 'a' ? { a: Math.min(t, sel!.b - 0.02), b: sel!.b } : { a: sel!.a, b: Math.max(t, sel!.a + 0.02) }); }}
      className="ui-focus absolute inset-y-0 w-6 -translate-x-1/2 cursor-ew-resize touch-none grid place-items-center" style={{ left }}><span className="h-full w-[3px] rounded-full bg-acc grid place-items-center"><span className="w-3 h-8 rounded-full bg-acc shadow-ui-knob" /></span></button>;
  };
  return (
    <div ref={box} dir="ltr" className={cx('relative select-none cursor-text touch-pan-y text-ui-subtle', className)} onPointerDown={e => down(e, 'new')} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; }}>
      {sel && <div className="absolute inset-y-0 bg-acc/12 rounded-lg pointer-events-none" style={{ left: Math.max(0, x(sel.a)), width: Math.max(0, Math.min(w, x(sel.b)) - Math.max(0, x(sel.a))) }} />}
      <canvas ref={canvas} role="img" aria-label={label} className="absolute inset-0 w-full h-full" />
      {sel && <>{edge('a')}{edge('b')}</>}
      {head >= view.a && head <= view.b && <span className="absolute -inset-y-1 w-0.5 rounded-full bg-ui-text pointer-events-none" style={{ left: x(head) }} />}
    </div>
  );
}
