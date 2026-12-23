import React, { useState } from 'react';
import { ClipboardPaste, X } from 'lucide-react';
import { Button } from './Button';
import { TextArea } from './controls';
import { cx } from './cx';
import { toast } from './Toast';

/** A work surface with a slim header: title at the start, actions at the end. */
export function Pane({ title, meta, actions, footer, className, bodyClass, children }: { title?: React.ReactNode; meta?: React.ReactNode; actions?: React.ReactNode; footer?: React.ReactNode; className?: string; bodyClass?: string; children: React.ReactNode }) {
  return (
    <section className={cx('flex flex-col min-w-0 rounded-ui-xl bg-ui-surface shadow-ui-card overflow-hidden', className)}>
      {(title || actions || meta) && (
        <header className="flex items-center gap-2 ps-5 pe-2.5 min-h-12 border-b border-ui-border">
          {typeof title === 'string' ? <h2 className="text-[13px] font-medium text-ui-muted truncate">{title}</h2> : title && <div className="-ms-2.5 min-w-0 overflow-x-auto no-scrollbar">{title}</div>}
          {meta && <span className="text-xs text-ui-subtle tabular-nums truncate">{meta}</span>}
          {actions && <span className="ms-auto flex items-center gap-1 shrink-0">{actions}</span>}
        </header>
      )}
      <div className={cx('flex-1 min-h-0 relative', bodyClass)}>{children}</div>
      {footer && <footer className="border-t border-ui-border px-5 py-2.5 text-[13px] text-ui-muted">{footer}</footer>}
    </section>
  );
}

/** Input side of a text tool: type, paste with a button, drop a file, clear. */
export function TextPane({ value, onChange, title, meta, ui, placeholder, code = true, rows = 14, accept, actions, footer, className, areaClass, maxBytes = 20 * 1024 * 1024, onFileName, inputRef, readOnly }: {
  value: string; onChange?: (v: string) => void; title: string; meta?: React.ReactNode; ui: Record<string, string>; placeholder?: string; code?: boolean; rows?: number; accept?: boolean;
  actions?: React.ReactNode; footer?: React.ReactNode; className?: string; areaClass?: string; maxBytes?: number; onFileName?: (name: string) => void; inputRef?: React.Ref<HTMLTextAreaElement>; readOnly?: boolean;
}) {
  const [over, setOver] = useState(false);
  const paste = async () => {
    try { onChange?.(await navigator.clipboard.readText()); } catch { toast.info('Ctrl + V'); }
  };
  const drop = async (e: React.DragEvent) => {
    const f = e.dataTransfer.files?.[0];
    setOver(false);
    if (!f || !onChange) return;
    e.preventDefault();
    if (f.size > maxBytes) { toast.error(ui.fileBad.replace('{name}', f.name)); return; }
    onFileName?.(f.name);
    onChange(await f.text());
  };
  return (
    <Pane
      title={title}
      meta={meta}
      footer={footer}
      className={cx(over && 'ring-2 ring-acc-text', className)}
      actions={<>
        {actions}
        {onChange && !readOnly && (value
          ? <Button size="icon-sm" variant="ghost" aria-label={ui.clear} title={ui.clear} icon={<X />} onClick={() => onChange('')} />
          : <Button size="sm" variant="ghost" icon={<ClipboardPaste />} onClick={paste}>{ui.paste}</Button>)}
      </>}
    >
      <TextArea
        ref={inputRef}
        code={code}
        rows={rows}
        value={value}
        readOnly={readOnly || !onChange}
        aria-label={title}
        placeholder={placeholder}
        onChange={e => onChange?.(e.target.value)}
        onDragOver={accept === false ? undefined : e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
        className={cx('px-5! py-4! h-full', areaClass)}
      />
    </Pane>
  );
}
