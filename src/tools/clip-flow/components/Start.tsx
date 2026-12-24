import { useState } from 'react';
import { Film, LoaderCircle, Search } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, DropZone, cx } from '../../../components/ui';
import type { Channel } from '../lib/types';
import { stamp } from '../../../lib/film/time';

interface Props {
  t: ToolProps['t']; lang: string; busy: boolean; error: string; channel: Channel | null;
  onSearch: (text: string) => void; onVod: (id: string) => void; onFile: (f: File) => void;
}

/** A link, a channel's name or a file of one's own. */
export function Start({ t, lang, busy, error, channel, onSearch, onVod, onFile }: Props) {
  const [text, setText] = useState('');
  const day = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short' });
  return (
    <div className="space-y-8">
      <form className="mx-auto max-w-2xl" onSubmit={e => { e.preventDefault(); if (text.trim()) onSearch(text); }}>
        <div className="flex h-17 items-center gap-2 rounded-ui-lg bg-ui-surface ps-6 pe-2 shadow-ui-card focus-within:ring-3 focus-within:ring-[var(--ui-accent)]">
          <Search className="size-5 shrink-0 text-ui-muted" aria-hidden />
          <input type="text" inputMode="url" autoCapitalize="off" autoComplete="off" spellCheck={false} aria-label={t.linkLabel} aria-describedby="cf-note" placeholder={t.linkPlaceholder}
            value={text} onChange={e => setText(e.target.value)} onPaste={e => { const v = e.clipboardData.getData('text').trim(); if (/twitch\.tv\//.test(v)) { e.preventDefault(); setText(v); onSearch(v); } }}
            className="h-full min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-ui-muted" />
          <Button type="submit" variant="primary" className="h-13 rounded-ui px-6" disabled={busy || !text.trim()}>{busy ? <LoaderCircle className="animate-spin" aria-label={t.ui.working} /> : t.open}</Button>
        </div>
        <p id="cf-note" role="status" className="min-h-6 px-6 pt-2 text-[15px] text-ui-warning">
          {error && t[`error_${error}`]}{error === 'clip' && <> <a className="ui-focus underline" href={`/${lang}/twitchbolt/`}>TwitchBolt</a></>}
        </p>
      </form>

      {channel ? (
        <section className="space-y-4">
          <h2 className="flex items-center gap-3 text-xl font-semibold">
            {channel.picture && <img src={channel.picture} alt="" className="size-10 rounded-full" />}{channel.name}
            {channel.live && <span className="rounded-full bg-ui-danger px-2.5 py-0.5 text-[13px] text-white">{t.live}</span>}
          </h2>
          {!channel.vods.length && <p className="text-ui-muted">{t.noVods}</p>}
          <ul className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
            {channel.vods.map(v => (
              <li key={v.id}>
                <button type="button" disabled={busy} onClick={() => onVod(v.id)} className="ui-focus group block w-full rounded-ui text-start cursor-pointer">
                  <span className="relative block aspect-video overflow-hidden rounded-ui bg-ui-fill">
                    {v.thumb && <img src={v.thumb} alt="" loading="lazy" className="size-full object-cover transition group-hover:scale-[1.03]" />}
                    <span className="absolute end-2 bottom-2 rounded-md bg-black/75 px-1.5 text-[13px] text-white tabular-nums">{stamp(v.seconds)}</span>
                  </span>
                  <span className="mt-2 line-clamp-2 text-[15px] font-medium leading-snug">{v.title}</span>
                  <span className="text-[13px] text-ui-muted">{day.format(new Date(v.date))}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <DropZone accept="video/*,.mkv,.ts,.mov" onFiles={f => f[0] && onFile(f[0])} title={t.dropVideo} hint={t.dropVideoHint} buttonLabel={t.chooseVideo} dropLabel={t.ui.dropNow} icon={<Film />} className={cx('mx-auto min-h-56 max-w-2xl', busy && 'pointer-events-none opacity-60')} />
      )}
    </div>
  );
}
