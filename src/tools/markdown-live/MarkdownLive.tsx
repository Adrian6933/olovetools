import React from 'react';
import type { ToolProps } from '../../sites/props';
import { Toaster, toast, useHashMode } from '../../components/ui';
import { useHandoffIntake } from '../../lib/useHandoff';
import { Cheat } from './components/Cheat';
import { TableMaker } from './components/TableMaker';
import { Write } from './components/Write';
import { openFile } from './lib/openFile';
import { useDocs } from './lib/useDocs';

export default function MarkdownLive({ lang, t }: ToolProps) {
  const [mode, setMode] = useHashMode(['write', 'table', 'cheat'] as const, 'write'), docs = useDocs(t.sampleDoc);
  useHandoffIntake(f => void openFile(f).then(docs.create, () => toast(t.ui.fileBad, 'error')));
  const use = (md: string) => { docs.setText(`${docs.doc.text.trimEnd()}${docs.doc.text.trim() ? '\n\n' : ''}${md}\n`); setMode('write'); toast(t.added); };
  return <><Toaster closeLabel={t.ui.close} />{mode === 'write' ? <Write lang={lang} t={t} docs={docs} /> : mode === 'table' ? <TableMaker lang={lang} t={t} onUse={use} /> : <Cheat lang={lang} t={t} onUse={use} />}</>;
}
