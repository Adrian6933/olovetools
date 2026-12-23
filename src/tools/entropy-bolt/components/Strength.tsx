import React from 'react';
import { cx } from '../../../components/ui';
import type { ToolProps } from '../../../sites/props';
import { describeDuration, levelOf, secondsToCrack } from '../lib/entropy';

const BAR = ['bg-red-500', 'bg-orange-500', 'bg-amber-400', 'bg-green-500', 'bg-green-500'];
export function howLong(bits: number, speed: number, t: ToolProps['t'], lang: string): string { const d = describeDuration(secondsToCrack(bits, speed)); return d.unit === 'instant' ? t.durationInstant : d.unit === 'forever' ? t.durationForever : new Intl.NumberFormat(lang, { style: 'unit', unit: d.unit.replace(/s$/, ''), unitDisplay: 'long', notation: (d.value ?? 0) > 99_999 ? 'compact' : 'standard', compactDisplay: 'long', maximumFractionDigits: 0 }).format(d.value ?? 0); }
export function Meter({ bits, t }: { bits: number; t: ToolProps['t'] }) {
  const n = levelOf(bits); return <div><div className="grid grid-cols-5 gap-1.5" aria-hidden="true">{BAR.map((_, i) => <span key={i} className={cx('h-1.5 rounded-full transition-colors duration-300', i <= n ? BAR[n] : 'bg-ui-fill')} />)}</div><p className="flex justify-between text-[15px] mt-2.5"><span className="font-medium">{t[`level_${n}`]}</span><span className="text-ui-muted tabular-nums">{t.bitsN.replace('{n}', String(Math.floor(bits)))}</span></p></div>;
}
/** Letters, figures and signs in different colours, so it can be read aloud. */
export const Painted = ({ text }: { text: string }) => <>{[...text].map((c, i) => <span key={i} className={/\d/.test(c) ? 'text-[var(--tok-num)]' : /[\p{L}]/u.test(c) ? undefined : 'text-[var(--tok-key)]'}>{c}</span>)}</>;
