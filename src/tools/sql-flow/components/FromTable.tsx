import React, { useMemo, useState } from 'react';
import { Download, FolderOpen, X } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, CopyButton, Editor, Field, Lines, Pane, Select, Switch, TextInput, downloadBlob, toast, useDebounced, useFilePicker, usePersisted } from '../../../components/ui';
import { readText } from '../../../lib/readText';
import { buildInsert, type Engine } from '../lib/insert';

const SAMPLE = 'id\tname\temail\tsigned up\tplan price\n1\tAda Lovelace\tada@example.com\t2026-01-14\t19.90\n2\tAlan Turing\talan@example.com\t2026-02-03\t0\n3\tGrace O\'Hara\t\t2026-02-20\t49.00', ENGINES: Array<{ value: Engine; label: string }> = [{ value: 'postgresql', label: 'PostgreSQL' }, { value: 'mysql', label: 'MySQL, MariaDB' }, { value: 'sqlite', label: 'SQLite' }, { value: 'transactsql', label: 'SQL Server' }, { value: 'plsql', label: 'Oracle' }];
export function FromTable({ lang, t }: ToolProps) {
  const ui = t.ui, [text, setText] = useState(SAMPLE), [table, setTable] = useState('customers'), [engine, setEngine] = usePersisted<Engine>('sql:engine', 'postgresql', v => ENGINES.some(e => e.value === v)), [header, setHeader] = useState(true), [create, setCreate] = useState(true), [blankNull, setBlank] = useState(true), [each, setEach] = useState(false), slow = useDebounced(text, text.length > 50_000 ? 300 : 30), choose = useFilePicker('.csv,.tsv,.txt,text/csv');
  const made = useMemo(() => buildInsert(slow, { table, engine, header, create, blankNull, each }), [slow, table, engine, header, create, blankNull, each]), load = async (f?: File) => { if (!f) return; try { setText(await readText(f)); setTable(f.name.replace(/\.\w+$/, '').toLowerCase().replace(/[^a-z0-9_]+/g, '_') || 'my_table'); } catch { toast.error(ui.fileBad); } };
  const check = (label: string, on: boolean, set: (v: boolean) => void) => <label className="flex items-center gap-3 text-[15px]"><Switch label={label} checked={on} onChange={set} />{label}</label>;
  return (
    <>
      <div className="grid sm:grid-cols-2 lg:grid-cols-[14rem_14rem_minmax(0,1fr)] gap-4 items-end pb-5"><Field label={t.tableName}><TextInput value={table} onChange={e => setTable(e.target.value)} className="font-mono" /></Field><Field label={t.database}><Select label={t.database} value={engine} onChange={v => setEngine(v as Engine)} options={ENGINES} /></Field><div className="flex flex-wrap gap-x-6 gap-y-3 sm:col-span-2 lg:col-span-1 lg:pb-2.5">{check(t.firstRow, header, setHeader)}{check(t.withCreate, create, setCreate)}{check(t.blankNull, blankNull, setBlank)}{check(t.eachRow, each, setEach)}</div></div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:h-[34rem]">
        <Pane className="h-[36svh] lg:h-auto" title={t.yourTable} meta={made.rows ? t.rowsN.replace('{n}', made.rows.toLocaleString(lang)) : undefined} actions={<><Button size="icon-sm" variant="ghost" aria-label={ui.chooseFile} title={ui.chooseFile} icon={<FolderOpen />} onClick={() => void choose().then(f => load(f[0]))} />{text && <Button size="icon-sm" variant="ghost" aria-label={ui.clear} title={ui.clear} icon={<X />} onClick={() => setText('')} />}</>}><Editor value={text} onChange={setText} label={t.yourTable} placeholder={t.pasteTable} onFile={f => void load(f)} /></Pane>
        <Pane className="h-[48svh] lg:h-auto" title="SQL" actions={made.sql && <><Button size="icon-sm" variant="ghost" aria-label={ui.download} title={ui.download} icon={<Download />} onClick={() => downloadBlob(new Blob([made.sql]), `${table || 'data'}.sql`)} /><CopyButton size="sm" text={made.sql} label={ui.copy} /></>}>{made.sql ? <Lines lang="sql" text={made.sql} /> : <p className="p-6 text-ui-muted">{t.pasteTable}</p>}</Pane>
      </div>
    </>
  );
}
