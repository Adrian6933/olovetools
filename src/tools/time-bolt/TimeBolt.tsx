import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Segmented, Select, Toaster, usePersisted } from '../../components/ui';
import { CitySearch } from './components/CitySearch';
import { Meeting } from './components/Meeting';
import { Row } from './components/Row';
import { cities, here, plain, valid } from '../../lib/cities';
import { bestHour, cellsOf, dayOf, gap, pack, unpack } from './lib/plan';
import { instantFrom, nextTransition, zoneParts, type Transition } from './lib/time';

const KEY = 'time:cities', two = (n: number) => String(n).padStart(2, '0'), FIELD = 'ui-focus h-11 rounded-ui-sm bg-ui-fill px-3.5 text-[17px] tabular-nums min-w-0';
const stored = (): string[] => { for (const k of [KEY, 'time-bolt-zones-v1']) try { const v = JSON.parse(localStorage.getItem(k) ?? 'null') as unknown; if (Array.isArray(v)) { const z = v.map(x => (typeof x === 'string' ? x : (x as { tz?: string })?.tz ?? '')).filter(x => x && valid(x)); if (z.length) return z; } } catch { /* nothing saved */ } return []; };
export default function TimeBolt({ lang, t }: ToolProps) {
  const ui = t.ui, list = useMemo(() => cities(lang), [lang]), [zones, setZones] = useState<string[]>([]), [base, setBase] = useState(''), [now, setNow] = useState(0), [picked, setPicked] = useState<number | null>(null), [name, setName] = useState(''), [length, setLength] = useState('60'), [invited, setInvited] = useState(false), [missing, setMissing] = useState(false), [changes, setChanges] = useState<Record<string, Transition | null>>({});
  const [clock, setClock] = usePersisted<'24' | '12'>('time:clock', '24', v => v === '24' || v === '12'), h12 = clock === '12';
  useEffect(() => {
    const me = here(), shared = unpack(location.hash), mine = stored(); let z = mine.length ? mine : [me, ...['America/New_York', 'Europe/London', 'Asia/Tokyo'].filter(x => x !== me)];
    if (shared) { z = [...new Set([me, ...shared.zones.filter(valid)])]; setPicked(shared.at); setName(shared.name); setInvited(true); }
    setZones(z); setBase(z[0]); if (!localStorage.getItem('time:clock') && new Intl.DateTimeFormat(navigator.language, { hour: 'numeric' }).resolvedOptions().hour12) setClock('12');
    setNow(Date.now()); const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id);
  }, [setClock]);
  const save = useCallback((z: string[]) => { setZones(z); try { localStorage.setItem(KEY, JSON.stringify(z)); } catch { /* private mode */ } }, []);
  const live = picked === null, at = picked ?? now, day = useMemo(() => (base ? dayOf(base, at) : { start: 0, hours: 24 }), [base, Math.floor(at / 6e4)]), rows = useMemo(() => (day.start ? zones.map(z => cellsOf(z, day)) : []), [zones, day.start, day.hours]);
  useEffect(() => { const todo = zones.filter(z => !(z in changes)); if (!todo.length) return; const id = setTimeout(() => setChanges(c => ({ ...c, [todo[0]]: nextTransition(todo[0], new Date(), 30) })), 60); return () => clearTimeout(id); }, [zones, changes]);
  const fmt = useMemo(() => { const made = new Map<string, Intl.DateTimeFormat>(); return (tz: string, o: Intl.DateTimeFormatOptions, k: string, x: number) => { const id = `${tz}${k}`; let f = made.get(id); if (!f) made.set(id, (f = new Intl.DateTimeFormat(lang, { timeZone: tz, ...o }))); return f.format(x); }; }, [lang]);
  const clockOf = (tz: string, x = at) => { const p = zoneParts(tz, new Date(x)); return h12 ? `${p.hour % 12 || 12}:${two(p.minute)} ${p.hour < 12 ? 'AM' : 'PM'}` : `${two(p.hour)}:${two(p.minute)}`; }, dateOf = (tz: string, x = at) => fmt(tz, { weekday: 'short', day: 'numeric', month: 'short' }, 'd', x), city = (tz: string) => list.all.get(tz) ?? plain(tz);
  if (!now || !base) return <div className="min-h-[46rem]" aria-busy="true" />;
  const p = zoneParts(base, new Date(at)), pick = (x: number) => { setPicked(x); setMissing(false); };
  const typed = (date: string, time: string) => { const [y, mo, d] = date.split('-').map(Number), [h, m] = time.split(':').map(Number); if (!y || y < 1900 || !mo || !d || Number.isNaN(h) || Number.isNaN(m)) return; const x = instantFrom(base, y, mo, d, h, m), q = zoneParts(base, new Date(x)); setPicked(x); setMissing(q.hour !== h || q.minute !== m); };
  const away = picked === null ? 0 : picked - now, rel = (() => { const m = Math.round(away / 6e4), f = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }); return Math.abs(m) < 60 ? f.format(m, 'minute') : Math.abs(m) < 2880 ? f.format(Math.round(m / 60), 'hour') : f.format(Math.round(m / 1440), 'day'); })();
  const lines = zones.map(z => `${city(z).name}: ${clockOf(z)}, ${dateOf(z)}`), link = () => `${location.origin}${location.pathname}${pack({ at, zones, name })}`, best = (() => { const x = bestHour(rows, day); if (x === null || x >= now) return x; const d = dayOf(base, Math.max(now, day.start) + 864e5); return bestHour(zones.map(z => cellsOf(z, d)), d); })();
  return (
    <div className="space-y-7">
      <Toaster closeLabel={ui.close} />
      <section className="flex flex-wrap items-end gap-x-10 gap-y-5">
        <div className="me-auto min-w-0"><p className="text-[17px] text-ui-muted" role="status">{invited && name ? <span className="text-ui-text font-semibold">{name}. </span> : null}{live ? t.nowIn.replace('{city}', city(base).name) : `${city(base).name}, ${rel}`}</p><p className="text-[clamp(3.6rem,13vw,8rem)] leading-[1.02] font-semibold tracking-[-0.045em] tabular-nums whitespace-nowrap">{h12 ? p.hour % 12 || 12 : two(p.hour)}:{two(p.minute)}<span className="text-[0.32em] font-medium text-ui-muted tracking-normal ms-2">{h12 ? (p.hour < 12 ? 'AM' : 'PM') : live ? two(p.second) : ''}</span></p><p className="text-lg text-ui-muted first-letter:uppercase">{fmt(base, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, 'l', at)}</p></div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-3 w-full sm:w-[23rem]">
          <label className="grid gap-1.5 text-[13px] text-ui-muted min-w-0">{t.time}<input type="time" className={`${FIELD} text-ui-text`} value={`${two(p.hour)}:${two(p.minute)}`} onChange={e => typed(`${p.year}-${two(p.month)}-${two(p.day)}`, e.target.value)} /></label>
          <label className="grid gap-1.5 text-[13px] text-ui-muted min-w-0">{t.date}<input type="date" className={`${FIELD} text-ui-text`} value={`${p.year}-${two(p.month)}-${two(p.day)}`} onChange={e => typed(e.target.value, `${two(p.hour)}:${two(p.minute)}`)} /></label>
          <span className="grid gap-1.5 text-[13px] text-ui-muted min-w-0 col-span-2">{t.where}<Select label={t.where} value={base} onChange={setBase} className="[&_select]:min-h-11 [&_select]:text-[17px]" options={zones.map(value => ({ value, label: city(value).name }))} /></span>
          <Button variant="secondary" disabled={live} onClick={() => { setPicked(null); setMissing(false); setInvited(false); if (location.hash.includes('t=')) history.replaceState(null, '', location.pathname); }}>{t.now}</Button>
          <Button variant="primary" icon={<Sparkles />} disabled={zones.length < 2 || best === null} onClick={() => best !== null && pick(best)}>{t.best}</Button>
        </div>
      </section>
      {missing && <p role="alert" className="rounded-ui-lg bg-ui-surface shadow-ui-card px-5 py-3.5 text-[15px] text-ui-warning">{t.missingHour.replace('{city}', city(base).name)}</p>}
      <section className="rounded-[1.75rem] bg-ui-surface shadow-ui-card px-5 sm:px-7 py-2"><ul className="divide-y divide-ui-border">{zones.map((z, i) => { const c = changes[z], q = zoneParts(z, new Date(at)); return rows[i] && <Row key={z} city={city(z)} base={z === base} diff={z === base ? '' : gap(base, z, at) || t.same} time={clockOf(z)} date={dateOf(z)} night={q.hour < 7 || q.hour >= 21} cells={rows[i]} day={day} at={at} live={live} h12={h12} onAt={pick} onBase={() => setBase(z)} onRemove={zones.length > 1 ? () => { const left = zones.filter(x => x !== z); save(left); if (z === base) setBase(left[0]); } : undefined} removeLabel={ui.remove} baseLabel={t.setBase} note={c ? t.change.replace('{date}', dateOf(z, c.at)).replace('{diff}', `${c.afterMinutes > c.beforeMinutes ? '+' : '−'}${Math.abs(c.afterMinutes - c.beforeMinutes) / 60} h`) : undefined} />; })}</ul>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 py-4 border-t border-ui-border text-[13px] text-ui-muted">{(['work', 'edge', 'night'] as const).map(k => <span key={k} className="inline-flex items-center gap-2"><span className={`w-3.5 h-3.5 rounded-[4px] ${k === 'work' ? 'bg-acc' : k === 'edge' ? 'bg-acc/25' : 'bg-ui-fill'}`} />{t[`part_${k}`]}</span>)}<span className="ms-auto"><Segmented label={t.format} value={clock} onChange={setClock} options={[{ value: '24', label: '24 h' }, { value: '12', label: '12 h' }]} /></span></div>
      </section>
      <CitySearch list={list} clock={tz => clockOf(tz)} label={t.add} none={t.noCity} onPick={tz => !zones.includes(tz) && save([...zones, tz])} />
      <Meeting t={t} name={name} setName={setName} at={Math.floor(at / 6e4) * 6e4} lines={lines} link={link} length={length} setLength={setLength} />
    </div>
  );
}
