import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { layerBounds, renderComposite } from '../lib/render';
import type { Layer, LogoAsset } from '../types';

interface Box { x: number; y: number; width: number; height: number }
/** The picture with its marks. Drag a mark to place it, the corner to size it, the knob to turn it. */
export function Stage({ source, width, height, layers, assets, selected, bare, onSelect, onPatch, label, turnLabel, sizeLabel }: {
  source: CanvasImageSource; width: number; height: number; layers: Layer[]; assets: Map<string, LogoAsset>; selected: string; bare: boolean; onSelect: (id: string) => void; onPatch: (id: string, p: Partial<Layer>) => void; label: string; turnLabel: string; sizeLabel: string;
}) {
  const host = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [room, setRoom] = useState({ w: 0, h: 0 });
  const [box, setBox] = useState<Box | null>(null);
  const [snap, setSnap] = useState<{ x?: number; y?: number }>({});
  const act = useRef<{ kind: 'move' | 'size' | 'turn'; id: string; x: number; y: number; cx: number; cy: number; scale: number; rotation: number; dist: number; angle: number } | null>(null);
  useLayoutEffect(() => { const el = host.current!, read = () => setRoom({ w: el.clientWidth, h: el.clientHeight }), o = new ResizeObserver(read); read(); o.observe(el); return () => o.disconnect(); }, []);
  const k = Math.min(room.w / width, room.h / height) || 0, W = width * k, H = height * k, d = typeof devicePixelRatio === 'number' ? Math.min(2, devicePixelRatio) : 1;
  useEffect(() => {
    const c = canvas.current; if (!c || W < 1) return;
    const id = requestAnimationFrame(() => {
      const w = Math.round(W * d), h = Math.round(H * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      const g = c.getContext('2d')!; g.clearRect(0, 0, w, h); renderComposite(g, source, w, h, layers, assets, { bypass: bare });
      const l = layers.find(x => x.id === selected && x.visible), b = l && layerBounds(g, l, w, h, assets); setBox(b ? { x: b.x / d, y: b.y / d, width: b.width / d, height: b.height / d } : null);
    });
    return () => cancelAnimationFrame(id);
  }, [source, layers, assets, selected, bare, W, H, d]);

  const at = (e: React.PointerEvent) => { const r = canvas.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const start = (kind: 'move' | 'size' | 'turn') => (e: React.PointerEvent) => {
    e.stopPropagation(); const p = at(e); let id = selected, b = box;
    if (kind === 'move') {
      const g = canvas.current!.getContext('2d')!, hit = [...layers].reverse().map(l => ({ l, b: l.visible ? layerBounds(g, l, W * d, H * d, assets) : null })).find(({ b: q }) => q && p.x * d >= q.x - 12 && p.x * d <= q.x + q.width + 12 && p.y * d >= q.y - 12 && p.y * d <= q.y + q.height + 12);
      if (!hit) return; id = hit.l.id; b = { x: hit.b!.x / d, y: hit.b!.y / d, width: hit.b!.width / d, height: hit.b!.height / d }; onSelect(id);
    }
    const l = layers.find(x => x.id === id); if (!l || !b) return;
    e.currentTarget.setPointerCapture(e.pointerId); const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    act.current = { kind, id, x: p.x, y: p.y, cx, cy, scale: l.scale, rotation: l.rotation, dist: Math.max(8, Math.hypot(p.x - cx, p.y - cy)), angle: Math.atan2(p.y - cy, p.x - cx) };
  };
  const move = (e: React.PointerEvent) => {
    const a = act.current; if (!a) return; const p = at(e);
    if (a.kind === 'size') onPatch(a.id, { scale: Math.max(1, Math.min(100, (a.scale * Math.hypot(p.x - a.cx, p.y - a.cy)) / a.dist)) });
    if (a.kind === 'turn') { const r = a.rotation + ((Math.atan2(p.y - a.cy, p.x - a.cx) - a.angle) * 180) / Math.PI, n = ((((r + 180) % 360) + 360) % 360) - 180, s = Math.round(n / 45) * 45; onPatch(a.id, { rotation: Math.abs(n - s) < 4 ? s : Math.round(n) }); }
    if (a.kind === 'move') { let x = a.cx + p.x - a.x, y = a.cy + p.y - a.y; const g: { x?: number; y?: number } = {}; if (Math.abs(x - W / 2) < 7) { x = W / 2; g.x = x; } if (Math.abs(y - H / 2) < 7) { y = H / 2; g.y = y; } setSnap(g); if (Math.hypot(p.x - a.x, p.y - a.y) > 3) onPatch(a.id, { placement: 'free', pos: { x: Math.max(0, Math.min(1, x / W)), y: Math.max(0, Math.min(1, y / H)) } }); }
  };
  const end = () => { act.current = null; setSnap({}); }, live = { onPointerMove: move, onPointerUp: end, onPointerCancel: end };
  return (
    <div ref={host} className="w-full h-full grid place-items-center">
      <div className="relative" style={{ width: W, height: H }}>
        <canvas ref={canvas} role="img" aria-label={label} className="block w-full h-full touch-none cursor-move" onPointerDown={start('move')} {...live} />
        {snap.x !== undefined && <span className="absolute inset-y-0 w-px bg-acc pointer-events-none" style={{ left: snap.x }} />}{snap.y !== undefined && <span className="absolute inset-x-0 h-px bg-acc pointer-events-none" style={{ top: snap.y }} />}
        {box && !bare && <div className="absolute pointer-events-none rounded-md outline-2 outline-dashed outline-acc" style={{ left: box.x - 6, top: box.y - 6, width: box.width + 12, height: box.height + 12 }}>
          <button type="button" aria-label={turnLabel} title={turnLabel} className="ui-focus pointer-events-auto absolute left-1/2 -top-3.5 -translate-x-1/2 grid place-items-center w-7 h-7 rounded-full bg-acc text-acc-ink shadow cursor-grab touch-none" onPointerDown={start('turn')} {...live}><RotateCw className="w-3.5 h-3.5" /></button>
          <button type="button" aria-label={sizeLabel} title={sizeLabel} className="ui-focus pointer-events-auto absolute -bottom-2.5 -end-2.5 w-6 h-6 rounded-full bg-white border-[5px] border-acc shadow cursor-nwse-resize touch-none" onPointerDown={start('size')} {...live} />
        </div>}
      </div>
    </div>
  );
}
