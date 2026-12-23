import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ToolProps } from '../../../sites/props';
import { cx } from '../../../components/ui';
import type { Block, Doc, MarkKind, Scene, Step } from '../types';
import { key, linesIn, rewrite, tidy } from '../lib/edit';
import { CELL, lineOf } from '../lib/layout';
import { family, paint, scaleFor, toSvg } from '../lib/paint';
import { themeOf } from '../lib/themes';

const NEXT: Record<string, MarkKind | null> = { none: 'focus', focus: 'add', add: 'del', del: null };

/** The card itself: a drawing, with the real text box lying on top of the code. */
export default function Stage({ t, doc, step, block, scene, photo, ready, still, fresh, onStep, onName, onPaste, onSelect, onMark, onVeil }: {
  t: ToolProps['t']; doc: Doc; step: Step; block: Block; scene: Scene; photo: ImageBitmap | null; ready: boolean; /** Something is playing: nothing can be written. */ still: boolean; /** The sample is still there: the first click takes all of it. */ fresh: boolean;
  onStep: (s: Step) => void; onName: (s: string) => void; onPaste: (s: string) => void; onSelect: (a: number, b: number) => void; onMark: (lines: [number, number], k: MarkKind) => void; onVeil: (a: number, b: number) => void;
}) {
  const wrap = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLTextAreaElement>(null), [k, setK] = useState(1), [sel, setSel] = useState<[number, number] | null>(null), after = useRef<[number, number] | null>(null), s = doc.style, th = themeOf(s.theme), lh = lineOf(s);
  useLayoutEffect(() => { const el = wrap.current!, see = () => setK(el.clientWidth / scene.w); see(); const o = new ResizeObserver(see); o.observe(el); return () => o.disconnect(); }, [scene.w]);
  useLayoutEffect(() => { const c = canvas.current; if (!c || !ready) return; const q = scaleFor(scene, Math.max(0.5, k * Math.min(3, devicePixelRatio || 1))), w = Math.round(scene.w * q), h = Math.round(scene.h * q); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } paint(c.getContext('2d')!, scene, q, photo); }, [scene, photo, k, ready]);
  useLayoutEffect(() => { const el = box.current; if (!el) return; if (after.current) { el.setSelectionRange(...after.current); after.current = null; } el.scrollLeft = 0; el.scrollTop = 0; });
  useEffect(() => { const see = () => { const el = box.current; if (!el || document.activeElement !== el) { setSel(null); return; } onSelect(el.selectionStart, el.selectionEnd); setSel(el.selectionStart < el.selectionEnd ? [el.selectionStart, el.selectionEnd] : null); }; document.addEventListener('selectionchange', see); return () => document.removeEventListener('selectionchange', see); }, [onSelect]);
  const put = (code: string, a?: number, b?: number) => { if (a !== undefined) after.current = [a, b ?? a]; onStep(rewrite(step, code)); };
  const keys = (e: React.KeyboardEvent<HTMLTextAreaElement>) => { const el = e.currentTarget, what = e.key === 'Tab' ? (e.shiftKey ? 'untab' : 'tab') : e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.nativeEvent.isComposing ? 'enter' : null; if (e.key === 'Escape') { el.blur(); return; } if (!what) return; e.preventDefault(); const r = key(step.code, el.selectionStart, el.selectionEnd, what); put(r.code, r.a, r.b); };
  const paste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => { const s2 = e.clipboardData.getData('text/plain'); if (!s2) return; e.preventDefault(); const el = e.currentTarget, a = el.selectionStart, b = el.selectionEnd; if (!step.code.trim() || (a === 0 && b === step.code.length)) { onPaste(s2); return; } const text = s2.includes('\n') ? tidy(s2) : s2.replace(/\t/g, '  '); put(step.code.slice(0, a) + text + step.code.slice(b), a + text.length); };
  const last = sel && block.nums[linesIn(step.code, sel[0], sel[1])[1]], bar = 'ui-focus h-9 px-3 rounded-full text-[13px] font-medium whitespace-nowrap cursor-pointer hover:bg-ui-fill', width = block.w + (doc.wrap ? 0.5 : CELL * s.size * 3);
  return (
    <div ref={wrap} className={cx('relative mx-auto w-full select-none', scene.paper.kind === 'none' && 'rounded-ui-lg')} style={{ maxWidth: scene.w, aspectRatio: `${scene.w} / ${scene.h}` }}>
      {scene.paper.kind === 'none' && <div aria-hidden="true" className="absolute inset-0 rounded-ui-lg ring-1 ring-ui-border [background:repeating-conic-gradient(var(--color-ui-fill)_0_25%,transparent_0_50%)_0_0/20px_20px]" />}
      {ready ? <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 w-full h-full rounded-ui-lg" /> : <div aria-hidden="true" className="absolute inset-0 rounded-ui-lg overflow-hidden [&_svg]:w-full [&_svg]:h-full" dangerouslySetInnerHTML={{ __html: toSvg(scene) }} />}
      {ready && !still && <div className="absolute top-0 left-0 origin-top-left" style={{ width: scene.w, height: scene.h, transform: `scale(${k})` }}>
        {scene.bar && <input value={doc.name} onChange={e => onName(e.target.value.slice(0, 80))} aria-label={t.fileName} placeholder={t.fileName} spellCheck={false} autoComplete="off" className="absolute bg-transparent outline-none rounded-md text-transparent focus:bg-white/5 placeholder:opacity-60 placeholder:text-[color:var(--dim)]" style={{ left: scene.bar.x, top: scene.bar.y, width: scene.bar.w, height: scene.bar.h, textAlign: s.window === 'mac' || s.window === 'rings' ? 'center' : 'left', fontFamily: family(s.font), fontSize: s.size * 0.84, caretColor: th.accent, '--dim': th.num } as React.CSSProperties} />}
        {block.nums.length <= 400 && block.nums.map(n => { const m = step.marks[n.line]; return <button key={n.line} type="button" tabIndex={-1} aria-label={t.markLine.replace('{n}', String(n.n))} title={t.markLine.replace('{n}', String(n.n))} onClick={() => { const to = NEXT[m ?? 'none']; onMark([n.line, n.line], to ?? m); }} className="group absolute cursor-pointer" style={{ left: scene.card.x, width: scene.code.x - scene.card.x, top: scene.code.y + n.y - (block.nums[0]?.y ?? 0), height: n.h }}><span aria-hidden="true" className="absolute left-1 top-0 rounded-full opacity-0 group-hover:opacity-80 transition-opacity" style={{ width: s.size * 0.4, height: s.size * 0.4, marginTop: (lh - s.size * 0.4) / 2, background: th.accent }} /></button>; })}
        <textarea ref={box} value={step.code} onChange={e => put(e.target.value)} onKeyDown={keys} onPaste={paste} onFocus={e => { if (fresh) e.currentTarget.select(); }} aria-label={t.code} spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off" wrap={doc.wrap ? 'soft' : 'off'} className="codecard-box absolute block m-0 p-0 border-0 bg-transparent outline-none resize-none overflow-hidden select-text" style={{ left: scene.code.x, top: scene.code.y, width, height: block.h + 2, fontFamily: family(s.font), fontSize: s.size, lineHeight: `${lh}px`, caretColor: th.accent, whiteSpace: doc.wrap ? 'break-spaces' : 'pre', lineBreak: 'anywhere', wordBreak: doc.wrap ? 'break-all' : 'normal', fontVariantLigatures: s.ligatures ? 'normal' : 'none', '--pick': `${th.accent}55` } as React.CSSProperties} />
      </div>}
      {ready && !still && sel && last && <div role="toolbar" aria-label={t.marks} onPointerDown={e => e.preventDefault()} className="absolute z-20 flex p-1 rounded-full bg-ui-raised text-ui-text shadow-ui-pop max-sm:!left-1/2 max-sm:-translate-x-1/2" style={{ left: Math.max(0, Math.min(scene.code.x * k, wrap.current!.clientWidth - 330)), top: (scene.code.y + last.y - block.nums[0].y + last.h) * k + 8 }}>
        {(['focus', 'add', 'del'] as const).map(m => <button key={m} type="button" className={bar} onClick={() => onMark(linesIn(step.code, sel[0], sel[1]), m)}>{t[`mark_${m}`]}</button>)}<button type="button" className={bar} onClick={() => onVeil(sel[0], sel[1])}>{t.mark_veil}</button>
      </div>}
    </div>
  );
}
