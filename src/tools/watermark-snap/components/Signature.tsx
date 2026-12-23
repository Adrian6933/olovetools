import React, { useRef, useState } from 'react';
import { Button } from '../../../components/ui';

/** Sign with the finger or the mouse. Speed thins the line, as a pen would. */
export function Signature({ t, onDone, onCancel }: { t: Record<string, any>; onDone: (png: Blob) => void; onCancel: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null), last = useRef<{ x: number; y: number; w: number; mx: number; my: number } | null>(null);
  const [empty, setEmpty] = useState(true);
  const at = (e: React.PointerEvent) => { const r = ref.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * 1200, y: ((e.clientY - r.top) / r.height) * 480 }; };
  const move = (e: React.PointerEvent) => {
    const o = last.current; if (!o) return;
    const p = at(e), d = Math.hypot(p.x - o.x, p.y - o.y); if (d < 2) return;
    const w = o.w * 0.7 + Math.max(9, 22 - d * 0.14) * 0.3, mx = (o.x + p.x) / 2, my = (o.y + p.y) / 2, g = ref.current!.getContext('2d')!;
    g.lineCap = g.lineJoin = 'round'; g.lineWidth = w; g.strokeStyle = '#000'; g.beginPath(); g.moveTo(o.mx, o.my); g.quadraticCurveTo(o.x, o.y, mx, my); g.stroke();
    last.current = { ...p, w, mx, my }; setEmpty(false);
  };
  const done = () => {
    const c = ref.current!, d = c.getContext('2d')!.getImageData(0, 0, 1200, 480).data; let x0 = 1200, y0 = 480, x1 = 0, y1 = 0;
    for (let y = 0; y < 480; y++) for (let x = 0; x < 1200; x++) if (d[(y * 1200 + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const o = document.createElement('canvas'); o.width = x1 - x0 + 24; o.height = y1 - y0 + 24; o.getContext('2d')!.drawImage(c, 12 - x0, 12 - y0); o.toBlob(b => b && onDone(b), 'image/png');
  };
  return (
    <div className="space-y-3">
      <canvas ref={ref} width={1200} height={480} aria-label={t.signHere} className="block w-full rounded-ui-lg bg-white touch-none cursor-crosshair shadow-[inset_0_0_0_1px_rgba(128,128,128,.3)]"
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); const p = at(e); last.current = { ...p, w: 16, mx: p.x, my: p.y }; }} onPointerMove={move} onPointerUp={() => { last.current = null; }} onPointerCancel={() => { last.current = null; }} />
      <p className="text-center text-sm text-ui-muted">{t.signHere}</p>
      <div className="flex gap-2"><Button fill onClick={onCancel}>{t.ui.close}</Button><Button fill variant="primary" disabled={empty} onClick={done}>{t.useSignature}</Button></div>
    </div>
  );
}
