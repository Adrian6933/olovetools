import React from 'react';
import { cx } from '../../../components/ui';

const SHEETS = [[-16, -86], [-8, -43], [0, 0], [8, 43], [16, 86]] as const;
/** A handful of paper that opens like a hand of cards when something is about to land on it. */
export function Fan({ open, busy }: { open: boolean; busy: boolean }) {
  return (
    <span aria-hidden="true" className="relative block w-72 sm:w-96 h-52 sm:h-60">
      {SHEETS.map(([a, x], i) => <span key={i} className={cx('absolute left-1/2 bottom-0 w-32 sm:w-36 aspect-[1/1.38] rounded-[5px] bg-white shadow-[0_1px_2px_rgba(0,0,0,.25),0_10px_28px_rgba(0,0,0,.22)] origin-bottom motion-safe:transition-transform duration-300 ease-out [transform:translateX(calc(-50%+var(--x)*.62))_rotate(calc(var(--a)*.62))] group-hover:[transform:translateX(calc(-50%+var(--x)))_rotate(var(--a))]', open && '![transform:translateX(calc(-50%+var(--x)*1.25))_rotate(calc(var(--a)*1.25))]', busy && 'motion-safe:animate-pulse')} style={{ '--a': `${a}deg`, '--x': `${x}px`, zIndex: i === 2 ? 5 : i < 2 ? i : 4 - i } as React.CSSProperties}>
        <svg viewBox="0 0 100 138" className="w-full h-full">{i === 2 ? <><path d="M16 22h44" stroke="var(--ui-accent)" strokeWidth="7" strokeLinecap="round" /><path d="M16 40h68M16 50h68M16 60h52" stroke="#d4d4d9" strokeWidth="3.200" strokeLinecap="round" /><path d="M52 112q8-20 12-19t-3 14 4 5 8-10 1 9 7 0 6-3" fill="none" stroke="#1b3fae" strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round" /><path d="M48 122h36" stroke="#d4d4d9" strokeWidth="1.500" /></> : i % 2 ? <><rect x="14" y="16" width="72" height="50" rx="3" fill={i === 1 ? '#f3c9cd' : '#dfe5f2'} /><path d="M14 80h72M14 90h72M14 100h40" stroke="#dcdce0" strokeWidth="3.200" strokeLinecap="round" /></> : <path d="M14 20h40M14 36h72M14 46h72M14 56h72M14 66h60M14 84h72M14 94h72M14 104h30" stroke="#dcdce0" strokeWidth="3.200" strokeLinecap="round" />}</svg>
      </span>)}
    </span>
  );
}
