import { useState } from 'react';
import { ChevronDown, ExternalLink, Heart, LoaderCircle, MessageCircle, Play, RotateCw, Share2, X } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, CopyButton, Segmented, Select } from '../../../components/ui';
import type { Post, ResolveOptions } from '../types';
import type { Grab } from '../lib/useGrab';
import { caption, compact, offerOf } from '../lib/offer';
import { Gallery } from './Gallery';
import { Picture } from './Picture';
import { Extras } from './Extras';
import { VideoBox } from './VideoBox';

const NAMES = { tiktok: 'TikTok', twitter: 'X', youtube: 'YouTube', instagram: 'Instagram', direct: '', unknown: '' };
const QUALITIES: ResolveOptions['quality'][] = ['max', '2160', '1080', '720', '480', '360'];

interface Props {
  t: ToolProps['t']; lang: string; post: Post; grab: Grab; open: boolean;
  /** This server can also fetch YouTube's video and sound. */
  extractor: boolean;
  onOpen: () => void; onAgain: (options?: ResolveOptions) => void; onRemove: () => void;
}

export function PostCard({ t, lang, post, grab, open, extractor, onOpen, onAgain, onRemove }: Props) {
  const { media, platform } = post;
  const head = (
    <>
      <span className="block truncate font-medium">{media?.author.name || media?.author.handle || NAMES[platform] || t.assetDirect}</span>
      <span className="block truncate text-[13px] text-ui-muted">{media?.title || post.url.replace(/^https?:\/\/(www\.)?/, '')}</span>
    </>
  );
  const close = <Button size="icon" variant="ghost" aria-label={t.ui.remove} icon={<X />} onClick={onRemove} />;

  if (post.state !== 'ready' || !media) return (
    <article className="flex items-center gap-4 rounded-ui-xl bg-ui-surface shadow-ui-card p-4 ps-6">
      {post.state === 'failed'
        ? <div className="min-w-0 flex-1 space-y-2"><p className="text-[15px]">{t[`err_${post.error}`] || t.err_resolve_failed}</p>
            <div className="flex flex-wrap gap-2"><Button size="sm" icon={<RotateCw />} onClick={() => onAgain()}>{t.retry}</Button>
              <Button size="sm" variant="ghost" icon={<ExternalLink />} onClick={() => window.open(post.url, '_blank', 'noopener')}>{t.openPost}</Button></div></div>
        : <><LoaderCircle className="size-6 shrink-0 animate-spin text-acc-text" aria-hidden /><div className="min-w-0 flex-1" role="status">{head}</div></>}
      {close}
    </article>
  );

  if (!open) return (
    <article className="flex items-center gap-2 rounded-ui-xl bg-ui-surface shadow-ui-card p-2 pe-3">
      <button type="button" aria-expanded={false} onClick={onOpen} className="ui-focus flex min-w-0 flex-1 items-center gap-4 rounded-ui-lg p-1 text-start cursor-pointer">
        <Picture url={media.thumbnail} className="size-14 shrink-0 rounded-ui object-cover bg-ui-fill" /><span className="min-w-0 flex-1">{head}</span><ChevronDown className="size-5 text-ui-muted" />
      </button>
      {close}
    </article>
  );

  return <Opened {...{ t, lang, post, grab, extractor, onAgain, close }} media={media} />;
}

function Opened({ t, lang, post, media, grab, extractor, onAgain, close }: Omit<Props, 'open' | 'onOpen' | 'onRemove'> & { media: NonNullable<Post['media']>; close: React.ReactNode }) {
  const offer = offerOf(media), text = caption(media.title), { likes, comments, shares, views } = media.stats;
  const [nth, setNth] = useState(0), video = offer.main[Math.min(nth, offer.main.length - 1)];
  const options: ResolveOptions = post.options ?? { mode: 'auto', quality: '1080' };
  const counts = ([[Play, views, 'views'], [Heart, likes, 'likes'], [MessageCircle, comments, 'comments'], [Share2, shares, 'shares']] as const).filter(c => c[1] !== null);
  return (
    <article className="rounded-ui-xl bg-ui-surface shadow-ui-card p-4 sm:p-6 space-y-6">
      <header className="flex items-start gap-3">
        {media.author.avatar && <Picture url={media.author.avatar} className="size-11 shrink-0 rounded-full object-cover bg-ui-fill" />}
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[17px] font-semibold">{media.author.name || NAMES[post.platform] || t.assetDirect}</h2>
          <p className="truncate text-[15px] text-ui-muted">{media.author.handle || NAMES[post.platform]}</p>
        </div>
        {close}
      </header>

      {offer.main.length > 1 && <Segmented label={t.whichVideo} value={String(nth)} onChange={v => setNth(Number(v))} options={offer.main.map((_, i) => ({ value: String(i), label: `${t.assetVideo} ${i + 1}` }))} />}
      {video && <VideoBox key={video[0].url} t={t} lang={lang} media={media} versions={video} grab={grab} tag={offer.main.length > 1 ? String(nth + 1) : ''} />}
      {offer.photos.length > 0 && <Gallery t={t} media={media} photos={offer.photos} song={offer.more.find(a => a.kind === 'audio')} grab={grab} />}

      {post.platform === 'youtube' && (extractor
        ? <div className="flex flex-wrap gap-2">
            <Segmented label={t.youtubeMode} value={options.mode} onChange={mode => onAgain({ ...options, mode })} options={[{ value: 'auto', label: t.assetVideo }, { value: 'audio', label: 'MP3' }, { value: 'metadata', label: t.covers }]} />
            {options.mode === 'auto' && <Select label={t.quality} value={options.quality} onChange={quality => onAgain({ ...options, quality })} options={QUALITIES.map(q => ({ value: q, label: q === 'max' ? t.qualityMax : `${q}p` }))} />}
          </div>
        : <p className="text-[15px] text-ui-muted">{t.youtubeOnlyCovers}</p>)}

      <Extras t={t} media={media} files={offer.more} grab={grab} />

      {(text.text || counts.length > 0) && (
        <footer className="space-y-3 border-t border-ui-border pt-5">
          {text.text && <p className="line-clamp-4 whitespace-pre-line text-[15px] leading-relaxed break-words">{text.text}</p>}
          <div className="flex flex-wrap items-center gap-2">
            {text.text && <CopyButton size="sm" variant="secondary" text={text.text} label={t.copyCaption} />}
            {text.tags.length > 0 && <CopyButton size="sm" variant="secondary" text={text.tags.join(' ')} label={t.copyTags} />}
            <span className="ms-auto flex gap-4 text-[13px] text-ui-muted tabular-nums">
              {counts.map(([Icon, n, key]) => <span key={key} className="inline-flex items-center gap-1.5" title={t[key]}><Icon className="size-4" aria-hidden /><span className="sr-only">{t[key]}</span>{compact(n!, lang)}</span>)}
            </span>
          </div>
        </footer>
      )}
    </article>
  );
}
