import React, { memo } from 'react';
import { cx } from '../../../components/ui';
import { nameOf, type Board } from '../lib/board';
import type { Seen } from '../lib/useKeys';

const Cap = memo(function Cap({ name, state, style }: { name: string; state: string; style: React.CSSProperties }) {
  return <div style={style} className="absolute p-[0.14%]"><span className={cx('flex items-center justify-center w-full h-full rounded-[0.5em] transition-[transform,background-color] duration-100 truncate text-[clamp(8px,1.02vw,15px)] font-medium',
    state === 'held' ? 'bg-acc text-acc-ink translate-y-[6%]' : state === 'bad' ? 'bg-red-500 text-white shadow-[0_0.18em_0_#991b1b]' : state === 'ok' ? 'bg-acc/22 text-acc-text shadow-[0_0.18em_0_color-mix(in_srgb,var(--ui-accent)_35%,transparent)]' : 'bg-ui-fill text-ui-muted shadow-[0_0.18em_0_var(--color-ui-line)]')}>{name}</span></div>;
});
export function Keyboard({ b, seen, labels, mac, label }: { b: Board; seen: Record<string, Seen>; labels: Record<string, string>; mac: boolean; label: string }) {
  return <div role="img" aria-label={label} dir="ltr" className="overflow-x-auto no-scrollbar rounded-[2rem] bg-ui-surface shadow-ui-card p-3 sm:p-5"><div className="relative min-w-[44rem]" style={{ aspectRatio: `${b.width} / ${b.height}` }}>{b.keys.map(k => { const s = seen[k.code]; return <Cap key={k.code} name={nameOf(k, labels, mac)} state={s?.held && !s.stuck ? 'held' : s?.stuck || s?.twice ? 'bad' : s?.downs ? 'ok' : ''} style={{ left: `${(k.x / b.width) * 100}%`, top: `${(k.y / b.height) * 100}%`, width: `${(k.w / b.width) * 100}%`, height: `${100 / b.height}%` }} />; })}</div></div>;
}
