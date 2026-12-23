import React, { useRef, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { cx } from '../../../components/ui';
import { search, type City } from '../../../lib/cities';

export function CitySearch({ list, clock, onPick, label, none }: { list: { known: City[]; all: Map<string, City> }; clock: (tz: string) => string; onPick: (tz: string) => void; label: string; none: string }) {
  const [q, setQ] = useState(''), [open, setOpen] = useState(false), [on, setOn] = useState(0), box = useRef<HTMLDivElement>(null), found = open ? search(list, q) : [], pick = (c: City) => { onPick(c.tz); setQ(''); setOpen(false); };
  const keys = (e: React.KeyboardEvent) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); setOn(i => (i + (e.key === 'ArrowDown' ? 1 : found.length - 1)) % Math.max(1, found.length)); } else if (e.key === 'Enter' && found[on]) { e.preventDefault(); pick(found[on]); } else if (e.key === 'Escape') setOpen(false); };
  return (
    <div ref={box} className="relative" onBlur={e => { if (!box.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <Search className="absolute start-4 top-4 w-5 h-5 text-ui-muted pointer-events-none" />
      <input role="combobox" aria-expanded={open} aria-controls="tb-cities" aria-activedescendant={found[on] ? `tb-city-${on}` : undefined} aria-label={label} placeholder={label} value={q} autoComplete="off" onFocus={() => setOpen(true)} onChange={e => { setQ(e.target.value); setOn(0); setOpen(true); }} onKeyDown={keys} className="ui-focus w-full h-13 rounded-full bg-ui-surface shadow-ui-card ps-12 pe-5 text-[17px] placeholder:text-ui-muted" />
      {open && <ul id="tb-cities" role="listbox" className="absolute z-30 inset-x-0 top-full mt-2 rounded-ui-xl bg-ui-raised shadow-ui-pop p-2 max-h-96 overflow-auto">{found.length ? found.map((c, i) => <li key={c.tz} id={`tb-city-${i}`} role="option" aria-selected={i === on} tabIndex={-1} onPointerEnter={() => setOn(i)} onPointerDown={e => e.preventDefault()} onClick={() => pick(c)} className={cx('flex items-center gap-3 px-3 min-h-11 rounded-ui-sm cursor-pointer', i === on && 'bg-ui-fill')}><Plus className="w-4 h-4 text-acc-text shrink-0" /><span className="truncate">{c.name}</span><span className="text-sm text-ui-muted truncate flex-1">{c.country}</span><span className="tabular-nums text-ui-muted">{clock(c.tz)}</span></li>) : <li className="px-3 py-3 text-ui-muted">{none}</li>}</ul>}
    </div>
  );
}
