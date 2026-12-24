import { useState } from 'react';
import { ClipboardPaste, LoaderCircle } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import type { ClipSite } from '../../lib/clips/types';
import { Button, cx } from '../ui';

interface Props {
  t: ToolProps['t']; lang: string; site: ClipSite; busy: boolean; error: string; className?: string;
  onClips: (ids: string[]) => void; onChannel: (login: string) => void; onError: (key: string) => void;
}

/** Clip links, as many as wanted, or the name of a channel. */
export function Paste({ t, lang, site, busy, error, className, onClips, onChannel, onError }: Props) {
  const [text, setText] = useState('');
  /** Returns whether there was something to do with it. */
  const take = (raw: string, sure: boolean): boolean => {
    const ids = site.find(raw), name = ids.length ? null : site.channel(raw);
    if (ids.length) onClips(ids); else if (name && sure) onChannel(name); else { if (sure) onError(/\/videos?\/\w/.test(raw) ? 'vod' : 'link'); return false; }
    onError('');
    setText('');
    return true;
  };
  const fromClipboard = async () => { try { const raw = await navigator.clipboard.readText(); if (!take(raw, true)) setText(raw.slice(0, 300)); } catch { onError('clipboard'); } };
  return (
    <form className={className} onSubmit={e => { e.preventDefault(); if (text.trim()) take(text, true); }}>
      <div className="flex min-h-17 items-center gap-2 rounded-ui-lg bg-ui-surface p-2 ps-5 shadow-ui-card focus-within:ring-3 focus-within:ring-[var(--ui-accent)]">
        <input type="text" inputMode="url" autoCapitalize="off" autoComplete="off" spellCheck={false} aria-label={t.linkLabel} aria-describedby="clip-note" placeholder={t.linkPlaceholder}
          value={text} onChange={e => setText(e.target.value)} onPaste={e => { if (take(e.clipboardData.getData('text'), false)) e.preventDefault(); }}
          className="h-13 min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-ui-muted" />
        {text.trim() || busy
          ? <Button type="submit" variant="primary" className="h-13 shrink-0 rounded-ui px-6" disabled={busy}>{busy ? <LoaderCircle className="animate-spin" aria-label={t.ui.working} /> : t.search}</Button>
          : <Button variant="primary" className="h-13 shrink-0 rounded-ui px-5" icon={<ClipboardPaste />} onClick={() => void fromClipboard()}>{t.ui.paste}</Button>}
      </div>
      <p id="clip-note" role="status" className={cx('px-5 pt-2 text-[15px]', error ? 'text-ui-warning' : 'text-ui-muted')}>
        {error ? t[`error_${error}`] : t.linkHint}{error === 'vod' && <> <a className="ui-focus underline" href={`/${lang}/clip-flow/`}>ClipFlow</a></>}
      </p>
    </form>
  );
}
