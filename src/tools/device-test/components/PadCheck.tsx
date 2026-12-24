import { useEffect, useRef, useState } from 'react';
import { Gamepad2 } from 'lucide-react';
import { Button, Select } from '../../../components/ui';
import type { CheckProps } from '../lib/checks';
import { Fact, Verdict } from './bits';

interface Pad { index: number; id: string; b: number[]; a: number[] }
const read = (): Pad[] => [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => !!p && p.connected).map(p => ({ index: p.index, id: p.id.replace(/\s*\((?:STANDARD GAMEPAD )?Vendor:.*$/i, '').replace(/^[\da-f]{4}-[\da-f]{4}-/i, ''), b: p.buttons.map(x => x.value || (x.pressed ? 1 : 0)), a: p.axes.map(x => Math.round(x * 1000) / 1000) }));
/** Buttons in the place where the hand finds them, by their number in the standard layout. */
const SPOTS: Array<[number, number, number, number]> = [[0, 236, 104, 10], [1, 256, 84, 10], [2, 216, 84, 10], [3, 236, 64, 10], [8, 132, 80, 7], [9, 188, 80, 7], [16, 160, 58, 9]];
const DPAD: Array<[number, string]> = [[12, 'M77 58h14v18H77z'], [13, 'M77 92h14v18H77z'], [14, 'M58 77h18v14H58z'], [15, 'M92 77h18v14H92z']];
export default function PadCheck({ t, onMark }: CheckProps) {
  const [pads, setPads] = useState<Pad[]>([]), [at, setAt] = useState(0), used = useRef(new Set<number>()), rest = useRef({ since: 0, off: 0 }), was = useRef(''), p = pads.find(x => x.index === at) ?? pads[0], [drift, setDrift] = useState(0);
  useEffect(() => { let raf = 0; const go = (n: number) => { raf = requestAnimationFrame(go); const now = read(), key = JSON.stringify(now); if (key !== was.current) { was.current = key; setPads(now); now[0]?.b.forEach((v, i) => { if (v > 0.5) used.current.add(i); }); } const a = now[0]?.a.slice(0, 4) ?? [], far = Math.max(0, ...a.map(Math.abs)); if (!a.length || far > 0.3) rest.current = { since: n, off: 0 }; else { rest.current.off = Math.max(rest.current.off, far); if (n - rest.current.since > 1500) setDrift(rest.current.off); } }; raf = requestAnimationFrame(go); return () => cancelAnimationFrame(raf); }, []);
  const name = p?.id ?? ''; useEffect(() => { if (name) onMark(drift < 0.12, drift < 0.12 ? name : t.driftShort); }, [name, drift >= 0.12]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p) return <div className="flex-1 grid place-items-center text-center p-6"><div className="max-w-sm space-y-5"><span className="mx-auto grid place-items-center w-20 h-20 rounded-full bg-acc/15 text-acc-text"><Gamepad2 className="w-9 h-9" aria-hidden="true" /></span><p role="status" className="text-[17px] text-ui-muted text-pretty">{t.padText}</p></div></div>;
  const tint = (i: number) => p.b[i] > 0.1 ? 'fill-acc' : used.current.has(i) ? 'fill-acc/35' : 'fill-ui-fill', stick = (x: number, y: number, ax: number, b: number) => <g><circle cx={x} cy={y} r="24" className="fill-ui-bg" /><circle cx={x + (p.a[ax] ?? 0) * 14} cy={y + (p.a[ax + 1] ?? 0) * 14} r="14" className={tint(b)} /></g>;
  const shake = () => { const g = navigator.getGamepads()[p.index] as (Gamepad & { vibrationActuator?: { playEffect: (k: string, o: object) => Promise<unknown> } }) | null; void g?.vibrationActuator?.playEffect('dual-rumble', { duration: 700, strongMagnitude: 1, weakMagnitude: 0.6 }).catch(() => undefined); };
  return (
    <div className="flex-1 flex flex-col p-4 sm:p-6 gap-5">{pads.length > 1 ? <Select label={t.gamepad} value={String(p.index)} onChange={v => { used.current.clear(); setAt(+v); }} options={pads.map(x => ({ value: String(x.index), label: x.id }))} /> : <p className="text-[17px] font-medium break-words">{p.id}</p>}
      <svg viewBox="0 0 320 220" className="flex-1 w-full max-h-[46vh] stroke-ui-border-strong" strokeWidth="1.5" role="img" aria-label={t.gamepad}>
        {[6, 7].map((b, i) => <g key={b}><rect x={i ? 206 : 56} y="4" width="58" height="12" rx="6" className="fill-ui-fill" /><rect x={i ? 206 : 56} y="4" width={Math.max(0.01, 58 * (p.b[b] ?? 0))} height="12" rx="6" stroke="none" className="fill-acc" /></g>)}<rect x="52" y="22" width="66" height="12" rx="6" className={tint(4)} /><rect x="202" y="22" width="66" height="12" rx="6" className={tint(5)} />
        <path d="M84 40h152c34 0 50 22 60 62 9 38 14 92-14 100-24 7-38-30-58-44-10-7-22-8-64-8s-54 1-64 8c-20 14-34 51-58 44-28-8-23-62-14-100 10-40 26-62 60-62z" className="fill-ui-surface" />{DPAD.map(([b, d]) => <path key={b} d={d} className={tint(b)} />)}{SPOTS.map(([b, x, y, r]) => <circle key={b} cx={x} cy={y} r={r} className={tint(b)} />)}{stick(122, 126, 0, 10)}{stick(198, 126, 2, 11)}</svg>
      <Verdict kind={drift >= 0.12 ? 'warn' : 'good'}>{drift >= 0.12 ? t.drift : t.padGood}</Verdict><dl className="grid sm:grid-cols-2 sm:gap-x-8"><Fact name={t.leftStick}>{(p.a[0] ?? 0).toFixed(2)}, {(p.a[1] ?? 0).toFixed(2)}</Fact><Fact name={t.rightStick}>{(p.a[2] ?? 0).toFixed(2)}, {(p.a[3] ?? 0).toFixed(2)}</Fact></dl><Button className="self-start" onClick={shake}>{t.shake}</Button></div>
  );
}
