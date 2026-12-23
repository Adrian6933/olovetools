import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MoveHorizontal, RotateCw } from 'lucide-react';
import type { Layer, Meme, Picture } from '../types';
import type { Moving } from '../lib/motion';
import { layerAt, loadArt, paintBack, paintLayers, sheetOf, sizeOf, type Own } from '../lib/render';

type Kind = 'move' | 'size' | 'wide' | 'turn';
/** The meme, live. The picture and the captions are separate canvases, so a video never redraws the text. */
export function Stage({ meme, picture, moving, own, epoch, selected, onSelect, onPatch, onWrite, onPan, labels }: {
  meme: Meme; picture: Picture; moving: Pick<Moving, 'now'> | null; /** Drags the picture itself where there is no caption, in fractions of the sheet. */ onPan?: (dx: number, dy: number) => void; own: Own; epoch: number; selected: string; onSelect: (id: string) => void; onPatch: (id: string, p: Partial<Layer>) => void; onWrite: () => void; labels: { stage: string; turn: string; size: string; wide: string };
}) {
  const host = useRef<HTMLDivElement>(null), back = useRef<HTMLCanvasElement>(null), front = useRef<HTMLCanvasElement>(null), [room, setRoom] = useState({ w: 0, h: 0 }), [guide, setGuide] = useState<{ x?: boolean; y?: boolean }>({});
  const pan = useRef<{ x: number; y: number } | null>(null), act = useRef<{ kind: Kind; l: Layer; x: number; y: number; dist: number; angle: number } | null>(null);
  useLayoutEffect(() => { const el = host.current!, read = () => setRoom({ w: el.clientWidth, h: el.clientHeight }), o = new ResizeObserver(read); read(); o.observe(el); return () => o.disconnect(); }, []);
  const s = sheetOf(meme), k = Math.min(room.w / s.width, room.h / s.height) || 0, W = s.width * k, H = s.height * k, d = typeof devicePixelRatio === 'number' ? Math.min(2, devicePixelRatio) : 1, px = k * d;
  const fit = (c: HTMLCanvasElement) => { const w = Math.max(1, Math.round(W * d)), h = Math.max(1, Math.round(H * d)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); return g; };
  useEffect(() => {
    if (W < 1) return; let id = 0; const draw = () => { if (!back.current) return; paintBack(fit(back.current), meme, moving ? moving.now() : picture, px); if (moving) id = requestAnimationFrame(draw); };
    id = requestAnimationFrame(draw); return () => cancelAnimationFrame(id);
  }, [meme.width, meme.height, meme.top, meme.bottom, meme.paper, meme.whole, picture, moving, W, H, px]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (W < 1) return; let live = true; const draw = () => { if (live && front.current) paintLayers(fit(front.current), meme, own, px, epoch); }; const id = requestAnimationFrame(draw); void loadArt(meme).then(draw); return () => { live = false; cancelAnimationFrame(id); }; }, [meme, own, epoch, W, H, px]); // eslint-disable-line react-hooks/exhaustive-deps

  const at = (e: React.PointerEvent) => { const r = front.current!.getBoundingClientRect(); return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k }; };
  const centre = (l: Layer) => ({ x: (l.x / 100) * meme.width, y: s.top + (l.y / 100) * meme.height });
  const start = (kind: Kind) => (e: React.PointerEvent) => {
    e.stopPropagation(); const p = at(e), l = kind === 'move' ? layerAt(meme, own, p.x, p.y, 8 / k, epoch) : meme.layers.find(q => q.id === selected);
    if (!l) { onSelect(''); if (onPan && kind === 'move') { pan.current = p; e.currentTarget.setPointerCapture(e.pointerId); } return; } if (kind === 'move') onSelect(l.id);
    e.currentTarget.setPointerCapture(e.pointerId); const c = centre(l); act.current = { kind, l, x: p.x, y: p.y, dist: Math.max(6, Math.hypot(p.x - c.x, p.y - c.y)), angle: Math.atan2(p.y - c.y, p.x - c.x) };
  };
  const move = (e: React.PointerEvent) => {
    if (pan.current) { const q = at(e); onPan!((q.x - pan.current.x) / s.width, (q.y - pan.current.y) / s.height); pan.current = q; return; } const a = act.current; if (!a) return; const p = at(e), c = centre(a.l), l = a.l;
    if (a.kind === 'move') {
      if (Math.hypot(p.x - a.x, p.y - a.y) * k < 3) return; let x = c.x + p.x - a.x, y = c.y + p.y - a.y; const near = 7 / k, mx = meme.width / 2, my = s.top + meme.height / 2, g = { x: Math.abs(x - mx) < near, y: Math.abs(y - my) < near }; if (g.x) x = mx; if (g.y) y = my; setGuide(g);
      onPatch(l.id, { x: (Math.max(0, Math.min(s.width, x)) / meme.width) * 100, y: ((Math.max(0, Math.min(s.height, y)) - s.top) / meme.height) * 100 });
    } else if (a.kind === 'turn') { const r = l.turn + ((Math.atan2(p.y - c.y, p.x - c.x) - a.angle) * 180) / Math.PI, n = ((((r + 180) % 360) + 360) % 360) - 180, q = Math.round(n / 45) * 45; onPatch(l.id, { turn: Math.abs(n - q) < 4 ? q : Math.round(n) }); }
    else if (a.kind === 'wide' && l.kind === 'text') { const r = (-l.turn * Math.PI) / 180, dx = (p.x - c.x) * Math.cos(r) - (p.y - c.y) * Math.sin(r); onPatch(l.id, { w: Math.max(8, Math.min(140, (Math.abs(dx) * 200) / meme.width)), h: Math.max(l.h, 60) }); }
    else { const f = Math.hypot(p.x - c.x, p.y - c.y) / a.dist; onPatch(l.id, l.kind === 'text' ? { size: Math.max(1.5, Math.min(60, l.size * f)), w: Math.max(8, Math.min(140, l.w * f)), h: Math.max(3, Math.min(140, l.h * f)) } : { size: Math.max(2, Math.min(200, l.size * f)) }); }
  };
  const end = () => { act.current = pan.current = null; setGuide({}); }, live = { onPointerMove: move, onPointerUp: end, onPointerCancel: end };
  const l = meme.layers.find(q => q.id === selected), b = l && sizeOf(l, meme, own, epoch), c = l && centre(l);
  const knob = 'ui-focus pointer-events-auto absolute grid place-items-center w-7 h-7 rounded-full bg-white text-black shadow-[0_1px_5px_rgba(0,0,0,.45)] touch-none [&>svg]:w-3.5 [&>svg]:h-3.5';
  return (
    <div ref={host} className="w-full h-full grid place-items-center overflow-hidden">
      <div className="relative" style={{ width: W, height: H }}>
        <canvas ref={back} aria-hidden="true" className="absolute inset-0 w-full h-full rounded-xl" />
        <canvas ref={front} role="img" aria-label={labels.stage} className={`absolute inset-0 w-full h-full rounded-xl ${selected || onPan ? 'touch-none' : 'touch-pan-y'} cursor-move`} onPointerDown={start('move')} onDoubleClick={onWrite} {...live} />
        {guide.x && <span className="absolute inset-y-0 left-1/2 w-px bg-white mix-blend-difference pointer-events-none" />}{guide.y && <span className="absolute inset-x-0 h-px bg-white mix-blend-difference pointer-events-none" style={{ top: (s.top + meme.height / 2) * k }} />}
        {l && b && c && <div className="absolute pointer-events-none rounded-lg border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,.5)]" style={{ width: b.w * k + 10, height: b.h * k + 10, left: c.x * k, top: c.y * k, transform: `translate(-50%,-50%) rotate(${l.turn}deg)` }}>
          <button type="button" aria-label={labels.turn} title={labels.turn} className={`${knob} left-1/2 -translate-x-1/2 -bottom-9 cursor-grab`} onPointerDown={start('turn')} {...live}><RotateCw /></button>
          {l.kind === 'text' && <button type="button" aria-label={labels.wide} title={labels.wide} className={`${knob} top-1/2 -translate-y-1/2 -right-3.5 cursor-ew-resize`} onPointerDown={start('wide')} {...live}><MoveHorizontal /></button>}
          <button type="button" aria-label={labels.size} title={labels.size} className={`${knob} -bottom-3.5 -right-3.5 cursor-nwse-resize`} onPointerDown={start('size')} {...live}><span className="w-3 h-3 rounded-full bg-acc" /></button>
        </div>}
      </div>
    </div>
  );
}
