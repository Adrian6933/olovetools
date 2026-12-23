import { useCallback, useEffect, useRef, useState } from 'react';

/** useState remembered in this browser. `valid` guards against old or broken data. */
export function usePersisted<T>(key: string, initial: T, valid?: (v: unknown) => boolean): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = useState<T>(initial);
  const loaded = useRef(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`olove:${key}`);
      if (raw) {
        const v = JSON.parse(raw);
        const merged = v && typeof v === 'object' && !Array.isArray(v) && initial && typeof initial === 'object' ? { ...initial, ...v } : v;
        if (typeof merged === typeof initial && (!valid || valid(merged))) setValue(merged as T);
      }
    } catch { /* storage blocked or corrupted: start from defaults */ }
    loaded.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    if (!loaded.current) return;
    const id = setTimeout(() => { try { localStorage.setItem(`olove:${key}`, JSON.stringify(value)); } catch { /* full or blocked */ } }, 200);
    return () => clearTimeout(id);
  }, [key, value]);
  return [value, setValue];
}

/**
 * Mode of the tool taken from the URL hash (#record, #trim…), so the site's own
 * menu, bookmarks and the back button all open the right mode.
 */
export function useHashMode<T extends string>(modes: readonly T[], initial: T): [T, (m: T) => void] {
  const [mode, setMode] = useState<T>(initial);
  useEffect(() => {
    const read = () => {
      const h = location.hash.slice(1) as T;
      if (modes.includes(h)) {
        setMode(h);
        if (window.scrollY > 400) window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const change = useCallback((m: T) => {
    setMode(m);
    history.replaceState(null, '', `${location.pathname}${location.search}#${m}`);
    window.dispatchEvent(new CustomEvent('site:mode', { detail: m }));
  }, []);
  return [mode, change];
}

/** Keys like "mod+z", "shift+mod+z", "space", "delete". Ignored while typing unless `inFields`. */
export function useShortcuts(map: Record<string, (e: KeyboardEvent) => void>, inFields: string[] = []) {
  const ref = useRef(map);
  ref.current = map;
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = !!el?.closest('input:not([type=range]):not([type=checkbox]), textarea, select, [contenteditable=true]');
      const key = e.key === ' ' ? 'space' : e.key.toLowerCase();
      const combo = [e.shiftKey && (key.length > 1 || e.ctrlKey || e.metaKey) ? 'shift' : '', e.ctrlKey || e.metaKey ? 'mod' : '', e.altKey ? 'alt' : '', key].filter(Boolean).join('+');
      const fn = ref.current[combo];
      if (!fn || (typing && !inFields.includes(combo))) return;
      if (key === 'space' && el?.closest('button, a, summary')) return;
      e.preventDefault();
      fn(e);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/** Undo / redo over an immutable value. Changes closer than `merge` ms become one step. */
export function useUndo<T>(initial: T, merge = 400, limit = 100) {
  const [state, set] = useState({ past: [] as T[], now: initial, next: [] as T[] });
  const last = useRef(0);
  const push = useCallback((v: T | ((p: T) => T)) => {
    set(s => {
      const now = typeof v === 'function' ? (v as (p: T) => T)(s.now) : v;
      if (Object.is(now, s.now)) return s;
      const t = Date.now();
      const joined = t - last.current < merge && s.past.length > 0;
      last.current = t;
      return { past: joined ? s.past : [...s.past.slice(-limit), s.now], now, next: [] };
    });
  }, [merge, limit]);
  const undo = useCallback(() => { last.current = 0; set(s => (s.past.length ? { past: s.past.slice(0, -1), now: s.past[s.past.length - 1], next: [s.now, ...s.next] } : s)); }, []);
  const redo = useCallback(() => { last.current = 0; set(s => (s.next.length ? { past: [...s.past, s.now], now: s.next[0], next: s.next.slice(1) } : s)); }, []);
  const reset = useCallback((v: T) => { last.current = 0; set({ past: [], now: v, next: [] }); }, []);
  return { value: state.now, set: push, undo, redo, reset, canUndo: state.past.length > 0, canRedo: state.next.length > 0 };
}

export function useDebounced<T>(value: T, ms = 150): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}
