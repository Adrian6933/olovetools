import React, { useImperativeHandle, useMemo, useRef } from 'react';
import type { Range } from '../lib/transforms';

export interface Mark extends Range { color: string; strong?: boolean }
export interface SheetHandle { focus(): void; select(r: Range): void; selection(): Range }
/** The page itself. It grows with the text: a copy behind it sets the height and carries the marks. */
export const Sheet = React.forwardRef<SheetHandle, { value: string; onChange: (v: string) => void; onFile: (f: File) => void; marks: Mark[]; label: string; placeholder: string }>(function Sheet({ value, onChange, onFile, marks, label, placeholder }, ref) {
  const area = useRef<HTMLTextAreaElement>(null), copy = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => ({ focus: () => area.current?.focus(), selection: () => ({ start: area.current?.selectionStart ?? 0, end: area.current?.selectionEnd ?? 0 }), select: r => {
    const a = area.current; if (!a) return; a.focus({ preventScroll: true }); a.setSelectionRange(r.start, r.end); let left = r.start; const walk = document.createTreeWalker(copy.current!, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) { if (left <= n.length) { const at = document.createRange(); at.setStart(n, left); at.collapse(true); const y = at.getBoundingClientRect().top; if (y < 160 || y > innerHeight - 120) window.scrollBy({ top: y - innerHeight * 0.4, behavior: 'smooth' }); return; } left -= n.length; }
  } }), []);
  const painted = useMemo(() => { const list = [...marks].sort((a, b) => a.start - b.start || b.end - a.end), edges = [...new Set(list.flatMap(m => [m.start, m.end]))].sort((a, b) => a - b), out: React.ReactNode[] = []; let at = 0, i = 0, open: Mark[] = []; for (const e of [...edges, value.length]) { if (e > at) { open = open.filter(m => m.end > at); while (i < list.length && list[i].start <= at) { if (list[i].end > at) open.push(list[i]); i++; } const top = open[open.length - 1], s = value.slice(at, e); out.push(top ? <mark key={at} className="text-transparent rounded-[3px]" style={{ background: `color-mix(in srgb, ${top.color} ${top.strong ? 55 : 24}%, transparent)`, boxShadow: `inset 0 -2px 0 ${top.color}` }}>{s}</mark> : s); at = e; } } return out; }, [value, marks]);
  const type = '[grid-area:1/1] w-full px-6 sm:px-12 py-8 sm:py-12 font-display whitespace-pre-wrap [overflow-wrap:anywhere] text-[19px] sm:text-[21px] leading-[1.65] min-h-[52vh] sm:min-h-[64vh]';
  return (
    <div className="grid rounded-ui-xl bg-ui-surface shadow-ui-card" onDragOver={e => e.preventDefault()} onDrop={e => { if (e.dataTransfer.files.length) { e.preventDefault(); onFile(e.dataTransfer.files[0]); } }}>
      <div ref={copy} aria-hidden="true" className={`${type} text-transparent pointer-events-none select-none`}>{painted}{'\n'}</div>
      <textarea ref={area} value={value} onChange={e => onChange(e.target.value)} aria-label={label} placeholder={placeholder} className={`${type} resize-none overflow-hidden bg-transparent outline-none placeholder:text-ui-muted`} />
    </div>
  );
});
