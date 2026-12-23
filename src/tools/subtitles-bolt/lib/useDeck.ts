import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface Deck { playing: boolean; now: () => number; seek: (ms: number) => void; toggle: () => void; stop: () => void; watch: (f: (ms: number) => void) => () => void }
/** The clock of the editor: the video when there is one, or a watch that runs alone. Milliseconds. */
export function useDeck(video: React.RefObject<HTMLVideoElement | null>, has: boolean, length: number): Deck {
  const [playing, setPlaying] = useState(false), at = useRef(0), run = useRef(0), fans = useRef(new Set<(ms: number) => void>()), end = useRef(length); end.current = length;
  const tell = useCallback((ms: number) => { at.current = ms; fans.current.forEach(f => f(ms)); }, []), now = useCallback(() => has && video.current ? video.current.currentTime * 1000 : at.current, [has, video]);
  const stop = useCallback(() => { cancelAnimationFrame(run.current); video.current?.pause(); setPlaying(false); }, [video]);
  const start = useCallback(() => { setPlaying(true); if (has) void video.current?.play().catch(() => setPlaying(false)); else if (at.current >= end.current) at.current = 0; let last = performance.now(); const go = (t0: number) => { if (has) { if (video.current?.ended) return stop(); tell(now()); } else { tell(Math.min(end.current, at.current + t0 - last)); last = t0; if (at.current >= end.current) return stop(); } run.current = requestAnimationFrame(go); }; run.current = requestAnimationFrame(go); }, [has, now, stop, tell, video]);
  const seek = useCallback((ms: number) => { const x = Math.max(0, ms); if (has && video.current) video.current.currentTime = x / 1000; tell(x); }, [has, tell, video]), watch = useCallback((f: (ms: number) => void) => { fans.current.add(f); f(at.current); return () => { fans.current.delete(f); }; }, []);
  useEffect(() => stop, [stop]); useEffect(() => { const v = video.current; if (!has || !v) return; const off = () => stop(); v.addEventListener('pause', off); return () => v.removeEventListener('pause', off); }, [has, stop, video]);
  return useMemo(() => ({ playing, now, seek, toggle: () => playing ? stop() : start(), stop, watch }), [now, playing, seek, start, stop, watch]);
}
