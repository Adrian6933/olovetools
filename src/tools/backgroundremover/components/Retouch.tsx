import React, { useEffect, useRef, useState } from 'react';
import { Brush, Eraser, Lasso, Redo2, Undo2, Wand2 } from 'lucide-react';
import { Button, Segmented, Slider, ZoomPan, cx, useShortcuts } from '../../../components/ui';
import { fillPolygon, floodFill, invertMask, paintDisc } from '../lib/mask';
import type { Source } from '../lib/scene';

type Tool = 'erase' | 'restore' | 'wand' | 'lasso';
const KEEP = 12;

/** Hand retouch over the original photo. What is removed stays faintly visible, so it can be painted back. */
export function Retouch({ src, mask, onCommit, t }: { src: Source; mask: Uint8ClampedArray; onCommit: (m: Uint8ClampedArray) => void; t: Record<string, any> }) {
  const ui = t.ui, size = { width: src.width, height: src.height };
  const canvas = useRef<HTMLCanvasElement>(null), cursor = useRef<HTMLDivElement>(null), work = useRef(mask), past = useRef<Uint8ClampedArray[]>([]), next = useRef<Uint8ClampedArray[]>([]);
  const [tool, setTool] = useState<Tool>('erase');
  const [brush, setBrush] = useState(6);
  const [tolerance, setTolerance] = useState(28);
  const [, bump] = useState(0);
  const last = useRef<{ x: number; y: number } | null>(null), path = useRef<{ x: number; y: number }[]>([]);
  const radius = (brush / 200) * Math.min(src.width, src.height);

  const paint = (x0 = 0, y0 = 0, x1 = src.width, y1 = src.height) => {
    const g = canvas.current?.getContext('2d'), a = Math.max(0, Math.floor(x0)), b = Math.max(0, Math.floor(y0)), w = Math.min(src.width, Math.ceil(x1)) - a, h = Math.min(src.height, Math.ceil(y1)) - b;
    if (!g || w <= 0 || h <= 0) return;
    const out = g.createImageData(w, h), m = work.current, p = src.pixels;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = (y + b) * src.width + x + a, q = (y * w + x) * 4; out.data[q] = p[s * 4]; out.data[q + 1] = p[s * 4 + 1]; out.data[q + 2] = p[s * 4 + 2]; out.data[q + 3] = 46 + (m[s] * 209) / 255; }
    g.putImageData(out, a, b);
  };
  useEffect(() => { work.current = mask; paint(); }, [mask, src]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { past.current = []; next.current = []; bump(n => n + 1); }, [src]);

  const at = (e: React.PointerEvent) => { const r = canvas.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * src.width, y: ((e.clientY - r.top) / r.height) * src.height }; };
  const remember = () => { past.current = [...past.current.slice(1 - KEEP), new Uint8ClampedArray(work.current)]; next.current = []; work.current = new Uint8ClampedArray(work.current); };
  const commit = () => { bump(n => n + 1); onCommit(work.current); };
  const travel = (from: typeof past, to: typeof past) => { const m = from.current.pop(); if (!m) return; to.current.push(work.current); work.current = m; paint(); commit(); };
  const stroke = (p: { x: number; y: number }, value: number) => {
    const o = last.current ?? p, d = Math.hypot(p.x - o.x, p.y - o.y), n = Math.max(1, Math.ceil(d / Math.max(1, radius / 4)));
    for (let i = 1; i <= n; i++) paintDisc(work.current, size, o.x + ((p.x - o.x) * i) / n, o.y + ((p.y - o.y) * i) / n, radius, value, 0.75);
    paint(Math.min(o.x, p.x) - radius - 2, Math.min(o.y, p.y) - radius - 2, Math.max(o.x, p.x) + radius + 2, Math.max(o.y, p.y) + radius + 2);
    last.current = p;
  };
  const brushy = tool === 'erase' || tool === 'restore';
  const valueFor = (e: React.PointerEvent) => ((tool === 'restore') !== (e.altKey || e.buttons === 2) ? 255 : 0);
  const down = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId); const p = at(e); remember();
    if (brushy) { last.current = null; stroke(p, valueFor(e)); }
    else if (tool === 'wand') { floodFill(work.current, src.pixels, size, p.x, p.y, tolerance, e.altKey ? 255 : 0); paint(); commit(); }
    else path.current = [p];
  };
  const move = (e: React.PointerEvent) => {
    const c = cursor.current, host = canvas.current!;
    if (c) { const d = ((radius * 2) / src.width) * host.offsetWidth, r = host.getBoundingClientRect(), k = host.offsetWidth / r.width; c.style.cssText = `width:${d}px;height:${d}px;left:${(e.clientX - r.left) * k}px;top:${(e.clientY - r.top) * k}px`; }
    if (!e.buttons || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const p = at(e);
    if (brushy) stroke(p, valueFor(e));
    else if (tool === 'lasso') { const q = path.current[path.current.length - 1], g = canvas.current!.getContext('2d')!; path.current.push(p); g.lineWidth = Math.max(2, src.width / 500); g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(p.x, p.y); g.stroke(); }
  };
  const up = (e: React.PointerEvent) => {
    if (tool === 'lasso' && path.current.length > 2) { fillPolygon(work.current, size, path.current, e.altKey ? 255 : 0); }
    if (tool === 'lasso') paint();
    path.current = []; last.current = null;
    if (tool !== 'wand') commit();
  };
  useShortcuts({ 'mod+z': () => travel(past, next), 'shift+mod+z': () => travel(next, past), e: () => setTool('erase'), r: () => setTool('restore'), w: () => setTool('wand'), l: () => setTool('lasso'), '[': () => setBrush(b => Math.max(1, b - 2)), ']': () => setBrush(b => Math.min(40, b + 2)) });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Segmented label={t.retouch} value={tool} onChange={setTool} options={([['erase', <Eraser key="e" />, t.eraseTool], ['restore', <Brush key="r" />, t.restoreTool], ['wand', <Wand2 key="w" />, t.wandTool], ['lasso', <Lasso key="l" />, t.lassoTool]] as const).map(([value, icon, l]) => ({ value, ariaLabel: l, label: <>{icon}<span className="max-sm:hidden">{l}</span></> }))} />
        {brushy && <label className="flex items-center gap-3 text-sm text-ui-muted w-44">{t.brush}<Slider label={t.brushSizeLabel} min={1} max={40} value={brush} onChange={setBrush} /></label>}
        {tool === 'wand' && <label className="flex items-center gap-3 text-sm text-ui-muted w-52">{t.toleranceLabel}<Slider label={t.toleranceLabel} min={4} max={120} value={tolerance} onChange={setTolerance} /></label>}
        <span className="ms-auto flex gap-1"><Button size="sm" variant="ghost" onClick={() => { remember(); invertMask(work.current); paint(); commit(); }}>{t.invertBtn}</Button><Button size="icon-sm" variant="ghost" aria-label={ui.undo} title={ui.undo} disabled={!past.current.length} icon={<Undo2 />} onClick={() => travel(past, next)} /><Button size="icon-sm" variant="ghost" aria-label={ui.redo} title={ui.redo} disabled={!next.current.length} icon={<Redo2 />} onClick={() => travel(next, past)} /></span>
      </div>
      <ZoomPan pan={false} labels={{ in: t.zoomInLabel, out: t.zoomOutLabel, fit: t.zoomFitLabel }} resetKey={src} className="rounded-ui-xl ui-checker shadow-ui-card">
        <div className="grid place-items-center p-3"><div className="relative group"><canvas ref={canvas} width={src.width} height={src.height} className={cx('block max-w-full max-h-[62vh] touch-none', brushy ? 'cursor-none' : 'cursor-crosshair')} onContextMenu={e => e.preventDefault()} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
          {brushy && <div ref={cursor} aria-hidden="true" className="absolute rounded-full -translate-x-1/2 -translate-y-1/2 pointer-events-none border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,.6)] opacity-0 group-hover:opacity-100" />}</div></div>
      </ZoomPan>
      <p className="text-[13px] text-ui-muted text-center">{t[`${tool}Hint2`]}</p>
    </div>
  );
}
