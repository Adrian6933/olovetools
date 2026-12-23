import React, { useState } from 'react';
import { ArrowRightLeft, ClipboardPaste, FolderOpen, PenLine, Trash2 } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Card, Code, CopyButton, Segmented, Switch, downloadBlob, toast, useFilePicker } from '../../../components/ui';
import { readText } from '../../../lib/readText';
import { readTable, tableText, textToCell, toCsv, toTableHtml, type Table } from '../lib/table';
import { Grid, blank } from './Grid';

type Out = 'md' | 'html' | 'csv';
export function TableMaker({ t, onUse }: ToolProps & { onUse: (md: string) => void }) {
  const [table, setTable] = useState<Table>(() => readTable(t.tableSample) ?? blank()), [out, setOut] = useState<Out>('md'), [tight, setTight] = useState(false), pick = useFilePicker('.csv,.tsv,.txt,.md', false);
  const md = tableText({ rows: table.rows.map(r => r.map(textToCell)), align: table.align }, tight), code = out === 'md' ? md : out === 'html' ? toTableHtml(table) : toCsv(table), load = (s: string) => { const x = readTable(s); if (x) setTable(x); else toast(t.noTable, 'error'); };
  return (
    <div className="grid grid-cols-1 gap-5 max-w-5xl mx-auto w-full">
      <Card className="p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-1.5 mb-4"><p className="me-auto text-ui-muted max-w-xl">{t.gridHint}</p><Button variant="ghost" size="sm" icon={<ClipboardPaste />} onClick={async () => { try { load(await navigator.clipboard.readText()); } catch { toast(t.ui.failed, 'error'); } }}>{t.ui.paste}</Button><Button variant="ghost" size="sm" icon={<FolderOpen />} onClick={async () => { const f = (await pick())[0]; if (f) try { load(await readText(f)); } catch { toast(t.ui.fileBad, 'error'); } }}>{t.openCsv}</Button><Button variant="ghost" size="sm" icon={<ArrowRightLeft />} onClick={() => setTable(v => ({ rows: v.align.map((_, c) => v.rows.map(r => r[c])), align: v.rows.map(() => 'left') }))}>{t.transpose}</Button><Button variant="ghost" size="sm" icon={<Trash2 />} onClick={() => setTable(blank())}>{t.ui.clear}</Button></div>
        <Grid t={t} value={table} onChange={setTable} />
      </Card>
      <Card className="overflow-clip">
        <div className="flex flex-wrap items-center gap-2 p-3 border-b border-ui-border"><Segmented label={t.ui.format} value={out} onChange={setOut} options={[{ value: 'md', label: 'Markdown' }, { value: 'html', label: 'HTML' }, { value: 'csv', label: 'CSV' }]} />{out === 'md' && <span className="flex items-center gap-2 px-2 text-sm text-ui-muted"><Switch label={t.tight} checked={tight} onChange={setTight} /><span aria-hidden="true">{t.tight}</span></span>}<span className="flex-1" />{out === 'md' ? <Button variant="ghost" icon={<PenLine />} onClick={() => onUse(md)}>{t.toDoc}</Button> : <Button variant="ghost" onClick={() => downloadBlob(new Blob([out === 'csv' ? `\ufeff${code}` : code], { type: 'text/plain;charset=utf-8' }), `table.${out}`)}>{t.ui.download}</Button>}<CopyButton variant="primary" text={code} label={t.ui.copy} /></div>
        <Code code={code} lang={out === 'md' ? 'markdown' : 'markup'} wrap={false} className="p-5 max-h-96 overflow-auto" />
      </Card>
    </div>
  );
}
