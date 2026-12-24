import { useState } from 'react';
import { ArrowDown, ClipboardPaste, Link2 } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button } from '../../../components/ui';

/** One wide field: pasting is enough, there is nothing to press. */
export function Field({ t, note, onTake, onType }: { t: ToolProps['t']; note: string; onTake: (text: string) => boolean; onType: () => void }) {
  const [text, setText] = useState('');
  const send = (value: string) => { if (onTake(value)) setText(''); };
  const paste = async () => {
    try {
      const value = await navigator.clipboard.readText();
      if (!onTake(value)) setText(value.slice(0, 500));
    } catch {
      document.getElementById('sb-link')?.focus();
    }
  };
  return (
    <form onSubmit={e => { e.preventDefault(); send(text); }}>
      <div className="flex items-center gap-2 h-17 ps-6 pe-2 rounded-full bg-ui-surface shadow-ui-pop focus-within:ring-3 focus-within:ring-[var(--ui-accent)]">
        <Link2 className="size-5 shrink-0 text-ui-muted" aria-hidden />
        <input id="sb-link" type="text" inputMode="url" autoComplete="off" autoCapitalize="off" spellCheck={false} enterKeyHint="go"
          aria-label={t.linkLabel} aria-describedby="sb-note" placeholder={t.linkPlaceholder} value={text}
          onChange={e => { setText(e.target.value); onType(); }}
          onPaste={e => { const value = e.clipboardData.getData('text'); if (onTake(value)) { e.preventDefault(); setText(''); } }}
          onDrop={e => { const value = e.dataTransfer.getData('text'); if (value && onTake(value)) e.preventDefault(); }}
          className="min-w-0 flex-1 h-full bg-transparent text-[17px] outline-none placeholder:text-ui-muted" />
        {text
          ? <Button type="submit" variant="primary" className="h-13 px-6" icon={<ArrowDown />}>{t.getIt}</Button>
          : <Button variant="primary" className="h-13 px-6" icon={<ClipboardPaste />} onClick={() => void paste()}>{t.ui.paste}</Button>}
      </div>
      <p id="sb-note" role="status" className="min-h-6 pt-2 px-6 text-[15px] text-ui-warning">{note}</p>
    </form>
  );
}
