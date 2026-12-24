import { useEffect, useLayoutEffect, useRef } from 'react';
import type { ToolProps } from '../../../sites/props';
import type { Desk } from '../lib/desk';
import { route } from '../lib/geo';
import { picture } from '../lib/files';
import { listen } from '../lib/hand';
import { DAY, LEAD, NIGHT, inner, lettersOf, textInk } from '../lib/look';
import { fontOf, remeasure } from '../lib/paint';
import { drawScreen, newCache } from '../lib/screen';
import { loadFont } from '../../../lib/studioFonts';
import type { Item, Rect } from '../lib/types';

/** The board itself: one canvas, and a text box on top while something is written. */
export function Stage({ t, desk, night, slide }: { t: ToolProps['t']; desk: Desk; night: boolean; slide: Rect | null }) {
  const canvas = useRef<HTMLCanvasElement>(null), hand = desk.doc.hand;
  useEffect(() => {
    const el = canvas.current!, g = el.getContext('2d', { alpha: false })!, cache = newCache(), accent = getComputedStyle(el).getPropertyValue('--ui-accent-text').trim() || '#2f7cf6';
    let id = 0, first = true;
    const paint = () => { id = 0; if (drawScreen(g, desk, night, accent, f => picture(f, ask), cache, slide)) ask(); }, ask = () => { id ||= requestAnimationFrame(paint); };
    const size = new ResizeObserver(() => {
      const w = el.clientWidth, h = el.clientHeight, dpr = Math.min(3, devicePixelRatio || 1);
      if (!w || !h) return;
      if (!first) { desk.view = { ...desk.view, x: desk.view.x + (w - desk.size.w) / 2, y: desk.view.y + (h - desk.size.h) / 2 }; }
      first = false;
      desk.size = { w, h };
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
      paint();
    });
    size.observe(el);
    void Promise.all([500, 600].map(w => loadFont(hand ? 'Caveat' : 'Inter', w))).then(() => { remeasure(); ask(); });
    const off = desk.look(ask);
    return () => { off(); size.disconnect(); cancelAnimationFrame(id); };
  }, [desk, night, slide, hand]);
  useEffect(() => listen(canvas.current!, desk), [desk]);
  const item = desk.editing ? desk.find(desk.editing) : undefined;
  return (
    <>
      <canvas ref={canvas} tabIndex={0} aria-label={t.board} className="absolute inset-0 size-full touch-none outline-none select-none" />
      {item && <Letters key={item.id} t={t} desk={desk} item={item} night={night} />}
    </>
  );
}

function place(item: Item, desk: Desk, tones: typeof DAY): React.CSSProperties {
  const color = textInk(item, tones), one = { color, textAlign: 'center' as const };
  if (item.kind === 'arrow') { const { mid } = route(item, desk.find); return { ...one, left: mid.x - 90, top: mid.y - 14, width: 180, height: 28, fontSize: 16, background: 'var(--color-ui-fill)', borderRadius: 8 }; }
  if (item.kind === 'frame') return { color: tones.ink.line, left: item.x + 4, top: item.y - 30, width: Math.max(120, item.w), height: 26, fontSize: 17, fontWeight: 600 };
  if (item.kind === 'text') return { color, left: item.x, top: item.y, width: item.wide ? item.w + 2 : item.w + (item.px ?? 22) * 2, height: item.h + 4, fontSize: item.px, whiteSpace: item.wide ? 'pre-wrap' : 'pre' };
  const r = inner(item), f = lettersOf(item, desk.ruler), h = Math.max(1, f.lines.length) * f.lead;
  return { ...one, left: r.x - 4, top: r.y + (r.h - h) / 2, width: r.w + 8, height: h + 4, fontSize: f.px };
}

function Letters({ t, desk, item, night }: { t: ToolProps['t']; desk: Desk; item: Item; night: boolean }) {
  const box = useRef<HTMLTextAreaElement>(null), shell = useRef<HTMLDivElement>(null);
  // The board can be moved with the wheel while writing, without React knowing.
  useLayoutEffect(() => { const put = () => { if (shell.current) shell.current.style.transform = `translate(${desk.view.x}px, ${desk.view.y}px) scale(${desk.view.k})`; }; put(); return desk.look(put); }, [desk]);
  useLayoutEffect(() => { const el = box.current; el?.focus({ preventScroll: true }); el?.select(); }, []);
  return (
    <div ref={shell} className="pointer-events-none absolute inset-0 origin-top-left">
      <textarea ref={box} aria-label={t.write} value={item.text} spellCheck={false} onChange={e => desk.type(e.target.value)} onBlur={() => { if (desk.editing === item.id) desk.write(null); }}
        onKeyDown={e => {
          if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey || item.kind === 'frame' || item.kind === 'arrow'))) { e.preventDefault(); desk.write(null); }
          if (e.key === 'Tab' && !['frame', 'arrow', 'pen'].includes(item.kind)) { e.preventDefault(); const now = desk.find(item.id); if (now?.text.trim()) desk.branch(now, e.shiftKey ? 'bottom' : 'right'); }
        }}
        className="pointer-events-auto absolute resize-none overflow-hidden border-0 bg-transparent p-0 outline-none" style={{ fontFamily: fontOf(desk.doc.hand), fontWeight: 500, lineHeight: LEAD, paddingInline: item.kind === 'text' || item.kind === 'frame' ? 0 : 4, caretColor: 'currentColor', ...place(item, desk, night ? NIGHT : DAY) }} />
    </div>
  );
}
