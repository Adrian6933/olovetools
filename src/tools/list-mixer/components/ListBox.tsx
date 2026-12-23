import React from 'react';
import { ClipboardPaste, FolderOpen } from 'lucide-react';
import { Button, cx, toast, useFilePicker } from '../../../components/ui';
import { readText } from '../../../lib/readText';

/** The list everything starts from. Browsers type a big paste in line by line, so those are set in one go. */
export function ListBox({ value, onChange, label, hint, count, ui, className, rows = 14 }: { value: string; onChange: (v: string) => void; label: string; hint: string; count: string; ui: Record<string, string>; className?: string; rows?: number }) {
  const pick = useFilePicker('.txt,.csv,.tsv,.md,text/*', false), open = async (f?: File) => { if (!f) return; try { onChange(await readText(f)); } catch { toast(ui.fileBad, 'error'); } };
  return (
    <section className={cx('rounded-ui-xl bg-ui-surface shadow-ui-card p-5 flex flex-col focus-within:outline-2 focus-within:outline-acc', className)} onDragOver={e => e.preventDefault()} onDrop={e => { if (e.dataTransfer.files.length) { e.preventDefault(); void open(e.dataTransfer.files[0]); } }}>
      <div className="flex items-baseline justify-between gap-3 mb-2"><h2 className="font-semibold">{label}</h2><span className="text-[13px] text-ui-muted tabular-nums">{count}</span></div>
      <textarea value={value} onChange={e => onChange(e.target.value)} onPaste={e => { const x = e.clipboardData.getData('text/plain'), a = e.currentTarget; if (x.length > 40_000) { e.preventDefault(); onChange(value.slice(0, a.selectionStart) + x.replace(/\r\n?/g, '\n') + value.slice(a.selectionEnd)); } }} rows={rows} spellCheck={false} placeholder={hint} aria-label={label} className="flex-1 w-full resize-none bg-transparent outline-none text-[16px] leading-relaxed placeholder:text-ui-muted" />
      <div className="flex gap-1 pt-2 -mx-2"><Button variant="ghost" size="sm" icon={<ClipboardPaste />} onClick={async () => { try { onChange(await navigator.clipboard.readText()); } catch { toast(ui.failed, 'error'); } }}>{ui.paste}</Button><Button variant="ghost" size="sm" icon={<FolderOpen />} onClick={async () => void open((await pick())[0])}>{ui.chooseFile}</Button>{value && <Button variant="ghost" size="sm" className="ms-auto" onClick={() => onChange('')}>{ui.clear}</Button>}</div>
    </section>
  );
}
