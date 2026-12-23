import { useEffect, useRef } from 'react';
import { Loader2, Pause, Play } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import type { Piece } from '../types';
import { peaks, ready } from '../lib/speak';
import type { usePlayer } from '../lib/usePlayer';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, seen = new Map<string, number[]>();
/** Play, the wave of the whole script and the time. */
export default function Bar({ t, pieces, player, children }: { t: ToolProps['t']; pieces: Piece[]; player: ReturnType<typeof usePlayer>; children: React.ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null), time = useRef<HTMLSpanElement>(null), { starts, total, watch, seek } = player, off = !pieces.length;
  useEffect(() => {
    const c = canvas.current!, x = c.getContext('2d')!; let bars: number[] = [], w = 0, h = 0, k = 1;
    const measure = () => { k = Math.min(2, devicePixelRatio); w = c.clientWidth; h = c.clientHeight; c.width = w * k; c.height = h * k; const n = Math.max(8, Math.floor(w / 5)); bars = Array.from({ length: n }, () => -1); pieces.forEach((p, i) => { const s = ready(p.key); if (!s || !total) return; const a = Math.round((starts[i] / total) * n), b = Math.max(a + 1, Math.round(((starts[i] + s.buffer.duration) / total) * n)), key = `${p.key}${b - a}`; let v = seen.get(key); if (!v) { v = peaks(s.buffer, b - a); seen.set(key, v); if (seen.size > 600) seen.delete(seen.keys().next().value!); } v.forEach((y, j) => { if (a + j < n) bars[a + j] = y; }); for (let j = b; j < Math.round(((starts[i] + s.buffer.duration + p.rest) / total) * n) && j < n; j++) bars[j] = 0; }); };
    const draw = (s: number) => { const css = getComputedStyle(c), done = total ? (s / total) * bars.length : 0; x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h); const step = w / bars.length; bars.forEach((v, i) => { const y = v < 0 ? 3 : Math.max(3, Math.min(1, v * 1.35) * (h - 4)); x.fillStyle = i < done ? css.getPropertyValue('--ui-accent') : css.getPropertyValue('--color-ui-border-strong'); x.globalAlpha = v < 0 && i >= done ? 0.55 : 1; x.beginPath(); x.roundRect(i * step, (h - y) / 2, Math.max(2, step - 2), y, 2); x.fill(); }); x.globalAlpha = 1; if (time.current) time.current.textContent = `${clock(s)} / ${clock(total)}`; c.setAttribute('aria-valuenow', String(Math.round(s))); c.setAttribute('aria-valuetext', clock(s)); };
    let now = 0; measure(); const stop = watch(s => { now = s; draw(s); }), again = () => { measure(); draw(now); }, size = new ResizeObserver(again), theme = new MutationObserver(again); size.observe(c); theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); return () => { stop(); size.disconnect(); theme.disconnect(); };
  }, [pieces, starts, total, watch]);
  const go = (e: React.PointerEvent) => { const r = canvas.current!.getBoundingClientRect(); seek(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * total); };
  return (
    <div className="sticky bottom-3 z-30 rounded-ui-xl bg-ui-raised/92 backdrop-blur-xl shadow-ui-pop p-2.5 sm:ps-3 sm:pe-4 flex flex-wrap items-center gap-x-3 gap-y-2">
      <button type="button" disabled={off} onClick={() => player.state === 'off' ? void player.play() : player.stop()} aria-label={player.state === 'off' ? t.play : t.pause} className="ui-focus grid place-items-center w-13 h-13 rounded-full bg-acc text-acc-ink cursor-pointer disabled:opacity-40 active:scale-95 transition-transform">{player.state === 'wait' ? <Loader2 className="w-6 h-6 animate-spin" /> : player.state === 'on' ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current ms-0.5" />}</button>
      <canvas ref={canvas} role="slider" tabIndex={0} aria-label={t.position} aria-valuemin={0} aria-valuemax={Math.round(total)} onPointerDown={go} onKeyDown={e => { const by = e.key === 'ArrowRight' ? 5 : e.key === 'ArrowLeft' ? -5 : 0; if (by) { e.preventDefault(); seek(Math.max(0, Math.min(total - 0.1, Number(canvas.current!.getAttribute('aria-valuenow')) + by))); } }} className="ui-focus flex-1 min-w-0 h-11 rounded-ui-sm cursor-pointer touch-none" />
      <span ref={time} className="text-[13px] tabular-nums text-ui-muted whitespace-nowrap">0:00 / 0:00</span>
      <div className="flex items-center gap-2 max-sm:w-full max-sm:[&>*]:flex-1 max-sm:[&_button]:w-full">{children}</div>
    </div>
  );
}
