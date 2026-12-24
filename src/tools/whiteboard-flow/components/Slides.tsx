import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, useShortcuts } from '../../../components/ui';
import { BARE, type Desk } from '../lib/desk';
import { rows } from '../lib/geo';
import type { Rect } from '../lib/types';

/** Goes through the frames one by one, with the pointer drawing a light. */
export function Slides({ t, desk, onSlide, onClose }: { t: ToolProps['t']; desk: Desk; onSlide: (r: Rect) => void; onClose: () => void }) {
  const [list] = useState<Rect[]>(() => { const f = rows(desk.items.filter(i => i.kind === 'frame')).flat(); return f.length ? f : [desk.all]; }), [at, setAt] = useState(0), run = useRef(0);
  const go = useCallback((to: Rect, slowly: boolean) => {
    cancelAnimationFrame(run.current);
    const a = desk.view, b = desk.viewOf(to, 6, 24, BARE), start = performance.now(), long = slowly && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 450 : 0;
    const step = () => { const p = long ? Math.min(1, (performance.now() - start) / long) : 1, e = 1 - (1 - p) ** 3, k = a.k * (b.k / a.k) ** e, mix = Math.abs(b.k - a.k) < 1e-6 ? e : (k - a.k) / (b.k - a.k); desk.view = { k, x: a.x + (b.x - a.x) * mix, y: a.y + (b.y - a.y) * mix }; desk.draw(); if (p < 1) run.current = requestAnimationFrame(step); };
    step();
  }, [desk]);
  useEffect(() => { const again = () => go(list[at], false), size = new ResizeObserver(() => setTimeout(again)); onSlide(list[at]); go(list[at], true); size.observe(document.documentElement); return () => { size.disconnect(); cancelAnimationFrame(run.current); }; }, [at, go, list, onSlide]);
  const move = (by: number) => setAt(k => Math.max(0, Math.min(list.length - 1, k + by)));
  useShortcuts({ arrowright: () => move(1), arrowleft: () => move(-1), space: () => move(1), pagedown: () => move(1), pageup: () => move(-1), escape: onClose });
  return (
    <div className="absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-full bg-black/70 p-1.5 text-white backdrop-blur-xl">
      {list.length > 1 && <><Button size="icon" variant="ghost" className="text-white" aria-label={t.before} icon={<ChevronLeft />} disabled={!at} onClick={() => move(-1)} /><span className="min-w-14 text-center text-[15px] tabular-nums">{at + 1} / {list.length}</span><Button size="icon" variant="ghost" className="text-white" aria-label={t.after} icon={<ChevronRight />} disabled={at === list.length - 1} onClick={() => move(1)} /></>}
      <Button size="icon" variant="ghost" className="text-white" aria-label={t.endShow} icon={<X />} onClick={onClose} />
    </div>
  );
}
