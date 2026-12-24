import { useRef } from 'react';
import type { ToolProps } from '../../sites/props';
import type { Box } from '../../lib/film/types';

const SMALLEST = 0.06, limit = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/** The frame that says where the camera is on the picture. */
export function CamBox({ t, box, onChange }: { t: ToolProps['t']; box: Box; onChange: (b: Box) => void }) {
  const drag = useRef<{ x: number; y: number; box: Box; size: boolean } | null>(null), el = useRef<HTMLDivElement>(null);
  const to = (b: Box, dx: number, dy: number, size: boolean): Box => size
    ? { ...b, w: limit(b.w + dx, SMALLEST, 1 - b.x), h: limit(b.h + dy, SMALLEST, 1 - b.y) }
    : { ...b, x: limit(b.x + dx, 0, 1 - b.w), y: limit(b.y + dy, 0, 1 - b.h) };
  const down = (e: React.PointerEvent, size: boolean) => { e.stopPropagation(); e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, box, size }; };
  const move = (e: React.PointerEvent) => { const d = drag.current; if (!d) return; const r = el.current!.parentElement!.getBoundingClientRect(); onChange(to(d.box, (e.clientX - d.x) / r.width, (e.clientY - d.y) / r.height, d.size)); };
  const up = () => { drag.current = null; };
  const key = (e: React.KeyboardEvent) => {
    const by = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key];
    if (by) { e.preventDefault(); e.stopPropagation(); onChange(to(box, by[0] * 0.01, by[1] * 0.01, e.shiftKey)); }
  };
  return (
    <div ref={el} role="group" tabIndex={0} aria-label={t.camBox} onKeyDown={key} onPointerDown={e => down(e, false)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      className="ui-focus absolute cursor-move touch-none rounded-md border-3 border-[var(--ui-accent)] shadow-[0_0_0_9999px_rgba(0,0,0,.35)]" style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` }}>
      <span className="absolute -end-3 -bottom-3 size-7 touch-none cursor-nwse-resize rounded-full border-3 border-white bg-acc shadow-ui-knob" onPointerDown={e => down(e, true)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
    </div>
  );
}
