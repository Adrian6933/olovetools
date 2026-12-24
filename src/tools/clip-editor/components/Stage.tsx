import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { cx } from '../../../components/ui';
import { clamp, lay, onAt, sheetOf, type Title } from '../lib/model';
import { boxOf, fitOf } from '../lib/paint';
import type { Playing } from '../lib/usePlayer';
import type { Project } from '../lib/useProject';

const SNAP = 0.015;
const near = (n: number, to: number) => (Math.abs(n - to) < SNAP ? to : n);

/** The picture. Texts are moved with the finger, and so is whatever sticks out of the frame. */
export function Stage({ project, playing, label, className }: { project: Project; playing: Playing; label: string; className?: string }) {
  const { film, edit, picked, pick, shelf } = project, { canvas, now, pause, toggle, watch } = playing;
  const size = sheetOf(film.ratio, 720), frame = useRef<HTMLDivElement>(null), [guide, setGuide] = useState<{ x: boolean; y: boolean } | null>(null);
  const title = picked?.kind === 'title' ? film.titles.find(x => x.id === picked.id) : undefined;

  // The outline follows the text, and hides while the text is not on screen.
  useEffect(() => {
    const el = frame.current, ctx = canvas.current?.getContext('2d', { alpha: false });
    if (!el || !ctx || !title) return;
    return watch(time => {
      const b = boxOf(ctx, size.width, size.height, title), on = time >= title.start && time < title.end;
      el.style.cssText = on ? `left:${(b.x / size.width) * 100}%;top:${(b.y / size.height) * 100}%;width:${(b.w / size.width) * 100}%;height:${(b.h / size.height) * 100}%` : 'display:none';
    });
  }, [title, size.width, size.height, canvas, watch]);

  const point = (e: PointerEvent) => { const r = canvas.current!.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, r }; };
  const patch = (id: string, next: Partial<Title>) => edit(f => ({ ...f, titles: f.titles.map(x => (x.id === id ? { ...x, ...next } : x)) }));

  const drag = (e: PointerEvent<HTMLElement>, move: (dx: number, dy: number, e: globalThis.PointerEvent) => void, tap?: () => void) => {
    const el = e.currentTarget, from = { x: e.clientX, y: e.clientY }, { r } = point(e);
    let moved = false;
    el.setPointerCapture(e.pointerId);
    const go = (m: globalThis.PointerEvent) => { if (!moved && Math.hypot(m.clientX - from.x, m.clientY - from.y) < 4) return; moved = true; move((m.clientX - from.x) / r.width, (m.clientY - from.y) / r.height, m); };
    const end = () => { el.removeEventListener('pointermove', go); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', end); setGuide(null); };
    const up = () => { end(); if (!moved) tap?.(); };
    el.addEventListener('pointermove', go);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', end);
  };
  const moveTitle = (e: PointerEvent<HTMLElement>, x: Title) => {
    pause();
    pick({ kind: 'title', id: x.id });
    drag(e, (dx, dy) => { const nx = near(clamp(x.x + dx, 0, 1), 0.5), ny = near(clamp(x.y + dy, 0, 1), 0.5); setGuide({ x: nx === 0.5, y: ny === 0.5 }); patch(x.id, { x: nx, y: ny }); });
  };
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvas.current?.getContext('2d', { alpha: false }), { x, y } = point(e), at = now();
    if (!ctx || e.button) return;
    const hit = [...film.titles].reverse().find(k => { if (at < k.start || at >= k.end) return false; const b = boxOf(ctx, size.width, size.height, k), px = x * size.width, py = y * size.height; return px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h; });
    if (hit) return moveTitle(e, hit);
    const spot = onAt(lay(film.pieces), Math.min(at, project.length - 0.01)).at(-1), p = spot?.piece, src = p && shelf[p.src], fit = p && src ? fitOf(size.width, size.height, p, src) : null;
    drag(e, (dx, dy) => {
      if (!p || !fit || (fit.spareX < 1 && fit.spareY < 1)) return;
      pause();
      const next = { x: fit.spareX < 1 ? p.x : clamp(p.x - (dx * size.width) / fit.spareX, 0, 1), y: fit.spareY < 1 ? p.y : clamp(p.y - (dy * size.height) / fit.spareY, 0, 1) };
      edit(f => ({ ...f, pieces: f.pieces.map(k => (k.id === p.id ? { ...k, ...next } : k)) }));
    }, () => { if (picked && picked.id !== p?.id && p) pick({ kind: 'piece', id: p.id }); else toggle(); });
  };
  const resize = (e: PointerEvent<HTMLElement>) => {
    if (!title) return;
    e.stopPropagation();
    pause();
    const { x, y } = point(e), k = size.width / size.height, reach = Math.hypot((x - title.x) * k, y - title.y);
    drag(e, (dx, dy) => patch(title.id, { size: clamp((title.size * Math.hypot((x + dx - title.x) * k, y + dy - title.y)) / Math.max(0.02, reach), 0.03, 0.4) }));
  };

  return (
    <div className={cx('flex aspect-(--sheet) items-center justify-center overflow-hidden rounded-ui-lg bg-black [container-type:size] lg:aspect-auto', className)} style={{ '--sheet': `${size.width}/${size.height}` } as CSSProperties}>
      <div className="relative" style={{ width: `min(100cqw, 100cqh * ${size.width / size.height})`, aspectRatio: `${size.width}/${size.height}` }}>
        <canvas ref={canvas} width={size.width} height={size.height} role="img" aria-label={label} onPointerDown={down} className="block size-full touch-none" />
        {guide?.x && <i className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-acc" />}
        {guide?.y && <i className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-acc" />}
        {title && <div ref={frame} onPointerDown={e => moveTitle(e, title)} className="absolute cursor-move touch-none rounded-sm ring-2 ring-acc" style={{ display: 'none' }}><button type="button" tabIndex={-1} aria-hidden onPointerDown={resize} className="absolute -right-2 -bottom-2 size-4 cursor-nwse-resize touch-none rounded-full border-2 border-white bg-acc" /></div>}
      </div>
    </div>
  );
}
