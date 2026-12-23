import { useCallback, useEffect, useRef, useState } from 'react';
export interface Seen { downs: number; held: boolean; stuck: boolean; twice: number }
export interface Press { key: string; code: string; keyCode: number; location: number; ctrl: boolean; alt: boolean; shift: boolean; meta: boolean; id: number }
export interface Keys { seen: Record<string, Seen>; held: string[]; most: string[]; last: Press | null; past: Press[]; delay: number; rate: number }
const NONE: Keys = { seen: {}, held: [], most: [], last: null, past: [], delay: 0, rate: 0 }, STUCK = 4000, BOUNCE = 40;
/**
 * Listens to the whole page. A key that goes down again less than 40 ms after it went up was not a finger:
 * it is the contact bouncing. Controls reached with Tab keep working, and Escape twice hands the keyboard back.
 */
export function useKeys() {
  const [keys, setKeys] = useState<Keys>(NONE), [on, setOn] = useState(true), down = useRef(new Map<string, number>()), up = useRef(new Map<string, number>()), rep = useRef({ code: '', at: 0, n: 0 }), esc = useRef(0), typed = useRef(false), id = useRef(0);
  useEffect(() => {
    if (!on) return;
    const change = (f: (k: Keys) => Keys) => setKeys(f), mark = (k: Keys, code: string, p: Partial<Seen>): Keys['seen'] => ({ ...k.seen, [code]: { ...(k.seen[code] ?? { downs: 0, held: false, stuck: false, twice: 0 }), ...p } });
    const control = (e: KeyboardEvent) => (e.target as HTMLElement).closest?.('a,button,summary,[role=radio],[role=switch]'), field = (e: KeyboardEvent) => (e.target as HTMLElement).closest?.('input,textarea,select');
    const press = (e: KeyboardEvent) => {
      if (field(e)) return; const code = e.code || e.key, tab = code === 'Tab' || code.startsWith('Shift');
      if (code === 'Escape' && !e.repeat) { if (e.timeStamp - esc.current < 500) { setOn(false); return; } esc.current = e.timeStamp; }
      if (!((control(e) && (tab || code === 'Enter' || code === 'Space')) || (tab && !typed.current) || ((e.ctrlKey || e.metaKey) && /^Key[RTWLNC]$/.test(code)))) e.preventDefault(); if (!tab) typed.current = true;
      if (e.repeat) { const r = rep.current; if (r.code === code) { const gap = Math.round(e.timeStamp - r.at); r.at = e.timeStamp; r.n++; const n = r.n; if (n === 1) change(k => ({ ...k, delay: gap })); else if (n < 12) change(k => ({ ...k, rate: gap })); } return; }
      rep.current = { code, at: e.timeStamp, n: 0 }; const bounced = e.timeStamp - (up.current.get(code) ?? -1e9) < BOUNCE; down.current.set(code, e.timeStamp);
      const p: Press = { key: e.key, code, keyCode: e.keyCode, location: e.location, ctrl: e.ctrlKey, alt: e.altKey, shift: e.shiftKey, meta: e.metaKey, id: ++id.current };
      change(k => { const s = k.seen[code], held = [...k.held.filter(c => c !== code), code]; return { ...k, seen: mark(k, code, { downs: (s?.downs ?? 0) + 1, held: true, stuck: false, twice: (s?.twice ?? 0) + (bounced ? 1 : 0) }), held, most: held.length > k.most.length ? held : k.most, last: p, past: [p, ...k.past].slice(0, 60) }; });
    };
    const lift = (e: KeyboardEvent) => {
      if (field(e)) return; const code = e.code || e.key; if (!control(e)) e.preventDefault(); down.current.delete(code); up.current.set(code, e.timeStamp);
      change(k => { const only = code === 'PrintScreen' && !k.seen[code]; return { ...k, seen: mark(k, code, { held: false, stuck: false, ...(only ? { downs: 1 } : {}) }), held: k.held.filter(c => c !== code && !(code.startsWith('Meta') && !/^(Shift|Control|Alt)/.test(c))) }; });
    };
    const drop = () => { down.current.clear(); change(k => (k.held.length ? { ...k, held: [], seen: Object.fromEntries(Object.entries(k.seen).map(([c, s]) => [c, { ...s, held: false }])) } : k)); };
    const release = () => (document.activeElement as HTMLElement | null)?.matches('a,button,summary,[role=radio],[role=switch]') && (document.activeElement as HTMLElement).blur();
    const tick = setInterval(() => { const now = performance.now(); down.current.forEach((at, code) => { if (now - at > STUCK) change(k => (k.seen[code]?.stuck ? k : { ...k, seen: mark(k, code, { stuck: true }) })); }); }, 500);
    addEventListener('keydown', press); addEventListener('keyup', lift); addEventListener('blur', drop); addEventListener('pointerup', release);
    return () => { removeEventListener('keydown', press); removeEventListener('keyup', lift); removeEventListener('blur', drop); removeEventListener('pointerup', release); clearInterval(tick); drop(); };
  }, [on]);
  const reset = useCallback(() => { down.current.clear(); up.current.clear(); setKeys(NONE); }, []);
  return { keys, on, setOn, reset };
}
