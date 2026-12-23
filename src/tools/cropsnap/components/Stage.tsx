import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cx } from '../../../components/ui';
import { angleOf, boundsOf, keepInside, type Frame, type Size } from '../lib/frame';
import { shapePath, type Shape } from '../lib/output';
import type { RelRect } from '../lib/render';

const HANDLES: Array<[number, number, string]> = [[0, 0, 'nwse-resize'], [1, 0, 'nesw-resize'], [0, 1, 'nesw-resize'], [1, 1, 'nwse-resize'], [0.5, 0, 'ns-resize'], [0.5, 1, 'ns-resize'], [0, 0.5, 'ew-resize'], [1, 0.5, 'ew-resize']];

/** The picture with the crop frame over it. The outside stays visible but dark, so the framing keeps its context. */
export function Stage({ source, size, frame, ratio, shape, cols, rows, onChange, label }: { source: CanvasImageSource; size: Size; frame: Frame; ratio: number | null; shape: Shape; cols: number; rows: number; onChange: (r: RelRect) => void; label: string }) {
  const host = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [room, setRoom] = useState<Size>({ width: 0, height: 0 });
  const [busy, setBusy] = useState(false);
  const act = useRef<{ x: number; y: number; r: RelRect; hx: number; hy: number } | null>(null), touches = useRef(new Map<number, { x: number; y: number }>());
  useLayoutEffect(() => { const el = host.current!, read = () => setRoom({ width: el.clientWidth - 40, height: el.clientHeight - 40 }), o = new ResizeObserver(read); read(); o.observe(el); return () => o.disconnect(); }, []);
  const b = boundsOf(size, frame), k = Math.min(room.width / b.width, room.height / b.height) || 0, W = b.width * k, H = b.height * k, r = frame.rect, deg = angleOf(frame);
  useEffect(() => {
    const c = canvas.current; if (!c || W < 1) return;
    const d = Math.min(2, devicePixelRatio || 1), g = c.getContext('2d')!; c.width = Math.round(W * d); c.height = Math.round(H * d);
    g.imageSmoothingQuality = 'high'; g.translate(c.width / 2, c.height / 2); g.rotate((deg * Math.PI) / 180); g.scale(frame.flipX ? -1 : 1, frame.flipY ? -1 : 1); g.drawImage(source, (-size.width * k * d) / 2, (-size.height * k * d) / 2, size.width * k * d, size.height * k * d);
  }, [source, size, W, H, k, deg, frame.flipX, frame.flipY]);

  const rel = ratio ? (ratio * b.height) / b.width : 0; // relative width per relative height
  const commit = (n: RelRect) => onChange(frame.tilt ? keepInside(n, size, frame) : n);
  const resize = (o: RelRect, hx: number, hy: number, dx: number, dy: number) => {
    const min = 14 / Math.min(W, H), ax = hx === 0 ? o.x + o.width : hx === 1 ? o.x : o.x + o.width / 2, ay = hy === 0 ? o.y + o.height : hy === 1 ? o.y : o.y + o.height / 2; // the side that stays put
    let w = hx === 0.5 ? o.width : Math.max(min, o.width + (hx === 1 ? dx : -dx)), h = hy === 0.5 ? o.height : Math.max(min, o.height + (hy === 1 ? dy : -dy));
    const maxW = hx === 0 ? ax : hx === 1 ? 1 - ax : 2 * Math.min(ax, 1 - ax), maxH = hy === 0 ? ay : hy === 1 ? 1 - ay : 2 * Math.min(ay, 1 - ay);
    if (rel) { if (hx === 0.5) w = h * rel; else if (hy === 0.5) h = w / rel; else if (w / h > rel) h = w / rel; else w = h * rel; const f = Math.min(1, maxW / w, maxH / h); w *= f; h *= f; } else { w = Math.min(w, maxW); h = Math.min(h, maxH); }
    commit({ x: hx === 0 ? ax - w : hx === 1 ? ax : ax - w / 2, y: hy === 0 ? ay - h : hy === 1 ? ay : ay - h / 2, width: w, height: h });
  };
  const scale = (f: number) => { const m = Math.min(f, 1 / r.width, 1 / r.height), w = r.width * m, h = r.height * m; if (Math.min(w * W, h * H) < 14) return; commit({ x: Math.max(0, Math.min(1 - w, r.x + (r.width - w) / 2)), y: Math.max(0, Math.min(1 - h, r.y + (r.height - h) / 2)), width: w, height: h }); };
  const latest = useRef(scale); latest.current = scale;
  useEffect(() => { const el = host.current!, wheel = (e: WheelEvent) => { if (!(e.target as HTMLElement).closest('[data-crop]')) return; e.preventDefault(); latest.current(Math.exp(e.deltaY * 0.001)); }; el.addEventListener('wheel', wheel, { passive: false }); return () => el.removeEventListener('wheel', wheel); }, []);
  const down = (hx: number, hy: number) => (e: React.PointerEvent) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); act.current = { x: e.clientX, y: e.clientY, r, hx, hy }; setBusy(true); };
  const move = (e: React.PointerEvent) => {
    const a = act.current, prev = touches.current.get(e.pointerId); if (!a || !prev) return;
    const other = [...touches.current].find(([id]) => id !== e.pointerId)?.[1];
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (other) { scale(Math.hypot(prev.x - other.x, prev.y - other.y) / Math.max(1, Math.hypot(e.clientX - other.x, e.clientY - other.y))); act.current = { ...a, x: e.clientX, y: e.clientY, r }; return; }
    const dx = (e.clientX - a.x) / W, dy = (e.clientY - a.y) / H;
    if (a.hx < 0) commit({ ...a.r, x: Math.max(0, Math.min(1 - a.r.width, a.r.x + dx)), y: Math.max(0, Math.min(1 - a.r.height, a.r.y + dy)) }); else resize(a.r, a.hx, a.hy, dx, dy);
  };
  const up = (e: React.PointerEvent) => { touches.current.delete(e.pointerId); if (!touches.current.size) { act.current = null; setBusy(false); } };
  const w = r.width * W, h = r.height * H, live = { onPointerMove: move, onPointerUp: up, onPointerCancel: up };
  const lines = cols * rows > 1 ? { x: cols, y: rows } : { x: 3, y: 3 };
  return (
    <div ref={host} className="relative w-full h-full grid place-items-center overflow-hidden">
      <div className="relative" style={{ width: W, height: H }}>
        <canvas ref={canvas} className="block w-full h-full" />
        <Mask W={W} H={H} x={r.x * W} y={r.y * H} w={w} h={h} shape={shape} soft={busy} />
        <div data-crop role="group" aria-label={label} tabIndex={0} className="ui-focus absolute cursor-move touch-none shadow-[0_0_0_1.5px_#fff,0_0_0_2.5px_rgba(0,0,0,.35)]" style={{ left: r.x * W, top: r.y * H, width: w, height: h }} onPointerDown={down(-1, -1)} {...live}
          onKeyDown={e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); const n = e.shiftKey ? 10 : 1; commit({ ...r, x: Math.max(0, Math.min(1 - r.width, r.x + (d[0] * n) / b.width)), y: Math.max(0, Math.min(1 - r.height, r.y + (d[1] * n) / b.height)) }); }}>
          <div className={cx('absolute inset-0 pointer-events-none transition-opacity', busy || cols * rows > 1 ? 'opacity-80' : 'opacity-0')}>
            {Array.from({ length: lines.x - 1 }, (_, i) => <span key={`x${i}`} className="absolute inset-y-0 w-px bg-white" style={{ left: `${((i + 1) / lines.x) * 100}%` }} />)}
            {Array.from({ length: lines.y - 1 }, (_, i) => <span key={`y${i}`} className="absolute inset-x-0 h-px bg-white" style={{ top: `${((i + 1) / lines.y) * 100}%` }} />)}
          </div>
          {HANDLES.map(([hx, hy, cursor]) => (hx === 0.5 && w < 70) || (hy === 0.5 && h < 70) ? null : (
            <span key={`${hx}${hy}`} className="absolute grid place-items-center w-9 h-9 -translate-x-1/2 -translate-y-1/2 touch-none" style={{ left: `${hx * 100}%`, top: `${hy * 100}%`, cursor }} onPointerDown={down(hx, hy)} {...live}>
              {hx === 0.5 || hy === 0.5 ? <span className={cx('rounded-full bg-white shadow', hx === 0.5 ? 'w-7 h-1' : 'w-1 h-7')} /> : <span className={cx('w-5 h-5 border-white', hx ? 'border-r-4 -translate-x-1.5' : 'border-l-4 translate-x-1.5', hy ? 'border-b-4 -translate-y-1.5' : 'border-t-4 translate-y-1.5')} />}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function Mask({ W, H, x, y, w, h, shape, soft }: { W: number; H: number; x: number; y: number; w: number; h: number; shape: Shape; soft: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current; if (!c || W < 1) return;
    const d = Math.min(2, devicePixelRatio || 1), g = c.getContext('2d')!; c.width = W * d; c.height = H * d; g.scale(d, d);
    g.fillStyle = `rgba(0,0,0,${soft ? 0.5 : 0.68})`; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'destination-out'; g.translate(x, y); g.fillStyle = '#000'; g.fill(shapePath(shape, w, h));
  }, [W, H, x, y, w, h, shape, soft]);
  return <canvas ref={ref} aria-hidden="true" className="absolute inset-0 w-full h-full pointer-events-none" />;
}
