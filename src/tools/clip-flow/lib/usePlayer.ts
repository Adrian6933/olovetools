import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Source } from './types';
import { get, readable, routed } from './net';

export interface Player {
  ref: React.RefObject<HTMLVideoElement | null>;
  playing: boolean;
  ready: boolean;
  failed: boolean;
  /** Width ÷ height of the picture. */
  ratio: number;
  now: () => number;
  seek: (seconds: number) => void;
  toggle: () => void;
  /** Plays from `start` and stops at `end`. */
  play: (start: number, end: number) => void;
  /** Called on every frame while playing, and on every jump. */
  watch: (f: (seconds: number) => void) => () => void;
}

/** Loads a playlist into the video through our own route. Returns how to let go of it. */
async function attach(video: HTMLVideoElement, url: string, onFail: () => void): Promise<() => void> {
  // Finds out whether this CDN lets us read it before the player asks for the first piece.
  await get(url).then(r => r.body?.cancel());
  const { default: Hls } = await import('hls.js/light');
  if (!Hls.isSupported()) { video.src = url; return () => { video.removeAttribute('src'); video.load(); }; }
  class Loader extends Hls.DefaultConfig.loader {
    load(...[context, config, callbacks]: Parameters<InstanceType<typeof Hls.DefaultConfig.loader>['load']>) {
      const asked = context.url;
      context.url = routed(readable(asked));
      // Relative addresses in a playlist hang from its real address, not from the relay's.
      super.load(context, config, { ...callbacks, onSuccess: (r, stats, c, net) => { r.url = asked; callbacks.onSuccess(r, stats, c, net); } });
    }
  }
  const hls = new Hls({ loader: Loader as typeof Hls.DefaultConfig.loader, maxBufferLength: 20, maxMaxBufferLength: 40, backBufferLength: 30 });
  hls.on(Hls.Events.ERROR, (_, data) => { if (data.fatal) onFail(); });
  hls.loadSource(url);
  hls.attachMedia(video);
  return () => hls.destroy();
}

export function usePlayer(source: Source, quality: number): Player {
  const ref = useRef<HTMLVideoElement>(null), fans = useRef(new Set<(s: number) => void>()), stopAt = useRef(Infinity);
  const [playing, setPlaying] = useState(false), [ready, setReady] = useState(false), [failed, setFailed] = useState(false), [ratio, setRatio] = useState(16 / 9);
  const now = useCallback(() => ref.current?.currentTime ?? 0, []);
  const tell = useCallback(() => fans.current.forEach(f => f(now())), [now]);
  const url = source.qualities?.[quality]?.url;

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    // Changing quality keeps the place; the first time, the one in the link.
    const at = video.currentTime || source.from || 0, wasPlaying = !video.paused;
    let live = true, off = () => {};
    setFailed(false);
    const fail = () => { if (live) setFailed(true); };
    const loaded = () => { setReady(true); setRatio(video.videoWidth / video.videoHeight || 16 / 9); if (at) video.currentTime = at; if (wasPlaying) void video.play().catch(() => undefined); };
    video.addEventListener('loadedmetadata', loaded, { once: true });
    if (source.blob) {
      const src = URL.createObjectURL(source.blob);
      video.src = src;
      video.addEventListener('error', fail);
      off = () => { video.removeEventListener('error', fail); URL.revokeObjectURL(src); };
    } else if (url) {
      attach(video, url, fail).then(f => { if (live) off = f; else f(); }, fail);
    }
    return () => { live = false; video.removeEventListener('loadedmetadata', loaded); off(); };
  }, [source, url]);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    let id = 0;
    const loop = () => {
      if (video.currentTime >= stopAt.current) { video.pause(); stopAt.current = Infinity; }
      tell();
      id = requestAnimationFrame(loop);
    };
    const on = () => { setPlaying(true); cancelAnimationFrame(id); loop(); }, off = () => { setPlaying(false); cancelAnimationFrame(id); tell(); };
    const events = [['play', on], ['pause', off], ['seeked', tell], ['seeking', tell]] as const;
    events.forEach(([n, f]) => video.addEventListener(n, f));
    return () => { cancelAnimationFrame(id); events.forEach(([n, f]) => video.removeEventListener(n, f)); };
  }, [tell]);

  const seek = useCallback((s: number) => { const v = ref.current; if (!v) return; stopAt.current = Infinity; v.currentTime = Math.max(0, Math.min(s, (Number.isFinite(v.duration) ? v.duration : s) || s)); }, []);
  const toggle = useCallback(() => { const v = ref.current; if (!v) return; if (v.paused) void v.play().catch(() => undefined); else v.pause(); }, []);
  const play = useCallback((start: number, end: number) => { seek(start); stopAt.current = end; void ref.current?.play().catch(() => undefined); }, [seek]);
  const watch = useCallback((f: (s: number) => void) => { fans.current.add(f); f(now()); return () => { fans.current.delete(f); }; }, [now]);
  return useMemo(() => ({ ref, playing, ready, failed, ratio, now, seek, toggle, play, watch }), [playing, ready, failed, ratio, now, seek, toggle, play, watch]);
}
