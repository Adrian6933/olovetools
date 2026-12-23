import { useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, ColorInput, Dial, cx } from '../../../components/ui';
import { parseColor, toHex } from '../lib/color';
import { gradientCss } from '../lib/css';
import type { Gradient, Stop } from '../types';

/** The colours of a gradient on a bar: click to add one, drag to move it. */
export default function Stops({ t, g, onChange }: { t: ToolProps['t']; g: Gradient; onChange: (s: Stop[]) => void }) {
  const [pick, setPick] = useState(0), bar = useRef<HTMLDivElement>(null), i = Math.min(pick, g.stops.length - 1), s = g.stops[i], put = (p: Partial<Stop>, n = i) => onChange(g.stops.map((x, j) => j === n ? { ...x, ...p } : x));
  const where = (x: number) => { const r = bar.current!.getBoundingClientRect(); return Math.round(Math.max(0, Math.min(100, ((x - r.left) / r.width) * 100))); };
  const add = (at: number) => { if (g.stops.length >= 10) return; const q = [...g.stops].sort((a, b) => a.at - b.at), b = q.find(x => x.at >= at) ?? q[q.length - 1], a = [...q].reverse().find(x => x.at <= at) ?? q[0], k = b.at === a.at ? 0 : (at - a.at) / (b.at - a.at), [ca, cb] = [parseColor(a.color)!, parseColor(b.color)!], m = (x: number, y: number) => x + (y - x) * k; setPick(g.stops.length); onChange([...g.stops, { color: toHex({ r: m(ca.r, cb.r), g: m(ca.g, cb.g), b: m(ca.b, cb.b), a: 1 }), alpha: m(a.alpha, b.alpha), at }]); };
  const drag = (n: number) => (e: React.PointerEvent) => { e.stopPropagation(); setPick(n); const el = e.currentTarget as HTMLElement; el.setPointerCapture(e.pointerId); const move = (q: PointerEvent) => put({ at: where(q.clientX) }, n), end = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', end); }; el.addEventListener('pointermove', move); el.addEventListener('pointerup', end); };
  const keys = (n: number) => (e: React.KeyboardEvent) => { const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (by) { e.preventDefault(); put({ at: Math.max(0, Math.min(100, g.stops[n].at + by * (e.shiftKey ? 10 : 1))) }, n); } else if ((e.key === 'Delete' || e.key === 'Backspace') && g.stops.length > 2) { e.preventDefault(); onChange(g.stops.filter((_, j) => j !== n)); setPick(0); } };
  return (
    <div className="space-y-4">
      <div ref={bar} onPointerDown={e => add(where(e.clientX))} className="relative h-9 mx-2 rounded-full ring-1 ring-ui-border cursor-copy touch-none" style={{ background: `${gradientCss({ ...g, kind: 'linear', angle: 90, repeat: false }, 'hex')},repeating-conic-gradient(#8885 0 25%,#fff 0 50%) 0 0/12px 12px` }}>
        {g.stops.map((x, n) => <button key={n} type="button" role="slider" aria-label={`${t.ui.color} ${n + 1}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={x.at} onFocus={() => setPick(n)} onKeyDown={keys(n)} onPointerDown={drag(n)} className={cx('ui-focus absolute top-1/2 w-6 h-6 -ml-3 -mt-3 rounded-full cursor-grab active:cursor-grabbing touch-none ring-[3px] ring-white shadow-[0_1px_5px_#0008]', n === i && 'outline-2 outline-offset-4 outline-[var(--ui-accent)] outline-solid')} style={{ left: `${x.at}%`, background: x.color }} />)}
      </div>
      <div className="flex items-center gap-2"><ColorInput label={`${t.ui.color} ${i + 1}`} value={s.color} onChange={color => put({ color })} className="flex-1" /><Button size="icon" variant="ghost" icon={<Plus />} aria-label={t.addColor} title={t.addColor} disabled={g.stops.length >= 10} onClick={() => { const q = [...g.stops].sort((a, b) => a.at - b.at); let best = 0, at = 50; for (let n = 1; n < q.length; n++) if (q[n].at - q[n - 1].at > best) { best = q[n].at - q[n - 1].at; at = Math.round((q[n].at + q[n - 1].at) / 2); } add(at); }} /><Button size="icon" variant="ghost" icon={<Trash2 />} aria-label={t.dropColor} title={t.dropColor} disabled={g.stops.length < 3} onClick={() => { onChange(g.stops.filter((_, j) => j !== i)); setPick(0); }} /></div>
      <Dial label={t.opacity} show={`${Math.round(s.alpha * 100)} %`} min={0} max={1} step={0.01} value={s.alpha} onChange={alpha => put({ alpha })} />
    </div>
  );
}
