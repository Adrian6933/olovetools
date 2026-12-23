import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Rows, TextInput, cx } from '../../../components/ui';
import type { TableModel } from '../types';

const text = (v: unknown) => (v === undefined || v === null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v));
/** A list of records as a spreadsheet: click a heading to sort, type to filter. */
export function Grid({ table, lang, t }: { table: TableModel; lang: string; t: any }) {
  const [by, setBy] = useState<{ col: string; up: boolean } | null>(null), [q, setQ] = useState('');
  const widths = useMemo(() => table.columns.map(c => Math.min(320, Math.max(84, 34 + 8 * Math.max(c.length, ...table.rows.slice(0, 60).map(r => text(r[c]).length))))), [table]);
  const rows = useMemo(() => { const n = q.trim().toLowerCase(), list = n ? table.rows.filter(r => table.columns.some(c => text(r[c]).toLowerCase().includes(n))) : [...table.rows]; if (by) { const o = new Intl.Collator(lang, { numeric: true }); list.sort((a, b) => { const x = a[by.col], y = b[by.col], d = typeof x === 'number' && typeof y === 'number' ? x - y : o.compare(text(x), text(y)); return by.up ? d : -d; }); } return list; }, [table, by, q, lang]);
  const cols = { gridTemplateColumns: `3.5rem ${widths.map(w => `${w}px`).join(' ')}` };
  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-3 p-2.5 border-b border-ui-border"><TextInput type="search" aria-label={t.filter} placeholder={t.filter} value={q} onChange={e => setQ(e.target.value)} className="flex-1" /><span className="text-[13px] text-ui-muted tabular-nums pe-2">{t.rowsCols.replace('{r}', rows.length.toLocaleString(lang)).replace('{c}', String(table.columns.length))}</span></div>
      <Rows count={rows.length} height={34} className="flex-1 min-h-0 h-auto!" minWidth={56 + widths.reduce((a, b) => a + b, 0)} label={t.table}
        top={<div className="grid sticky top-0 z-1 bg-ui-surface border-b border-ui-line" style={cols}><span />{table.columns.map(c => <button key={c} type="button" onClick={() => setBy(b => (b?.col === c ? (b.up ? { col: c, up: false } : null) : { col: c, up: true }))} className="ui-focus flex items-center gap-1 h-9 px-3 text-[13px] font-medium text-start min-w-0"><span className="truncate">{c}</span>{by?.col === c && (by.up ? <ArrowUp className="w-3 h-3 shrink-0" /> : <ArrowDown className="w-3 h-3 shrink-0" />)}</button>)}</div>}>
        {i => <div className="grid h-[34px] items-center text-[13px] hover:bg-ui-fill" style={cols}><span className="text-end pe-3 text-ui-subtle tabular-nums text-xs">{i + 1}</span>{table.columns.map(c => <span key={c} title={text(rows[i][c]).slice(0, 500)} className={cx('px-3 truncate', typeof rows[i][c] === 'number' && 'tabular-nums')}>{text(rows[i][c]).slice(0, 200)}</span>)}</div>}
      </Rows>
    </div>
  );
}
