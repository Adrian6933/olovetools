import { useCallback, useEffect, useRef, useState } from 'react';

/** Runs from 0 to 1 in the given seconds. Null when nothing is playing. */
export function usePlay(): { at: number | null; play: (seconds: number, from?: number) => void; stop: () => void } {
  const [at, setAt] = useState<number | null>(null), frame = useRef(0);
  const stop = useCallback(() => { cancelAnimationFrame(frame.current); setAt(null); }, []);
  const play = useCallback((seconds: number, from = 0) => { cancelAnimationFrame(frame.current); const start = performance.now() - from * seconds * 1000, run = (now: number) => { const k = Math.max(0, (now - start) / (seconds * 1000)); if (k >= 1) { setAt(null); return; } setAt(k); frame.current = requestAnimationFrame(run); }; frame.current = requestAnimationFrame(run); }, []);
  useEffect(() => () => cancelAnimationFrame(frame.current), []); return { at, play, stop };
}
