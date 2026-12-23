import React, { useEffect, useState } from 'react';
import { CopyButton, Button, cx } from '../../../components/ui';
import { endings, isFree, type Free } from '../lib/registry';
import type { View } from '../WhoisBolt';

const LOOK: Record<Free, string> = { busy: 'text-ui-muted animate-pulse', taken: 'text-ui-muted', free: 'text-ui-success font-medium', maybe: 'text-ui-warning', unknown: 'text-ui-muted' };
export function Find({ lang, t, name, round, openDomain }: View) {
  const [state, setState] = useState<Record<string, Free>>({}), list = endings(lang);
  useEffect(() => {
    if (!name) return; const stop = new AbortController(), queue = [...list]; setState(Object.fromEntries(list.map(x => [x, 'busy' as Free])));
    const work = async () => { for (let x = queue.shift(); x; x = queue.shift()) { const r = await isFree(`${name}.${x}`, stop.signal), end = x; if (stop.signal.aborted) return; setState(s => ({ ...s, [end]: r })); } };
    for (let i = 0; i < 5; i++) void work(); return () => stop.abort();
  }, [name, round, lang]);
  const free = list.filter(x => state[x] === 'free');
  return (
    <div className="space-y-5">
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-10 rounded-ui-xl bg-ui-surface shadow-ui-card px-6 sm:px-8 py-4" aria-live="polite">{list.map(x => { const s = state[x] ?? 'busy'; return <li key={x} className="flex items-center gap-3 min-h-14 border-b border-ui-border"><span className={cx('min-w-0 flex-1 truncate text-lg', s === 'taken' && 'text-ui-muted')}>{name}<b className={cx('font-semibold', s !== 'taken' && 'text-ui-text')}>.{x}</b></span><span className={LOOK[s]}>{t[`free_${s}`]}</span>{s === 'taken' && <Button size="sm" variant="ghost" className="-me-3" onClick={() => openDomain(`${name}.${x}`)}>{t.whose}</Button>}{s === 'free' && <CopyButton size="icon-sm" variant="ghost" text={`${name}.${x}`} className="-me-2" />}</li>; })}</ul>
      <div className="flex flex-wrap items-center gap-4 px-2"><p className="text-[13px] text-ui-muted flex-1 min-w-60">{t.freeNote}</p>{free.length > 1 && <CopyButton variant="secondary" text={free.map(x => `${name}.${x}`).join('\n')} label={t.copyFree} />}</div>
    </div>
  );
}
