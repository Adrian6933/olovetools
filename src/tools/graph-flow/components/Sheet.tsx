import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, ChartSpline, Eye, EyeOff, Rows3, Trash2 } from 'lucide-react';
import { Button, ColorInput, cx } from '../../../components/ui';
import { MAX_COLS, MAX_ROWS, decimalMark, parseNumber, square } from '../lib/data';
import { parseTable } from '../../../lib/table';
import type { ToolProps } from '../../../sites/props';
import type { Grid, Look } from '../types';

const TALL = 38, SHOWN = 13;
interface Props { t: ToolProps['t']; grid: Grid; look: Look; colors: Map<number, string>; onGrid: (g: Grid) => void; onLook: (l: Partial<Look>) => void; /** Moves or removes a column everywhere it is mentioned. */ onColumn: (c: number, to: number | null) => void; tools: ReactNode }

/** The table behind the chart. There is always one empty row and one empty column more, to keep writing. */
export default function Sheet({ t, grid, look, colors, onGrid, onLook, onColumn, tools }: Props) {
  const box = useRef<HTMLDivElement>(null), [top, setTop] = useState(0), [at, setAt] = useState<{ r: number; c: number } | null>(null), rows = grid.length, cols = grid[0]?.length ?? 1, high = Math.min(rows + 1, MAX_ROWS + 1), wide = Math.min(cols + 1, MAX_COLS + 1);
  const mark = useMemo(() => decimalMark(grid.slice(1, 200).flatMap(r => r.slice(1))), [grid]), numeric = useMemo(() => new Set(grid[0]?.map((_, c) => c).filter(c => c && grid.slice(1).some(r => parseNumber(r[c] ?? '', mark) !== null))), [grid, mark]), bad = useMemo(() => grid.slice(1).reduce((n, r) => n + r.filter((v, c) => v && numeric.has(c) && parseNumber(v, mark) === null).length, 0), [grid, numeric, mark]);
  const first = Math.max(1, Math.floor(top / TALL) - 3), last = Math.min(high, first + SHOWN + 8);

  const fill = (r: number, c: number, block: string[][]) => { const g = grid.map(x => [...x]); block.forEach((line, i) => { if (r + i > MAX_ROWS) return; const row = (g[r + i] ??= []); line.forEach((v, j) => { if (c + j <= MAX_COLS) { while (row.length < c + j) row.push(''); row[c + j] = v; } }); }); for (let i = 0; i < g.length; i++) g[i] ??= []; onGrid(square(g)); };
  const go = (r: number, c: number) => { r = Math.max(0, Math.min(high - 1, r)); c = Math.max(0, Math.min(wide - 1, c)); const el = box.current!, y = (r - 1) * TALL; if (r && (y < el.scrollTop || y > el.scrollTop + el.clientHeight - TALL * 2.5)) el.scrollTop = Math.max(0, y - el.clientHeight / 2); requestAnimationFrame(() => requestAnimationFrame(() => { const i = el.querySelector<HTMLInputElement>(`[data-cell="${r},${c}"]`); i?.focus(); i?.select(); })); };
  const keys = (r: number, c: number) => (e: KeyboardEvent<HTMLInputElement>) => {
    const i = e.currentTarget, start = i.selectionStart === 0 && (i.selectionEnd === 0 || i.selectionEnd === i.value.length), end = i.selectionEnd === i.value.length && (i.selectionStart === i.value.length || i.selectionStart === 0);
    const to = e.key === 'Enter' ? [r + (e.shiftKey ? -1 : 1), c] : e.key === 'ArrowDown' ? [r + 1, c] : e.key === 'ArrowUp' ? [r - 1, c] : e.key === 'ArrowLeft' && start ? [r, c - 1] : e.key === 'ArrowRight' && end ? [r, c + 1] : null; if (to) { e.preventDefault(); go(to[0], to[1]); }
  };
  const paste = (r: number, c: number) => (e: ClipboardEvent) => { const text = e.clipboardData.getData('text/plain'); if (!/[\t\n]/.test(text.trim())) return; e.preventDefault(); e.stopPropagation(); fill(r, c, parseTable(text, text.includes('\t') ? '\t' : undefined)); };
  const cell = (r: number, c: number) => {
    const v = grid[r]?.[c] ?? '', ghost = r >= rows || c >= cols, wrong = r > 0 && v !== '' && numeric.has(c) && parseNumber(v, mark) === null, off = look.hide.includes(c);
    return <input key={c} data-cell={`${r},${c}`} value={v} aria-label={`${grid[0]?.[c] || (c ? c : '')} ${grid[r]?.[0] || r || ''}`.trim()} aria-invalid={wrong || undefined} autoComplete="off" spellCheck={false} placeholder={ghost && (r === rows && c === 0 || c === cols && r === 0) ? '+' : undefined} onFocus={() => setAt({ r, c })} onChange={e => fill(r, c, [[e.target.value]])} onKeyDown={keys(r, c)} onPaste={paste(r, c)}
      className={cx('h-full min-w-0 bg-transparent px-2.5 text-[15px] text-ui-text outline-none placeholder:text-ui-subtle focus:relative focus:z-20 focus:ring-2 focus:ring-inset focus:ring-(--ui-accent)', c ? 'w-24 text-end tabular-nums' : 'w-32 truncate sticky start-0 z-10 bg-ui-surface', r === 0 && 'font-medium', wrong && 'text-ui-danger', off && 'opacity-35')} />;
  };
  useEffect(() => { if (at && (at.r > rows || at.c > cols)) setAt(null); }, [rows, cols, at]);
  const col = at && at.c > 0 && at.c < cols ? at.c : null, row = at && at.r > 0 && at.r < rows ? at.r : null, icon = (label: string, i: ReactNode, onClick: () => void, off = false) => <Button size="icon" variant="ghost" icon={i} title={label} aria-label={label} disabled={off} onClick={onClick} />;
  return (
    <section aria-label={t.tableName} className="rounded-ui-lg bg-ui-surface shadow-ui-card min-w-0 flex flex-col">
      <div className="flex items-center gap-2 p-2.5">{tools}</div>
      <div ref={box} onScroll={e => setTop(e.currentTarget.scrollTop)} className="overflow-auto overscroll-contain border-y border-ui-border" style={{ maxHeight: TALL * SHOWN }}>
        <div className="w-max min-w-full">
          <div className="sticky top-0 z-30 flex bg-ui-surface border-b border-ui-border-strong" style={{ height: TALL }}>
            {Array.from({ length: wide }, (_, c) => <span key={c} className={cx('relative flex h-full border-e border-ui-border', c === 0 && 'sticky start-0 z-10 bg-ui-surface')}>{cell(0, c)}{colors.has(c) && <i aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: colors.get(c) }} />}</span>)}
          </div>
          <div style={{ height: (first - 1) * TALL }} />
          {Array.from({ length: Math.max(0, last - first) }, (_, i) => first + i).map(r => <div key={r} className="flex border-b border-ui-border last:border-0" style={{ height: TALL }}>{Array.from({ length: wide }, (_, c) => <span key={c} className={cx('flex h-full border-e border-ui-border', c === 0 && 'sticky start-0 z-10 bg-ui-surface')}>{cell(r, c)}</span>)}</div>)}
          <div style={{ height: Math.max(0, high - last) * TALL }} />
        </div>
      </div>
      <div className="flex items-center gap-1 px-2.5 min-h-14 text-[13px] text-ui-muted">
        {col ? <>
          <ColorOf value={look.ink[`c${col}`] ?? colors.get(col) ?? '#888888'} label={t.ui.color} onChange={v => onLook({ ink: { ...look.ink, [`c${col}`]: v } })} /><b className="font-medium text-ui-text truncate me-auto px-1">{grid[0][col] || col}</b>
          {look.kind === 'combo' && icon(t.drawLines, <ChartSpline className={look.lines?.includes(col) ? 'text-acc-text' : ''} />, () => { const l = look.lines ?? []; onLook({ lines: l.includes(col) ? l.filter(x => x !== col) : [...l, col] }); })}
          {icon(t.moveBack, <ArrowLeft />, () => { onColumn(col, col - 1); go(at!.r, col - 1); }, col < 2)}{icon(t.moveOn, <ArrowRight />, () => { onColumn(col, col + 1); go(at!.r, col + 1); }, col > cols - 2)}
          {icon(look.hide.includes(col) ? t.showIt : t.hideIt, look.hide.includes(col) ? <EyeOff /> : <Eye />, () => onLook({ hide: look.hide.includes(col) ? look.hide.filter(x => x !== col) : [...look.hide, col] }))}
          {icon(t.dropColumn, <Trash2 />, () => onColumn(col, null), cols < 3)}{row && icon(t.dropRow, <Rows3 />, () => onGrid(grid.filter((_, i) => i !== row)), rows < 3)}
        </> : row ? <><b className="font-medium text-ui-text truncate me-auto px-1">{grid[row][0] || row}</b>{icon(t.dropRow, <Trash2 />, () => onGrid(grid.filter((_, i) => i !== row)), rows < 3)}</> : <p className="px-1">{t.pasteHint}</p>}
      </div>
      {bad > 0 && <p className="px-3.5 pb-3 text-[13px] text-ui-danger">{t.badCells.replace('{n}', String(bad))}</p>}
    </section>
  );
}
const ColorOf = ({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) => <span className="shrink-0 [&_input[type=text]]:hidden"><ColorInput value={value} label={label} onChange={onChange} /></span>;
