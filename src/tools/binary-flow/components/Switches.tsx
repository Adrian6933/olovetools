import React from 'react';
import { cx } from '../../../components/ui';

/** Bits as switches. Eight to a row, each with what it is worth. */
export function Switches({ bits, onFlip, label, worth = true, tone }: { bits: string; onFlip?: (i: number) => void; label: string; worth?: boolean; tone?: (i: number) => string }) {
  const n = bits.length, small = n > 16;
  return (
    <div role="group" aria-label={label} className={cx('grid gap-x-1.5 sm:gap-x-2', small ? 'grid-cols-8 lg:grid-cols-16 gap-y-2' : 'gap-y-4')} style={small ? undefined : { gridTemplateColumns: `repeat(${Math.min(8, n)}, minmax(0, 1fr))` }}>
      {[...bits].map((b, i) => { const on = b === '1', value = (1n << BigInt(n - 1 - i)).toString(); return (
        <div key={i} className="text-center min-w-0"><button type="button" disabled={!onFlip} aria-pressed={on} aria-label={value} onClick={() => onFlip?.(i)} style={tone && on ? { background: tone(i), color: '#fff' } : tone ? { boxShadow: `inset 0 0 0 1.5px ${tone(i)}` } : undefined} className={cx('ui-focus w-full rounded-ui font-semibold tabular-nums transition-[background-color,transform] duration-150 enabled:cursor-pointer enabled:active:scale-95', small ? 'h-10 text-lg' : 'h-16 sm:h-24 text-2xl sm:text-4xl', on ? !tone && 'bg-acc text-acc-ink' : 'bg-ui-fill text-ui-muted')}>{b}</button>{worth && !small && <span className="block mt-1.5 text-[11px] sm:text-[13px] text-ui-muted tabular-nums truncate">{value}</span>}</div>); })}
    </div>
  );
}
