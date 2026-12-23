import React, { useEffect, useMemo, useState } from 'react';
import { Select } from '../components/ui';
import { cities, here, plain } from './cities';
/** Picks a time zone by city: yours first, then UTC, then the rest by name. */
export function ZoneSelect({ lang, value, onChange, label, mine, className }: { lang: string; value: string; onChange: (tz: string) => void; label: string; mine: string; className?: string }) {
  const [me, setMe] = useState('UTC'), list = useMemo(() => cities(lang), [lang]); useEffect(() => setMe(here()), []);
  const options = useMemo(() => { const name = (tz: string) => (list.all.get(tz) ?? plain(tz)).name, rest = list.known.filter(c => c.tz !== me && c.tz !== 'UTC').sort((a, b) => a.name.localeCompare(b.name, lang)); return [{ value: me, label: me === 'UTC' ? 'UTC' : mine.replace('{city}', name(me)) }, ...(me === 'UTC' ? [] : [{ value: 'UTC', label: 'UTC' }]), ...(value && value !== me && value !== 'UTC' && !rest.some(c => c.tz === value) ? [{ value, label: name(value) }] : []), ...rest.map(c => ({ value: c.tz, label: c.name }))]; }, [list, me, value, mine, lang]);
  return <Select label={label} value={value} onChange={onChange} options={options} className={className} />;
}
