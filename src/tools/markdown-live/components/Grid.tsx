import React, { useRef } from 'react';
import { AlignCenter, AlignLeft, AlignRight, GripVertical, MoreHorizontal, Plus } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Menu, MenuItem, cx } from '../../../components/ui';
import { readTable, type Side, type Table } from '../lib/table';

export const blank = (cols = 3, rows = 3): Table => ({ rows: Array.from({ length: rows }, () => Array<string>(cols).fill('')), align: Array<Side>(cols).fill('left') });
const without = <T,>(a: T[], i: number) => a.filter((_, j) => j !== i), into = <T,>(a: T[], i: number, x: T) => [...a.slice(0, i), x, ...a.slice(i)];
/** A small spreadsheet: type in the cells, paste from Excel, move with the arrows. */
export function Grid({ value, onChange, t }: { value: Table; onChange: (v: Table) => void; t: ToolProps['t'] }) {
  const { rows, align } = value, box = useRef<HTMLDivElement>(null), wide = align.length;
  const focus = (r: number, c: number) => requestAnimationFrame(() => { const el = box.current?.querySelector<HTMLInputElement>(`[data-at="${r}-${c}"]`); el?.focus(); el?.select(); });
  const cell = (r: number, c: number, s: string) => onChange({ ...value, rows: rows.map((row, i) => (i === r ? row.map((x, j) => (j === c ? s : x)) : row)) });
  const addRow = (at: number) => onChange({ ...value, rows: into(rows, at, Array<string>(wide).fill('')) }), addCol = (at: number) => onChange({ rows: rows.map(r => into(r, at, '')), align: into(align, at, 'left') });
  const sort = (c: number, dir: 1 | -1) => { const num = (s: string) => { const n = Number(s.replace(/[^\d.,-]/g, '').replace(/,(?=\d{3}\b)/g, '').replace(',', '.')); return s.trim() && Number.isFinite(n) && /\d/.test(s) ? n : null; }; onChange({ ...value, rows: [rows[0], ...rows.slice(1).sort((a, b) => { const x = num(a[c]), y = num(b[c]); return !a[c] ? 1 : !b[c] ? -1 : dir * (x !== null && y !== null ? x - y : a[c].localeCompare(b[c], undefined, { numeric: true })); })] }); };
  const paste = (e: React.ClipboardEvent, r: number, c: number) => {
    const text = e.clipboardData.getData('text/plain'); if (!/[\t\n]/.test(text.trim())) return; const x = readTable(text); if (!x) return; e.preventDefault();
    const h = Math.max(rows.length, r + x.rows.length), w = Math.max(wide, c + x.align.length), whole = r === 0 && c === 0;
    onChange({ align: Array.from({ length: w }, (_, j) => (whole ? x.align[j] : undefined) ?? align[j] ?? 'left'), rows: Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => x.rows[i - r]?.[j - c] ?? rows[i]?.[j] ?? '')) });
  };
  const key = (e: React.KeyboardEvent<HTMLInputElement>, r: number, c: number) => {
    const el = e.currentTarget, edge = (at: number) => el.selectionStart === at && el.selectionEnd === at, go = (a: number, b: number) => { e.preventDefault(); focus(a, b); };
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) { if (r === rows.length - 1) addRow(rows.length); go(r + 1, c); } else if (e.key === 'ArrowDown' && r < rows.length - 1) go(r + 1, c); else if (e.key === 'ArrowUp' && r > 0) go(r - 1, c);
    else if (e.key === 'ArrowRight' && edge(el.value.length) && c < wide - 1) go(r, c + 1); else if (e.key === 'ArrowLeft' && edge(0) && c > 0) go(r, c - 1); else if (e.key === 'Tab' && !e.shiftKey && r === rows.length - 1 && c === wide - 1) { addRow(rows.length); go(rows.length, 0); }
  };
  const Icon = { left: AlignLeft, center: AlignCenter, right: AlignRight };
  return (
    <div ref={box} className="overflow-x-auto pb-1">
      <table className="border-separate border-spacing-0 w-full">
        <thead><tr><td className="w-8" />{align.map((a, c) => { const I = Icon[a]; return (
          <td key={c} className="pb-1.5 px-0.5"><div className="flex justify-between items-center">
            <Button size="icon" variant="ghost" className="scale-90 -m-1" icon={<I />} aria-label={`${t.align}: ${t[`align_${a}`]}`} title={`${t.align}: ${t[`align_${a}`]}`} onClick={() => onChange({ ...value, align: align.map((x, j) => (j === c ? ({ left: 'center', center: 'right', right: 'left' } as const)[x] : x)) })} />
            <Menu align={c > 1 && c === wide - 1 ? 'end' : 'start'} trigger={p => <Button {...p} size="icon" variant="ghost" className="scale-90 -m-1" icon={<MoreHorizontal />} aria-label={`${t.column} ${c + 1}`} />}><MenuItem onClick={() => sort(c, 1)}>{t.sortUp}</MenuItem><MenuItem onClick={() => sort(c, -1)}>{t.sortDown}</MenuItem><MenuItem onClick={() => addCol(c)}>{t.colBefore}</MenuItem><MenuItem onClick={() => addCol(c + 1)}>{t.colAfter}</MenuItem>{wide > 1 && <MenuItem onClick={() => onChange({ rows: rows.map(r => without(r, c)), align: without(align, c) })}>{t.colDelete}</MenuItem>}</Menu>
          </div></td>); })}<td className="w-10" /></tr></thead>
        <tbody>{rows.map((row, r) => <tr key={r}>
          <td className="pe-1"><Menu align="start" trigger={p => <button type="button" {...p} aria-label={`${t.row} ${r + 1}`} className="ui-focus w-7 h-10 grid place-items-center rounded-ui-sm text-ui-subtle hover:text-ui-text hover:bg-ui-fill cursor-pointer"><GripVertical className="w-4 h-4" /></button>}><MenuItem onClick={() => addRow(r)}>{t.rowAbove}</MenuItem><MenuItem onClick={() => addRow(r + 1)}>{t.rowBelow}</MenuItem>{r > 0 && <MenuItem onClick={() => onChange({ ...value, rows: into(without(rows, r), r - 1, row) })}>{t.moveUp}</MenuItem>}{r < rows.length - 1 && <MenuItem onClick={() => onChange({ ...value, rows: into(without(rows, r), r + 1, row) })}>{t.moveDown}</MenuItem>}{rows.length > 1 && <MenuItem onClick={() => onChange({ ...value, rows: without(rows, r) })}>{t.rowDelete}</MenuItem>}</Menu></td>
          {row.map((s, c) => <td key={c} className={cx('p-0 border-b border-e border-ui-border min-w-36', c === 0 && 'border-s', r === 0 && 'border-t bg-ui-fill', r === 0 && c === 0 && 'rounded-ss-ui-sm', r === 0 && c === wide - 1 && 'rounded-se-ui-sm', r === rows.length - 1 && c === 0 && 'rounded-es-ui-sm', r === rows.length - 1 && c === wide - 1 && 'rounded-ee-ui-sm')}><input data-at={`${r}-${c}`} value={s} dir="auto" onChange={e => cell(r, c, e.target.value)} onKeyDown={e => key(e, r, c)} onPaste={e => paste(e, r, c)} aria-label={`${t.row} ${r + 1}, ${t.column} ${c + 1}`} placeholder={r === 0 ? `${t.column} ${c + 1}` : ''} style={{ textAlign: align[c] === 'left' ? 'start' : align[c] === 'right' ? 'end' : 'center' }} className={cx('w-full h-11 px-3 bg-transparent text-[16px] sm:text-[15px] text-ui-text outline-none placeholder:text-ui-subtle focus:shadow-[inset_0_0_0_2px_var(--ui-accent)] rounded-[inherit]', r === 0 && 'font-semibold')} /></td>)}
          {r === 0 && <td rowSpan={rows.length} className="ps-1.5 h-px"><button type="button" onClick={() => { addCol(wide); focus(0, wide); }} aria-label={t.addColumn} title={t.addColumn} className="ui-focus w-8 h-full min-h-11 grid place-items-center rounded-ui-sm bg-ui-fill/60 text-ui-muted hover:text-ui-text hover:bg-ui-fill cursor-pointer"><Plus className="w-4 h-4" /></button></td>}
        </tr>)}
        <tr><td /><td colSpan={wide} className="pt-1.5"><button type="button" onClick={() => { addRow(rows.length); focus(rows.length, 0); }} className="ui-focus w-full h-9 flex items-center justify-center gap-1.5 rounded-ui-sm bg-ui-fill/60 text-sm text-ui-muted hover:text-ui-text hover:bg-ui-fill cursor-pointer"><Plus className="w-4 h-4" />{t.addRow}</button></td></tr></tbody>
      </table>
    </div>
  );
}
