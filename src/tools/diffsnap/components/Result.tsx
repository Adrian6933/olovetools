import React, { memo } from 'react';
import { UnfoldVertical } from 'lucide-react';
import { cx } from '../../../components/ui';
import type { Row, Segment } from '../types';
import type { Block, Pick } from '../lib/view';

const OUT = 'bg-red-500/12', IN = 'bg-green-500/14', num = 'select-none text-end text-xs leading-6 text-ui-subtle tabular-nums px-2 py-px';
export const Bits = ({ segs, text }: { segs: Segment[] | null; text: string | null }) => segs ? <>{segs.map((s, i) => s.kind === 'equal' ? <React.Fragment key={i}>{s.text}</React.Fragment> : <mark key={i} className={cx('text-inherit rounded-[3px]', s.kind === 'delete' ? 'bg-red-500/35' : 'bg-green-500/35')}>{s.text}</mark>)}</> : <>{text || '\u200b'}</>;
const cell = 'font-mono text-[13px] leading-6 whitespace-pre-wrap [overflow-wrap:anywhere] py-px pe-3 min-w-0';

export interface Words { fold: string; keepOld: string; keepNew: string; change: string }
export const Rowset = memo(function Rowset({ rows, block, split, pick, onPick, onOpen, w, active }: { rows: Row[]; block: Block; split: boolean; pick?: Pick; onPick: (h: number, p: Pick) => void; onOpen: (n: number) => void; w: Words; active: boolean }) {
  if (block.kind === 'fold') return <button type="button" onClick={() => onOpen(block.from)} className="ui-focus w-full flex items-center justify-center gap-2 h-10 text-[13px] text-ui-muted bg-ui-fill/60 hover:text-ui-text"><UnfoldVertical className="w-4 h-4" />{w.fold.replace('{n}', String(block.to - block.from))}</button>;
  const list = rows.slice(block.from, block.to), h = block.hunk, dead = (side: Pick) => h >= 0 && !!pick && pick !== side && 'opacity-35 line-through decoration-ui-subtle';
  const old = (r: Row, i: number) => <div key={`a${i}`} className={cx('grid grid-cols-[3rem_1rem_minmax(0,1fr)]', r.aText === null ? 'bg-ui-fill/40' : r.type !== 'equal' && OUT)}><span className={num}>{r.aNum}</span><span aria-hidden="true" className="select-none text-ui-danger leading-6">{r.aText !== null && r.type !== 'equal' ? '−' : ''}</span><span className={cx(cell, dead('a'))}>{r.aText !== null && <Bits segs={r.aSegs} text={r.aText} />}</span></div>;
  const now = (r: Row, i: number) => <div key={`b${i}`} className={cx('grid grid-cols-[3rem_1rem_minmax(0,1fr)]', r.bText === null ? 'bg-ui-fill/40' : r.type !== 'equal' && IN)}><span className={num}>{r.bNum}</span><span aria-hidden="true" className="select-none text-ui-success leading-6">{r.bText !== null && r.type !== 'equal' ? '+' : ''}</span><span className={cx(cell, dead('b'))}>{r.bText !== null && <Bits segs={r.bSegs} text={r.bText} />}</span></div>;
  return (
    <section data-hunk={h >= 0 ? h : undefined} aria-label={h >= 0 ? `${w.change} ${h + 1}` : undefined} className={cx('group relative [content-visibility:auto]', h >= 0 && 'scroll-mt-32', active && 'shadow-[inset_3px_0_0_var(--ui-accent)]')} style={{ containIntrinsicSize: `auto ${list.length * 26}px` }}>
      {split ? list.map((r, i) => <div key={i} className="grid grid-cols-2 divide-x divide-ui-border">{old(r, i)}{now(r, i)}</div>) : h < 0 ? list.map(now) : <>{list.filter(r => r.aText !== null).map(old)}{list.filter(r => r.bText !== null).map(now)}</>}
      {h >= 0 && <div className={cx('flex justify-end gap-1 p-1.5', split && 'sm:absolute sm:end-1 sm:top-0 sm:p-0.5 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100', pick && 'sm:opacity-100')}>{(['a', 'b'] as const).map(p => <button key={p} type="button" aria-pressed={(pick ?? 'b') === p} onClick={() => onPick(h, p)} className={cx('ui-focus h-7 px-3 rounded-full text-xs font-medium', (pick ?? 'b') === p ? 'bg-ui-text text-ui-bg' : 'bg-ui-raised text-ui-text shadow-ui-card')}>{p === 'a' ? w.keepOld : w.keepNew}</button>)}</div>}
    </section>
  );
});
