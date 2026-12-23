import React, { useRef, useState } from 'react';
import { ChevronsLeftRight } from 'lucide-react';
import { ZoomPan } from './ZoomPan';
import { cx } from './cx';

/** Before and after on the same spot: drag the divider, zoom in to look at the pixels. */
export function Compare({ before, after, width, height, labels, zoomLabels, className, resetKey }: {
  before: string; after: string; width: number; height: number; labels: { before: string; after: string; handle: string }; zoomLabels: { in: string; out: string; fit: string }; className?: string; resetKey?: unknown;
}) {
  const [at, setAt] = useState(50);
  const frame = useRef<HTMLDivElement>(null);
  const move = (x: number) => { const r = frame.current!.getBoundingClientRect(); setAt(Math.max(0, Math.min(100, ((x - r.left) / r.width) * 100))); };
  const tag = 'absolute top-3 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-white text-xs font-medium pointer-events-none';
  return (
    <div className={cx('relative', className)}>
      <ZoomPan labels={zoomLabels} resetKey={resetKey} className="rounded-ui-xl ui-checker shadow-ui-card">
        <div className="grid place-items-center">
          <div ref={frame} className="relative select-none max-w-full" style={{ aspectRatio: `${width} / ${height}`, width: `min(100%, calc(66vh * ${width / height}))` }}>
            <img src={after} alt="" draggable={false} className="absolute inset-0 w-full h-full" />
            <img src={before} alt="" draggable={false} className="absolute inset-0 w-full h-full" style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }} />
            <div className="absolute inset-y-0 w-0" style={{ left: `${at}%` }}>
              <span className="absolute inset-y-0 -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgba(0,0,0,.25)]" style={{ width: 'calc(2px / var(--zoom, 1))' }} />
              <button type="button" role="slider" aria-label={labels.handle} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(at)}
                className="ui-focus absolute top-1/2 grid place-items-center w-11 h-11 rounded-full bg-white text-black shadow-ui-pop cursor-ew-resize touch-none" style={{ transform: 'translate(-50%,-50%) scale(calc(1 / var(--zoom, 1)))' }}
                onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e.clientX); }}
                onKeyDown={e => { const d = e.key === 'ArrowLeft' ? -2 : e.key === 'ArrowRight' ? 2 : 0; if (d) { e.preventDefault(); setAt(v => Math.max(0, Math.min(100, v + d))); } }}><ChevronsLeftRight className="w-5 h-5" /></button>
            </div>
          </div>
        </div>
      </ZoomPan>
      <span className={cx(tag, 'start-3', at < 12 && 'opacity-0')}>{labels.before}</span><span className={cx(tag, 'end-3', at > 88 && 'opacity-0')}>{labels.after}</span>
    </div>
  );
}
