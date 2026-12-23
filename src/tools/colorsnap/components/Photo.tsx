import React, { useEffect, useRef, useState } from 'react';
import { cx } from '../../../components/ui';
import { rgbToHex, type RGB } from '../lib/color';
import { colorAt } from '../lib/files';

export interface Dot extends RGB { id: number; x: number; y: number }
/** The picture with one dot per colour. Drag a dot to change its colour; press anywhere to add one. */
export function Photo({ canvas, data, dots, selected, onSelect, onMove, onAdd, label, dotLabel }: { canvas: HTMLCanvasElement; data: ImageData; dots: Dot[]; selected: number; onSelect: (id: number) => void; onMove: (id: number, x: number, y: number, c: RGB) => void; onAdd: (x: number, y: number, c: RGB) => void; label: string; dotLabel: string }) {
  const view = useRef<HTMLCanvasElement>(null), lens = useRef<HTMLCanvasElement>(null), held = useRef<number | null>(null);
  const [at, setAt] = useState<{ x: number; y: number; c: RGB } | null>(null);
  useEffect(() => { const c = view.current!; c.width = canvas.width; c.height = canvas.height; c.getContext('2d')!.drawImage(canvas, 0, 0); }, [canvas]);
  useEffect(() => { if (!at || !lens.current) return; const g = lens.current.getContext('2d')!, n = 11; g.imageSmoothingEnabled = false; g.clearRect(0, 0, 132, 132); g.drawImage(canvas, Math.round(at.x * (canvas.width - 1)) - 5, Math.round(at.y * (canvas.height - 1)) - 5, n, n, 0, 0, 132, 132); g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(60, 60, 12, 12); }, [at, canvas]);
  const point = (e: React.PointerEvent) => { const r = view.current!.getBoundingClientRect(), x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); return { x, y, c: colorAt(data, x, y) }; };
  return (
    <div className="relative mx-auto w-fit select-none">
      <canvas ref={view} role="img" aria-label={label} className="block max-w-full max-h-[62vh] rounded-[1.5rem] cursor-crosshair" onPointerMove={e => { if (held.current === null && e.pointerType === 'mouse') setAt(point(e)); }} onPointerLeave={() => { if (held.current === null) setAt(null); }} onClick={e => { const p = point(e as unknown as React.PointerEvent); onAdd(p.x, p.y, p.c); }} />
      {dots.map(d => <button key={d.id} type="button" aria-label={`${dotLabel} ${rgbToHex(d.r, d.g, d.b)}`} aria-pressed={d.id === selected} style={{ left: `${d.x * 100}%`, top: `${d.y * 100}%`, background: rgbToHex(d.r, d.g, d.b) }}
        className={cx('ui-focus absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-[0_2px_10px_rgba(0,0,0,.45)] cursor-grab active:cursor-grabbing touch-none', d.id === selected ? 'w-10 h-10 z-10' : 'w-7 h-7')}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); held.current = d.id; onSelect(d.id); setAt({ x: d.x, y: d.y, c: d }); }}
        onPointerMove={e => { if (held.current !== d.id || !e.buttons) return; const p = point(e); if (Math.hypot(p.x - d.x, p.y - d.y) < 0.004) return; setAt(p); onMove(d.id, p.x, p.y, p.c); }}
        onPointerUp={() => { held.current = null; setAt(null); }} onPointerCancel={() => { held.current = null; setAt(null); }}
        onKeyDown={e => { const s = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key]; if (!s) return; e.preventDefault(); const x = Math.max(0, Math.min(1, d.x + s[0] * 0.01)), y = Math.max(0, Math.min(1, d.y + s[1] * 0.01)); onMove(d.id, x, y, colorAt(data, x, y)); }} />)}
      {at && <div aria-hidden="true" className="absolute z-20 pointer-events-none -translate-x-1/2" style={{ left: `${Math.max(12, Math.min(88, at.x * 100))}%`, top: `${at.y * 100}%`, marginTop: at.y < 0.35 ? 28 : -164 }}><canvas ref={lens} width={132} height={132} className="block w-[7.5rem] h-[7.5rem] rounded-full border-[6px] shadow-xl" style={{ borderColor: rgbToHex(at.c.r, at.c.g, at.c.b) }} /><span className="block mx-auto -mt-3 relative w-fit px-2.5 py-1 rounded-full bg-black/80 text-white text-xs font-mono">{rgbToHex(at.c.r, at.c.g, at.c.b)}</span></div>}
    </div>
  );
}
