import React from 'react';
import { cx } from '../../../components/ui';
import type { ExplainNode } from '../types';
import { INK } from '../lib/paint';

export function Explain({ nodes, onHover, depth = 0 }: { nodes: ExplainNode[]; onHover: (n: ExplainNode | null) => void; depth?: number }) {
  return <ul className={cx(depth > 0 && 'ms-4 ps-3 border-s border-ui-line')}>{nodes.map(n => <li key={n.id}><div tabIndex={0} onMouseEnter={() => onHover(n)} onMouseLeave={() => onHover(null)} onFocus={() => onHover(n)} onBlur={() => onHover(null)} className="ui-focus grid grid-cols-[minmax(3.5rem,max-content)_minmax(0,1fr)] gap-x-4 rounded-xl px-2 py-1.5 hover:bg-ui-fill"><code dir="ltr" className={cx('text-[13px] max-w-36 truncate leading-6', INK[n.tone])}>{n.raw}</code><span className="text-sm leading-6">{n.text}</span></div>{n.children.length > 0 && <Explain nodes={n.children} onHover={onHover} depth={depth + 1} />}</li>)}</ul>;
}
