import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, Volume2, VolumeX } from 'lucide-react';
import { Button, CopyButton, Row, Switch, cx, usePersisted } from '../../../components/ui';
import { entries, mixed, pick, type Entry } from '../lib/people';
import { ListBox } from './ListBox';
import type { Shared } from '../ListMixer';

const COLORS = ['#2f7bf6', '#f7b32b', '#e4572e', '#17a398', '#8f5bd8', '#ef6f9e', '#59b947', '#f28123'], INK = ['#fff', '#1d1300', '#fff', '#fff', '#fff', '#2b0713', '#062100', '#1f0e00'], isBool = (v: unknown): v is boolean => typeof v === 'boolean', TAU = Math.PI * 2;
function paint(c: HTMLCanvasElement, list: Entry[], turn: number) {
  const g = c.getContext('2d')!, S = c.width, R = S / 2, all = list.reduce((s, e) => s + e.weight, 0) || 1; g.clearRect(0, 0, S, S); g.save(); g.translate(R, R); g.rotate(turn); let a = -Math.PI / 2;
  list.forEach((e, i) => { const w = (e.weight / all) * TAU, last = i === list.length - 1 && i % COLORS.length === 0 && i > 0 ? 3 : i % COLORS.length; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R - 2, a, a + w); g.closePath(); g.fillStyle = COLORS[last]; g.fill(); const size = Math.min(R * 0.11, w * R * 0.62); if (size > R * 0.018) { g.save(); g.rotate(a + w / 2); g.fillStyle = INK[last]; g.font = `600 ${size}px Inter, system-ui, sans-serif`; g.textAlign = 'right'; g.textBaseline = 'middle'; let s = e.name; const room = R * 0.7; if (g.measureText(s).width > room) { while (s.length > 1 && g.measureText(`${s}…`).width > room) s = s.slice(0, -1); s += '…'; } g.fillText(s, R * 0.93, 0); g.restore(); } a += w; });
  g.restore();
}
export function Wheel({ t, list, setList }: Shared) {
  const [won, setWon] = useState<string[]>([]), [turning, setTurning] = useState(false), [win, setWin] = useState<{ name: string; i: number } | null>(null), [drop, setDrop] = usePersisted('list:drop', false, isBool), [loud, setLoud] = usePersisted('list:loud', true, isBool), [big, setBig] = useState(false), names = useMemo(() => entries(list), [list]), canvas = useRef<HTMLCanvasElement>(null), turn = useRef(0), frame = useRef(0), stage = useRef<HTMLDivElement>(null), audio = useRef<AudioContext | null>(null), shown = names.slice(0, 500);
  useEffect(() => { if (canvas.current) paint(canvas.current, shown, turn.current); }, [names]);
  useEffect(() => { const f = () => setBig(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => { document.removeEventListener('fullscreenchange', f); cancelAnimationFrame(frame.current); void audio.current?.close(); }; }, []);
  const tick = (freq: number, long = 0.025) => { const a = audio.current; if (!loud || !a) return; const o = a.createOscillator(), g = a.createGain(); o.type = 'triangle'; o.frequency.value = freq; g.gain.setValueAtTime(0.12, a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + long); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + long); };
  const remove = (i: number) => setList(names.filter((_, k) => k !== i).map(e => (e.weight > 1 ? `${e.name} x${e.weight}` : e.name)).join('\n'));
  const spin = () => {
    if (turning || names.length < 2) return; const from = names; setWin(null); if (loud) { audio.current ??= new AudioContext(); void audio.current.resume(); }
    const i = pick(from), all = from.reduce((s, e) => s + e.weight, 0), before = from.slice(0, i).reduce((s, e) => s + e.weight, 0), aim = ((before + from[i].weight * (0.12 + Math.random() * 0.76)) / all) * TAU, start = turn.current % TAU, still = matchMedia('(prefers-reduced-motion: reduce)').matches, end = start + ((TAU - aim - start) % TAU + TAU) % TAU + (still ? 0 : TAU * 6), time = still ? 1 : 5200, t0 = performance.now(); let slot = -1; setTurning(true);
    const step = (now: number) => { const k = Math.min(1, (now - t0) / time), ease = 1 - (1 - k) ** 4; turn.current = start + (end - start) * ease; if (canvas.current) paint(canvas.current, shown, turn.current); const at = Math.floor((((TAU - (turn.current % TAU)) % TAU) / TAU) * Math.min(all, 60)); if (at !== slot) { slot = at; tick(900); } if (k < 1) { frame.current = requestAnimationFrame(step); return; } setTurning(false); setWin({ name: from[i].name, i }); setWon(w => [from[i].name, ...w]); [523, 659, 784].forEach((f, n) => window.setTimeout(() => tick(f, 0.5), n * 110)); };
    frame.current = requestAnimationFrame(step);
  };
  const again = () => { if (win && drop) remove(win.i); setWin(null); };
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_21rem] gap-5 items-start">
      <div ref={stage} className={cx('rounded-ui-xl bg-ui-surface shadow-ui-card p-4 sm:p-8 flex flex-col items-center', big && 'justify-center rounded-none!')}>
        <div className={cx('relative w-full', big ? 'max-w-[min(86vh,92vw)]' : 'max-w-[34rem]')}>
          <svg viewBox="0 0 24 20" className="absolute left-1/2 -translate-x-1/2 -top-1.5 w-8 z-10 fill-ui-text drop-shadow" aria-hidden="true"><path d="M12 20 1.500 3.500A2.300 2.300 0 0 1 3.500 0h17a2.300 2.300 0 0 1 2 3.500Z" /></svg>
          {names.length > 0 ? <canvas ref={canvas} width={1000} height={1000} className="w-full aspect-square" role="img" aria-label={names.slice(0, 50).map(e => e.name).join(', ')} /> : <div className="aspect-square rounded-full border-2 border-dashed border-ui-border grid place-items-center text-ui-muted text-center p-16">{t.wheelEmpty}</div>}
          {names.length > 0 && <button type="button" onClick={spin} disabled={turning || names.length < 2} className="ui-focus absolute inset-0 m-auto w-[22%] h-[22%] rounded-full bg-ui-surface text-ui-text shadow-ui-pop font-semibold text-[clamp(.95rem,3vw,1.35rem)] cursor-pointer active:scale-95 transition disabled:cursor-default">{t.spin}</button>}
          {win && <div role="status" className="absolute inset-0 grid place-items-center p-4"><div className="rounded-[2rem] bg-ui-surface shadow-ui-pop px-7 py-8 text-center max-w-full"><p className="text-ui-muted">{t.winner}</p><p className="mt-1 text-[clamp(2rem,7vw,3.75rem)] leading-tight font-bold tracking-[-0.035em] break-words">{win.name}</p><div className="mt-6 flex flex-wrap justify-center gap-2"><Button variant="primary" onClick={() => { const i = win.i; if (drop) remove(i); setWin(null); if (!drop) window.setTimeout(spin, 30); }}>{drop ? t.next : t.spinAgain}</Button>{!drop && <Button variant="secondary" onClick={() => { remove(win.i); setWin(null); }}>{t.takeOut}</Button>}</div></div></div>}
        </div>
        <div className="mt-5 flex gap-2"><Button size="icon" variant="ghost" icon={loud ? <Volume2 /> : <VolumeX />} aria-label={t.noise} aria-pressed={loud} onClick={() => setLoud(!loud)} /><Button size="icon" variant="ghost" icon={big ? <Minimize2 /> : <Maximize2 />} aria-label={t.full} onClick={() => void (big ? document.exitFullscreen() : stage.current?.requestFullscreen())} /></div>
      </div>
      <div className="space-y-4"><ListBox rows={9} value={list} onChange={v => { again(); setList(v); }} label={t.whoIsIn} hint={t.namesHint} count={names.length ? String(names.length) : ''} ui={t.ui} /><section className="rounded-ui-xl bg-ui-surface shadow-ui-card overflow-hidden"><Row label={t.takeOutAlways}><Switch label={t.takeOutAlways} checked={drop} onChange={setDrop} /></Row><div className="px-4 pb-4"><Button fill variant="secondary" disabled={names.length < 2 || turning} onClick={() => setList(mixed(names).map(e => (e.weight > 1 ? `${e.name} x${e.weight}` : e.name)).join('\n'))}>{t.o_random}</Button></div></section><p className="text-[13px] text-ui-muted px-2">{t.chances}</p>
        {won.length > 0 && <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5"><div className="flex items-center justify-between gap-2 mb-2"><h2 className="font-semibold">{t.winners}</h2><CopyButton size="sm" variant="ghost" text={[...won].reverse().join('\n')} label={t.ui.copy} /></div><ol className="max-h-56 overflow-auto">{won.map((x, i) => <li key={won.length - i} className="flex gap-3 py-2 border-t border-ui-border first:border-0"><span className="text-ui-muted tabular-nums w-6">{won.length - i}</span><span className="break-words min-w-0">{x}</span></li>)}</ol><Button variant="ghost" size="sm" onClick={() => setWon([])}>{t.ui.clear}</Button></section>}</div>
    </div>
  );
}
