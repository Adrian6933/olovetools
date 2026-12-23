import React, { useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useHighlight, type CodeLang } from './Code';
import { cx } from './cx';

const LINE = 21, PAD = 16, HEAVY = 400_000;
export interface EditorHandle {
  focus(): void;
  /** Selects a stretch of the text and brings it into view. */
  go(from: number, to?: number): void;
  /** Swaps the whole text and keeps it one Ctrl+Z away. */
  replace(text: string): void;
  selection(): { start: number; end: number };
  /** Changes only the part that differs, so Ctrl+Z undoes that and nothing else, and leaves this selected. */
  put(text: string, start: number, end: number): void;
  /** How far down the text each position is, and the element that scrolls. */
  tops(at: number[]): number[]; scroller(): HTMLElement | null;
}
export interface EditorProps {
  value: string; onChange?: (v: string) => void; lang?: CodeLang; label: string; placeholder?: string;
  /** Line numbers (from 1) to mark as wrong. */
  bad?: number[]; /** Own colouring, as safe HTML, in place of a grammar. */ paint?: (text: string) => string; className?: string; wrap?: boolean; numbers?: boolean; onFile?: (f: File) => void; onSelect?: (from: number, to: number) => void; onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void; onPaste?: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void; onScroll?: () => void;
}

/** A code editor made of a real textarea over coloured text: native undo, spelling off, works with any keyboard. */
export const Editor = React.forwardRef<EditorHandle, EditorProps>(function Editor({ value, onChange, lang, label, placeholder, bad, paint, className, wrap = false, numbers = true, onFile, onSelect, onKeyDown, onPaste, onScroll }, ref) {
  const box = useRef<HTMLDivElement>(null), area = useRef<HTMLTextAreaElement>(null), heavy = value.length > HEAVY, [over, setOver] = useState(false);
  const coloured = useHighlight(heavy ? '' : value, paint ? undefined : lang), html = paint && value ? paint(value) : coloured, lines = useMemo(() => { if (heavy || wrap || !numbers) return ''; let n = 1; for (let i = value.indexOf('\n'); i >= 0; i = value.indexOf('\n', i + 1)) n++; return Array.from({ length: n }, (_, i) => i + 1).join('\n'); }, [value, heavy, wrap, numbers]);
  const tops = (at: number[]): number[] => {
    const root = box.current?.querySelector('pre:last-of-type'); if (!root) return at.map(i => (area.current!.value.slice(0, i).split('\n').length - 1) * LINE);
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), spot = document.createRange(), base = root.getBoundingClientRect().top; let n = walk.nextNode() as Text | null, seen = 0;
    return at.map(i => { while (n && seen + n.length < i) { seen += n.length; n = walk.nextNode() as Text | null; } if (!n) return root.scrollHeight; spot.setStart(n, Math.max(0, i - seen)); spot.setEnd(n, Math.min(n.length, i - seen + 1)); return (spot.getClientRects()[0]?.top ?? base) - base; });
  };
  useImperativeHandle(ref, () => ({
    focus: () => area.current?.focus(), tops, scroller: () => (heavy ? area.current : box.current), selection: () => ({ start: area.current?.selectionStart ?? 0, end: area.current?.selectionEnd ?? 0 }),
    put: (text, start, end) => {
      const a = area.current!, was = a.value; let from = 0, left = was.length, right = text.length; const top = Math.min(left, right);
      while (from < top && was[from] === text[from]) from++; while (left > from && right > from && was[left - 1] === text[right - 1]) { left--; right--; }
      a.focus({ preventScroll: true });
      if (was !== text) { a.setSelectionRange(from, left); const next = text.slice(from, right); if (next.length > 200_000 || !document.execCommand(next ? 'insertText' : 'delete', false, next)) onChange?.(text); }
      requestAnimationFrame(() => a.setSelectionRange(start, end));
    },
    go: (from, to = from) => { const a = area.current!, w = heavy ? a : box.current!, line = a.value.slice(0, from).split('\n').length - 1; a.focus({ preventScroll: true }); a.setSelectionRange(from, to); w.scrollTo({ top: (wrap && !heavy ? tops([from])[0] + PAD : line * LINE) - w.clientHeight / 3, left: 0 }); },
    replace: text => { const a = area.current!; if (a.value === text) return; a.focus({ preventScroll: true }); a.select(); if (text.length > 200_000 || a.value.length > 200_000 || !document.execCommand(text ? 'insertText' : 'delete', false, text)) onChange?.(text); a.setSelectionRange(0, 0); box.current?.scrollTo(0, 0); },
  }), [heavy, onChange, wrap]);
  const props = {
    ref: area, value, readOnly: !onChange, 'aria-label': label, placeholder, spellCheck: false, autoCapitalize: 'off', autoCorrect: 'off', autoComplete: 'off',
    onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => onChange?.(e.target.value),
    onSelect: onSelect && ((e: React.SyntheticEvent<HTMLTextAreaElement>) => onSelect(e.currentTarget.selectionStart, e.currentTarget.selectionEnd)),
    onKeyDown, onPaste, onDragOver: onFile && ((e: React.DragEvent) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }), onDragLeave: () => setOver(false),
    onDrop: onFile && ((e: React.DragEvent) => { setOver(false); const f = e.dataTransfer.files[0]; if (f) { e.preventDefault(); onFile(f); } }),
  };
  const type = cx('font-mono text-[13px] leading-[21px] py-4 pe-5 m-0 border-0', wrap ? 'whitespace-pre-wrap [overflow-wrap:anywhere]' : 'whitespace-pre', numbers && !wrap ? 'ps-3' : 'ps-5');
  if (heavy) return <textarea {...props} onScroll={onScroll} className={cx(type, 'block w-full h-full bg-transparent text-ui-text resize-none outline-none overflow-auto', className)} />;
  return (
    <div ref={box} onScroll={onScroll} dir="ltr" className={cx('h-full overflow-auto overscroll-contain text-start', over && 'shadow-[inset_0_0_0_2px_var(--ui-accent)]', className)}>
      <div className={cx('relative min-h-full', !wrap && 'grid grid-cols-[auto_minmax(max-content,1fr)] w-max min-w-full')}>
        {bad?.map(l => <span key={l} aria-hidden="true" className="absolute inset-x-0 bg-red-500/15 pointer-events-none" style={{ top: PAD + (l - 1) * LINE, height: LINE }} />)}
        {!wrap && (numbers ? <span aria-hidden="true" className="sticky start-0 z-1 bg-ui-surface select-none font-mono text-[13px] leading-[21px] py-4 ps-4 pe-2 text-end text-ui-subtle/70 whitespace-pre pointer-events-none">{lines}</span> : <span />)}
        <div className="relative min-h-full">
          {html !== null ? <pre aria-hidden="true" className={cx('ui-code', type)} dangerouslySetInnerHTML={{ __html: `${html}\n ` }} /> : <pre aria-hidden="true" className={cx(type, 'invisible')}>{`${value}\n `}</pre>}
          <textarea {...props} className={cx(type, 'absolute inset-0 w-full h-full bg-transparent resize-none outline-none overflow-hidden caret-ui-text placeholder:text-ui-subtle selection:bg-acc/30', html !== null && value ? 'text-transparent' : 'text-ui-text')} />
        </div>
      </div>
    </div>
  );
});

