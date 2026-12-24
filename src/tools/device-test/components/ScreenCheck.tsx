import { useEffect, useRef, useState } from 'react';
import { Button } from '../../../components/ui';
import type { CheckProps } from '../lib/checks';
import { PATTERNS, paint, type Pattern } from '../lib/patterns';
import { Question } from './bits';

function Full({ t, from, onClose }: { t: CheckProps['t']; from: number; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), [i, setI] = useState(from), [hint, setHint] = useState(true), p = PATTERNS[i], close = useRef(onClose); close.current = onClose;
  useEffect(() => { const el = box.current!; let was = false; el.focus(); void el.requestFullscreen?.().catch(() => undefined); const change = () => { if (document.fullscreenElement === el) was = true; else if (was) close.current(); }; document.addEventListener('fullscreenchange', change); const id = setTimeout(() => setHint(false), 3500), over = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'; return () => { clearTimeout(id); document.removeEventListener('fullscreenchange', change); document.documentElement.style.overflow = over; if (document.fullscreenElement === el) void document.exitFullscreen().catch(() => undefined); }; }, []);
  useEffect(() => { const c = canvas.current!; let raf = 0; const draw = (at = 0) => { const d = devicePixelRatio || 1, w = Math.round(innerWidth * d), h = Math.round(innerHeight * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } paint(c.getContext('2d')!, w, h, p, at, d); if (p === 'motion') raf = requestAnimationFrame(draw); }; draw(); const again = () => draw(); addEventListener('resize', again); return () => { cancelAnimationFrame(raf); removeEventListener('resize', again); }; }, [p]);
  const move = (by: number) => { if (i + by >= PATTERNS.length) onClose(); else setI(Math.max(0, i + by)); };
  return <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t[`p_${p}`]} onClick={() => move(1)} onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } else if (/^(ArrowRight| |Enter)$/.test(e.key)) { e.preventDefault(); move(1); } else if (e.key === 'ArrowLeft') move(-1); }} className="fixed inset-0 z-[100] bg-black outline-none cursor-none"><canvas ref={canvas} className="block w-screen h-dvh" />{hint && <p className="absolute left-1/2 -translate-x-1/2 bottom-8 rounded-full bg-black/75 text-white text-[15px] px-5 py-2.5 text-center">{t.screenKeys}</p>}</div>;
}
const LOOK: Record<Pattern, string> = { white: '#fff', black: '#000', red: '#f00', green: '#0f0', blue: '#00f', grey: '#808080', ramp: 'linear-gradient(90deg,#000,#fff)', steps: 'linear-gradient(90deg,#000 0 12%,#0a0a0a 12% 24%,#1c1c1c 24% 36%,#333 36% 50%,#ccc 50% 64%,#e6e6e6 64% 76%,#f5f5f5 76% 88%,#fff 88%)', lines: 'repeating-linear-gradient(90deg,#fff 0 2px,#000 2px 4px)', motion: 'linear-gradient(90deg,#333 0 40%,#fff 40% 52%,#333 52%)' };
export default function ScreenCheck({ t, onMark }: CheckProps) {
  const [open, setOpen] = useState<number | null>(null), [seen, setSeen] = useState(false), [rate, setRate] = useState(0), [size, setSize] = useState('');
  useEffect(() => { const ds: number[] = []; let raf = 0, last = 0; const go = (n: number) => { if (last) ds.push(n - last); last = n; if (ds.length < 90) raf = requestAnimationFrame(go); else { ds.sort((a, b) => a - b); setRate(Math.round(1000 / ds[45])); } }; raf = requestAnimationFrame(go); setSize(`${Math.round(screen.width * devicePixelRatio)} × ${Math.round(screen.height * devicePixelRatio)}`); return () => cancelAnimationFrame(raf); }, []);
  return (
    <div className="flex-1 flex flex-col p-4 sm:p-6 gap-6">
      <p className="text-[17px] text-ui-muted text-pretty max-w-xl">{t.screenText}</p>
      <div className="flex-1 content-center grid grid-cols-3 sm:grid-cols-5 gap-3">{PATTERNS.map((p, i) => <button key={p} type="button" onClick={() => setOpen(i)} className="ui-focus group self-start text-start rounded-ui cursor-pointer"><span className="block aspect-video rounded-ui ring-1 ring-ui-border-strong transition-transform group-hover:scale-[1.03]" style={{ background: LOOK[p] }} /><span className="block text-[13px] text-ui-muted mt-1.5">{t[`p_${p}`]}</span></button>)}</div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3"><Button variant="primary" onClick={() => setOpen(0)}>{t.screenAll}</Button><p className="text-[15px] tabular-nums text-ui-muted">{size}{rate ? `, ${rate} Hz` : ''}</p></div>
      {seen && <Question text={t.screenAsk} yes={t.screenYes} no={t.screenNo} onYes={() => onMark(true, rate ? `${size}, ${rate} Hz` : size)} onNo={() => onMark(false, '')} />}
      {open !== null && <Full t={t} from={open} onClose={() => { setOpen(null); setSeen(true); }} />}
    </div>
  );
}
