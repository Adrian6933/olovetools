import { useEffect, useRef, useState } from 'react';
import { getContext, play, type PlaybackHandle, type ToneOptions } from './audio';
import { schedule, type Schedule } from './timing';
import { toTimeline } from './translate';

export interface Send { sound: boolean; light: boolean; shake: boolean }
/** Plays a message and says, frame by frame, how far it has got. */
export function usePlayer(tone: ToneOptions, send: Send = { sound: true, light: false, shake: false }) {
  const [now, setNow] = useState<{ at: number; char: number; on: boolean } | null>(null), handle = useRef<PlaybackHandle | null>(null), frame = useRef(0), run = useRef(0);
  const stop = () => { run.current++; cancelAnimationFrame(frame.current); handle.current?.stop(); handle.current = null; if (typeof navigator !== 'undefined') navigator.vibrate?.(0); setNow(null); };
  useEffect(() => stop, []);
  const start = async (plan: Schedule, onEnd?: () => void) => {
    stop(); const id = run.current, ctx = await getContext(), h = await play(plan, { ...tone, volume: send.sound ? tone.volume : 0 }, () => undefined); if (!ctx || !h || id !== run.current) { h?.stop(); return; }
    handle.current = h; if (send.shake) navigator.vibrate?.([0, ...plan.events.map(e => Math.round(e.duration * 1000))].slice(1));
    const tick = () => { if (id !== run.current) return; const at = ctx.currentTime - h.startedAt; if (at >= plan.total) { handle.current = null; setNow(null); onEnd?.(); return; } const e = plan.events.find(x => at < x.start + x.duration); setNow({ at, char: e?.symbol.charIndex ?? 0, on: at >= 0 && (e?.symbol.kind === 'dit' || e?.symbol.kind === 'dah') }); frame.current = requestAnimationFrame(tick); };
    tick();
  };
  return { now, playing: !!now, stop, start, say: (morse: string, wpm: number, onEnd?: () => void) => start(schedule(toTimeline(morse), { wpm, farnsworthWpm: wpm }), onEnd) };
}