/** Draws only the rows on screen, so a list can have a hundred thousand of them. */
export function Rows({ count, height, children, className, label, role, minWidth, top }: { count: number; height: number; children: (i: number) => React.ReactNode; className?: string; label?: string; role?: string; minWidth?: number | string; /** Stays above the rows while they scroll. */ top?: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [view, setView] = useState({ from: 0, to: 40 });
  const read = useCallback(() => { const b = box.current; if (!b) return; const from = Math.max(0, Math.floor(b.scrollTop / height) - 8), to = Math.ceil((b.scrollTop + b.clientHeight) / height) + 8; setView(v => (v.from === from && v.to === to ? v : { from, to })); }, [height]);
  useLayoutEffect(() => { read(); const o = new ResizeObserver(read); o.observe(box.current!); return () => o.disconnect(); }, [read, count]);
  const last = Math.min(count, view.to), shown = []; for (let i = view.from; i < last; i++) shown.push(<React.Fragment key={i}>{children(i)}</React.Fragment>);
  return <div ref={box} onScroll={read} role={role} aria-label={label} tabIndex={0} className={cx('ui-focus h-full overflow-auto overscroll-contain', className)}><div style={{ minWidth }}>{top}<div style={{ height: count * height, position: 'relative' }}><div style={{ position: 'absolute', insetInline: 0, top: Math.min(view.from, count) * height }}>{shown}</div></div></div></div>;
}
const lineHtml = (s: string) => s.replace(/[&<>]/g, c => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'));
/** Read-only text with line numbers for any length; only the visible lines are coloured. */
export function Lines({ text, lang, className }: { text: string; lang: CodeLang; className?: string }) {
  const all = useMemo(() => text.split('\n'), [text]), wide = useMemo(() => Math.min(4000, all.reduce((m, l) => Math.max(m, l.length), 0)), [all]);
  return <Rows count={all.length} height={LINE} className={cx('py-4', className)} minWidth={`calc(${wide}ch * .62 + 6rem)`}>{i => <Line n={i + 1} digits={String(all.length).length} text={all[i]} lang={lang} />}</Rows>;
}
function Line({ n, digits, text, lang }: { n: number; digits: number; text: string; lang: CodeLang }) {
  const html = useHighlight(text, lang, 4000);
  return <div dir="ltr" className="flex font-mono text-[13px] leading-[21px] h-[21px] whitespace-pre text-start"><span aria-hidden="true" className="select-none text-end text-ui-subtle/70 ps-4 pe-3 shrink-0" style={{ width: `calc(${digits}ch + 1.9rem)` }}>{n}</span><code className="ui-code text-ui-text" dangerouslySetInnerHTML={{ __html: html ?? lineHtml(text.slice(0, 4000)) }} /></div>;
}
