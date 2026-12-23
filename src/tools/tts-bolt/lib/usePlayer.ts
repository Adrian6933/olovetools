import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Piece, Word } from '../types';
import { roughly, wordsOf } from './script';
import { ready, say } from './speak';

export interface Now { part: string; from: number; to: number }
// Half a frame of silence: started inside the click so the sounds that come later are allowed to play.
const HUSH = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';

/** Plays the pieces one after another, asking for them just before they are needed. */
export function usePlayer(pieces: Piece[], music: { url: string; level: number } | null, onFail: () => void) {
  const [state, setState] = useState<'off' | 'wait' | 'on'>('off'), [now, setNow] = useState<Now | null>(null), [, bump] = useState(0), voice = useRef<HTMLAudioElement | null>(null), under = useRef<HTMLAudioElement | null>(null), run = useRef(0), at = useRef(0), ticks = useRef(new Set<(s: number) => void>()), live = useRef(pieces); live.current = pieces;
  const lengths = pieces.map(p => ready(p.key)?.buffer.duration ?? null), key = lengths.join(), starts = useMemo(() => { let s = 0; return pieces.map((p, i) => { const a = s; s += (lengths[i] ?? roughly(p)) + p.rest; return a; }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [pieces, key]), total = pieces.length ? starts[starts.length - 1] + (lengths[lengths.length - 1] ?? roughly(pieces[pieces.length - 1])) : 0, pos = useRef(starts); pos.current = starts;
  const tell = (s: number) => { at.current = s; ticks.current.forEach(f => f(s)); }, renew = useCallback(() => bump(n => n + 1), []);
  const stop = useCallback(() => { run.current++; voice.current?.pause(); under.current?.pause(); setState('off'); setNow(null); }, []);
  const play = useCallback(async (from?: number) => {
    const me = ++run.current, el = voice.current ??= new Audio(), list = live.current; if (!list.length) return; el.pause(); el.src = HUSH; void el.play().catch(() => undefined); if (music) { const m = under.current ??= new Audio(); if (m.src !== music.url) m.src = music.url; m.loop = true; m.volume = music.level; m.currentTime = 0; void m.play().catch(() => undefined); } else under.current?.pause();
    let start = from ?? at.current, i = Math.max(0, pos.current.findIndex((s, n) => start < (pos.current[n + 1] ?? Infinity))); if (from === undefined && start >= pos.current[i] + (ready(list[i].key)?.buffer.duration ?? roughly(list[i])) - 0.05 && i === list.length - 1) { i = 0; start = 0; } let skip = Math.max(0, start - pos.current[i]);
    for (; i < list.length; i++) {
      const p = list[i]; let s = ready(p.key); if (!s) { setState('wait'); try { s = await say(p); } catch { if (me === run.current) { stop(); onFail(); } return; } renew(); if (me !== run.current) return; } list.slice(i + 1, i + 3).forEach(q => { if (!ready(q.key)) void say(q).then(renew, () => undefined); });
      const words = wordsOf(p, s.marks), sound = s; let w = -1; el.src = s.url; if (skip) el.currentTime = Math.min(skip, s.buffer.duration - 0.05); setState('on');
      const ok = await new Promise<boolean>(done => { const frame = () => { if (me !== run.current) return done(false); const ms = el.currentTime * 1000; tell(pos.current[i] + el.currentTime); const n = near(words, ms); if (n !== w) { w = n; setNow(n < 0 ? { part: p.part, from: 0, to: 0 } : { part: p.part, from: words[n].from, to: words[n].to }); } if (el.ended || el.currentTime >= sound.buffer.duration) done(true); else requestAnimationFrame(frame); }; setNow({ part: p.part, from: 0, to: 0 }); el.play().then(frame, () => done(me !== run.current ? false : (stop(), false))); }); if (!ok) return; skip = 0;
      if (p.rest) { const t0 = performance.now(); while (performance.now() - t0 < p.rest * 1000) { await new Promise(r => setTimeout(r, 40)); if (me !== run.current) return; tell(pos.current[i] + sound.buffer.duration + (performance.now() - t0) / 1000); } }
    }
    stop(); tell(0);
  }, [music, onFail, renew, stop]);
  const seek = useCallback((s: number) => { if (state === 'off') tell(s); else void play(s); }, [play, state]);
  useEffect(() => { if (under.current && music) under.current.volume = music.level; }, [music]);
  useEffect(() => () => { run.current++; voice.current?.pause(); under.current?.pause(); }, []);
  useEffect(() => { if (at.current > total) tell(0); }, [total]);
  const watch = useCallback((f: (s: number) => void) => { ticks.current.add(f); f(at.current); return () => { ticks.current.delete(f); }; }, []);
  return { state, now, starts, total, real: lengths.every(x => x !== null), play, stop, seek, watch, renew };
}
function near(w: Word[], ms: number): number { let a = 0, b = w.length - 1, f = -1; while (a <= b) { const m = (a + b) >> 1; if (w[m].at <= ms) { f = m; a = m + 1; } else b = m - 1; } return f; }
