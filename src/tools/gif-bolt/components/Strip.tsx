import React, { useEffect, useRef } from 'react';
import { cx } from '../../../components/ui';
import type { Still } from '../lib/clip';

function Thumb({ still: s, i, on, ms, onPick, onDrop, onDrag }: { still: Still; i: number; on: boolean; ms: string; onPick: (shift: boolean) => void; onDrop: () => void; onDrag: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null), h = 128, w = Math.max(40, Math.min(240, Math.round((s.width / s.height) * h)));
  useEffect(() => { const c = ref.current!; c.width = w; c.height = h; c.getContext('2d')!.drawImage(s.image, 0, 0, w, h); }, [s, w]);
  return (
    <button type="button" draggable aria-pressed={on} aria-label={`${i + 1}, ${ms}`} onClick={e => onPick(e.shiftKey)} onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/x-frame', ''); onDrag(); }} onDragOver={e => { if (e.dataTransfer.types.includes('text/x-frame')) e.preventDefault(); }} onDrop={e => { if (e.dataTransfer.types.includes('text/x-frame')) { e.preventDefault(); e.stopPropagation(); onDrop(); } }}
      className={cx('ui-focus relative shrink-0 h-16 rounded-lg overflow-hidden cursor-grab ui-checker', on ? 'outline-[3px] outline-acc' : 'outline-1 outline-ui-line')}>
      <canvas ref={ref} aria-hidden="true" className="h-full w-auto pointer-events-none" /><span className="absolute bottom-0.5 left-0.5 rounded bg-black/65 text-white text-[11px] leading-4 px-1 tabular-nums">{ms}</span>
    </button>
  );
}
/** Every frame in a row. Click to choose, Shift to choose several, drag to reorder. */
export function Strip({ stills, chosen, seconds, label, onChoose, onMove }: { stills: Still[]; chosen: Set<number>; seconds: (s: Still) => string; label: string; onChoose: (ids: Set<number>) => void; onMove: (from: number, to: number) => void }) {
  const last = useRef(0), drag = useRef(-1);
  const pick = (i: number, shift: boolean) => { const id = stills[i].id; if (shift) { const [a, b] = [Math.min(last.current, i), Math.max(last.current, i)]; onChoose(new Set(stills.slice(a, b + 1).map(s => s.id))); } else { last.current = i; onChoose(chosen.has(id) && chosen.size === 1 ? new Set() : new Set([id])); } };
  return <div role="group" aria-label={label} className="flex gap-1.5 overflow-x-auto p-1 pb-3 [scrollbar-width:thin]">{stills.map((s, i) => <Thumb key={s.id} still={s} i={i} on={chosen.has(s.id)} ms={seconds(s)} onPick={shift => pick(i, shift)} onDrag={() => { drag.current = i; }} onDrop={() => { if (drag.current >= 0 && drag.current !== i) onMove(drag.current, i); drag.current = -1; }} />)}</div>;
}
