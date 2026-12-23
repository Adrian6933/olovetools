import { useEffect, useRef, useState, type PointerEvent as Press, type RefObject } from 'react';

export interface Drag { ids: string[]; x: number; y: number; /** Goes before this position. */ to: number }
const FAR = 6, HOLD = 260, EDGE = 90;

/** Moves items of a grid by dragging: at once with a mouse, after a short press with a finger. */
export function useDrag(box: RefObject<HTMLElement | null>, many: (id: string) => string[], drop: (ids: string[], to: number) => void) {
  const [drag, setDrag] = useState<Drag | null>(null), live = useRef<Drag | null>(null), moved = useRef(false), latest = useRef({ many, drop }); latest.current = { many, drop };
  const end = useRef<() => void>(undefined); useEffect(() => () => end.current?.(), []);
  const start = (id: string) => (e: Press<HTMLElement>) => {
    if (e.button || (e.target as HTMLElement).closest('[data-still]')) return; const touch = e.pointerType !== 'mouse', from = { x: e.clientX, y: e.clientY }; let now = from, on = false, frame = 0; moved.current = false;
    const place = () => { const cards = [...box.current!.querySelectorAll<HTMLElement>('[data-card]')]; let best = 0, near = Infinity; cards.forEach((c, i) => { const r = c.getBoundingClientRect(), dx = now.x - (r.left + r.width / 2), dy = Math.max(r.top - now.y, now.y - r.bottom, 0), d = dy * 4 + Math.abs(dx); if (d < near) { near = d; best = i + (dx > 0 ? 1 : 0); } }); live.current = { ids: live.current!.ids, ...now, to: best }; setDrag(live.current); };
    const run = () => { const down = now.y - (innerHeight - EDGE), up = EDGE - now.y, by = down > 0 ? down : up > 0 ? -up : 0; if (by) scrollBy(0, Math.max(-22, Math.min(22, by / 4))); if (by) place(); frame = requestAnimationFrame(run); };
    const begin = () => { on = moved.current = true; live.current = { ids: latest.current.many(id), ...now, to: 0 }; if (touch) navigator.vibrate?.(12); place(); frame = requestAnimationFrame(run); }, hold = touch ? setTimeout(begin, HOLD) : undefined;
    const move = (ev: PointerEvent) => { now = { x: ev.clientX, y: ev.clientY }; if (on) place(); else if (Math.hypot(now.x - from.x, now.y - from.y) > FAR) { if (touch) finish(false); else begin(); } };
    const still = (ev: TouchEvent) => { if (on) ev.preventDefault(); }, up = () => finish(true), cancel = () => finish(false), key = (ev: KeyboardEvent) => { if (ev.key === 'Escape') finish(false); };
    const finish = (ok: boolean) => { clearTimeout(hold); cancelAnimationFrame(frame); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel); removeEventListener('touchmove', still); removeEventListener('keydown', key); end.current = undefined; const d = live.current; live.current = null; setDrag(null); if (on && ok && d) latest.current.drop(d.ids, d.to); };
    end.current = () => finish(false); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', cancel); addEventListener('touchmove', still, { passive: false }); addEventListener('keydown', key);
  };
  return { drag, start, /** True for the click that ends a drag, which is not a click on the item. */ dragged: () => moved.current };
}
