import { useCallback, useEffect, useRef, useState } from 'react';
import type { Post, ResolveOptions } from '../types';
import { detectPlatform, directResult, resolveLink, ResolveError } from './socialApi';

/** TikTok's resolver takes about one question per second. */
const GAP = 1100;
export const MAX_POSTS = 30;
let nextId = 1;

/** The pasted links, resolved one after another. */
export function usePosts() {
  const [posts, setPosts] = useState<Post[]>([]);
  const queue = useRef<Post[]>([]);
  const running = useRef(false);
  const stops = useRef(new Map<number, AbortController>());

  const patch = useCallback((id: number, change: Partial<Post>) => setPosts(all => all.map(p => (p.id === id ? { ...p, ...change } : p))), []);

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    for (let post = queue.current.shift(); post; post = queue.current.shift()) {
      const stop = new AbortController();
      stops.current.set(post.id, stop);
      patch(post.id, { state: 'reading', error: undefined });
      try {
        const media = await resolveLink(post.url, stop.signal, post.options);
        patch(post.id, { state: 'ready', media, platform: media.platform });
      } catch (e) {
        if (!stop.signal.aborted) patch(post.id, { state: 'failed', error: e instanceof ResolveError ? e.key : 'resolve_failed' });
      }
      stops.current.delete(post.id);
      if (post.platform === 'tiktok' && queue.current.some(p => p.platform === 'tiktok')) await new Promise(r => setTimeout(r, GAP));
    }
    running.current = false;
  }, [patch]);

  useEffect(() => () => { queue.current = []; stops.current.forEach(s => s.abort()); }, []);

  /** Newest first, so what was just pasted is always on top. Returns the ids. */
  const add = useCallback((links: string[]): number[] => {
    const fresh = links.map((url): Post => {
      const platform = detectPlatform(url), id = nextId++;
      return platform === 'direct' ? { id, url, platform, state: 'ready', media: directResult(url) } : { id, url, platform, state: 'waiting' };
    });
    setPosts(all => [...fresh, ...all]);
    queue.current.push(...fresh.filter(p => p.state === 'waiting'));
    void run();
    return fresh.map(p => p.id);
  }, [run]);

  const again = useCallback((post: Post, options?: ResolveOptions) => {
    const next: Post = { ...post, state: 'waiting', options: options ?? post.options };
    patch(post.id, { state: 'waiting', options: next.options });
    queue.current.push(next);
    void run();
  }, [patch, run]);

  const remove = useCallback((id?: number) => {
    const gone = (p: { id: number }) => id === undefined || p.id === id;
    queue.current = queue.current.filter(p => !gone(p));
    stops.current.forEach((s, key) => gone({ id: key }) && s.abort());
    setPosts(all => all.filter(p => !gone(p)));
  }, []);

  return { posts, add, again, remove };
}
