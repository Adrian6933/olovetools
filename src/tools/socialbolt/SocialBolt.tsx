import { useCallback, useEffect, useRef, useState } from 'react';
import type { ToolProps } from '../../sites/props';
import { Button, Progress, Toaster, downloadBlob, toast } from '../../components/ui';
import { Field } from './components/Field';
import { PostCard } from './components/PostCard';
import { filenameFor, inspectLinks } from './lib/socialApi';
import { offerOf } from './lib/offer';
import { zipOf } from './lib/zip';
import { useGrab } from './lib/useGrab';
import { MAX_POSTS, usePosts } from './lib/usePosts';
import type { Asset, Post } from './types';

const SOURCES = [['TikTok', 'givesTiktok'], ['X', 'givesX'], ['YouTube', 'givesYoutube'], ['Instagram', 'givesInstagram']] as const;

export default function SocialBolt({ lang, t }: ToolProps) {
  const { posts, add, again, remove } = usePosts();
  const grab = useGrab();
  const [open, setOpen] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [all, setAll] = useState<number | null>(null);
  const [extractor, setExtractor] = useState(false);
  const urls = useRef<string[]>([]);
  urls.current = posts.map(p => p.url);

  /** Takes whatever was pasted. True if there was at least one link in it. */
  const take = useCallback((text: string): boolean => {
    const { links, invalid } = inspectLinks(text);
    const fresh = links.filter(l => !urls.current.includes(l));
    if (!links.length) { setNote(invalid.length ? t.notALink : ''); return false; }
    if (!fresh.length) { setNote(t.alreadyThere); return true; }
    if (fresh.length + urls.current.length > MAX_POSTS) { setNote(t.tooMany.replace('{n}', String(MAX_POSTS))); return true; }
    setNote('');
    setOpen(add(fresh)[0]);
    return true;
  }, [add, t]);

  // Links that arrive from the phone's share sheet or from another page.
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const shared = ['url', 'u', 'text', 'title'].map(k => q.get(k)).filter(Boolean).join('\n');
    if (shared) { take(shared); history.replaceState(history.state, '', location.pathname); }
  }, [take]);

  // Pasting anywhere on the page works too.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if ((e.target as HTMLElement).closest?.('input, textarea')) return;
      if (take(e.clipboardData?.getData('text') ?? '')) e.preventDefault();
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [take]);

  const youtube = posts.some(p => p.platform === 'youtube');
  useEffect(() => {
    if (!youtube) return;
    fetch('/api/social?action=capabilities').then(r => r.json()).then(d => setExtractor(d?.youtubeMedia === true)).catch(() => undefined);
  }, [youtube]);

  const ready = posts.filter(p => p.state === 'ready');
  /** The best version of each video and every photo, in one ZIP. */
  const saveAll = async () => {
    const wanted = ready.flatMap(p => { const o = offerOf(p.media!); return [...o.main.map(v => v[0]), ...o.photos].map((a): [Post, Asset] => [p, a]); });
    const files: { name: string; blob: Blob }[] = [];
    let failed = 0;
    setAll(0);
    for (const [i, [post, asset]] of wanted.entries()) {
      const name = filenameFor(post.media!, asset);
      try { files.push({ name, blob: await grab.get(asset, name) }); } catch { failed++; }
      setAll((i + 1) / wanted.length);
    }
    if (files.length) downloadBlob(await zipOf(files), 'socialbolt.zip');
    if (failed) toast(t.someFailed.replace('{n}', String(failed)), 'error');
    setAll(null);
  };

  return (
    <div className="space-y-6">
      <Field t={t} note={note} onTake={take} onType={() => setNote('')} />
      {!posts.length && (
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-4 px-5 pt-2">
          {SOURCES.map(([name, key]) => (
            <div key={name} className="flex gap-4 text-[15px] leading-snug">
              <dt className="w-20 shrink-0 font-semibold">{name}</dt>
              <dd className="text-ui-muted">{t[key]}</dd>
            </div>
          ))}
        </dl>
      )}
      {posts.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 px-2">
          <span className="text-[15px] text-ui-muted tabular-nums">{t.links}: {posts.length}</span>
          <Button variant="ghost" className="ms-auto" onClick={() => { remove(); setOpen(null); }}>{t.ui.clear}</Button>
          <Button variant="primary" disabled={!ready.length || all !== null} onClick={() => void saveAll()}>{t.saveAll}</Button>
          {all !== null && <Progress className="basis-full" label={t.ui.working} value={all * 100} />}
        </div>
      )}
      {posts.length > 0 && (
        <ul className="space-y-3">
          {posts.map(p => (
            <li key={p.id}>
              <PostCard t={t} lang={lang} post={p} grab={grab} extractor={extractor} open={posts.length === 1 || p.id === open}
                onOpen={() => setOpen(p.id)} onAgain={options => again(p, options)} onRemove={() => remove(p.id)} />
            </li>
          ))}
        </ul>
      )}
      <Toaster closeLabel={t.ui.close} />
    </div>
  );
}
