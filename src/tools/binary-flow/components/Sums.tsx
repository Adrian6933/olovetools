import React, { useState } from 'react';
import { CopyButton, Segmented, TextInput, Chip } from '../../../components/ui';
import type { ToolProps } from '../../../sites/props';
import { applyOp, group, groupSizeFor, parseInBase, toBaseString } from '../lib/convert';
import { addColumns } from '../lib/learn';

type Op = 'add' | 'sub' | 'mul' | 'div' | 'and' | 'or' | 'xor' | 'shl' | 'shr';
const OPS: Array<[Op, string]> = [['add', '+'], ['sub', '−'], ['mul', '×'], ['div', '÷'], ['and', 'AND'], ['or', 'OR'], ['xor', 'XOR'], ['shl', '<<'], ['shr', '>>']];
const run = (a: bigint, b: bigint, op: Op): { r: bigint; rest?: bigint } | null => { if (op === 'add') return { r: a + b }; if (op === 'sub') return { r: a - b }; if (op === 'mul') return { r: a * b }; if (op === 'div') return b === 0n ? null : { r: a / b, rest: a % b }; if ((op === 'shl' || op === 'shr') && (b < 0n || b > 4096n)) return null; return { r: applyOp(a, b, op, 0) }; };
export function Sums({ t }: ToolProps) {
  const [base, setBase] = useState<'2' | '10' | '16'>('2'), [x, setX] = useState('1011'), [y, setY] = useState('110'), [op, setOp] = useState<Op>('add'), a = parseInBase(x, +base), b = parseInBase(y, +base), shift = op === 'shl' || op === 'shr', by = shift ? parseInBase(y, 10) : b, out = a.error || by.error ? null : run(a.value, by.value, op), col = out && op === 'add' && a.value >= 0n && b.value >= 0n && a.value + b.value < 1n << 24n ? addColumns(a.value, b.value) : null;
  const change = (v: '2' | '10' | '16') => { if (!a.error) setX(toBaseString(a.value, +v).toUpperCase()); if (!b.error && !shift) setY(toBaseString(b.value, +v).toUpperCase()); setBase(v); }, line = (s: string, cls = '', lead = '') => <tr className={cls}><td className="pe-3 text-ui-muted">{lead}</td>{[...s].map((c, i) => <td key={i} className="w-7 sm:w-9 text-center">{c}</td>)}</tr>, blank = (s: string, only: RegExp) => s.replace(only, m => ' '.repeat(m.length)), field = 'h-16 text-2xl! font-medium tabular-nums w-full';
  return (
    <div className="space-y-5">
      <Segmented label={t.writeIn} value={base} onChange={change} options={[{ value: '2', label: t.b_bin }, { value: '10', label: t.b_dec }, { value: '16', label: t.b_hex }]} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3"><TextInput value={x} onChange={e => setX(e.target.value)} aria-label={t.firstNumber} aria-invalid={!!a.error} spellCheck={false} className={field} /><TextInput value={y} onChange={e => setY(e.target.value)} aria-label={t.secondNumber} aria-invalid={!!by.error} spellCheck={false} className={field} /></div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t.operation}>{OPS.map(([k, s]) => <Chip key={k} active={op === k} onClick={() => { if ((k === 'shl' || k === 'shr') && !shift) setY('1'); setOp(k); }}>{s}</Chip>)}</div>
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5 sm:p-7" role="status">{!out ? <p className="text-ui-danger">{a.error || by.error ? t.badDigit : t.cannot}</p> : <>
        {col && <div className="overflow-x-auto pb-5 mb-5 border-b border-ui-border"><table className="font-mono text-xl sm:text-2xl"><tbody>{line(blank(col.carry, /0/g), 'text-acc-text text-base!', '')}{line(blank(col.a, /^0+(?=\d)/))}{line(blank(col.b, /^0+(?=\d)/), '', '+')}{line(col.sum, 'font-semibold border-t-2 border-ui-text')}</tbody></table><p className="mt-3 text-[13px] text-ui-muted">{t.carried}</p></div>}
        <dl>{([['b_bin', 2], ['b_dec', 10], ['b_hex', 16]] as const).map(([k, n]) => { const s = toBaseString(out.r, n).toUpperCase(); return <div key={k} className="flex items-center gap-4 py-2.5 border-t border-ui-border first:border-0"><dt className="w-32 text-ui-muted shrink-0">{t[k]}</dt><dd className="flex-1 min-w-0 text-xl font-medium tabular-nums [overflow-wrap:anywhere]">{group(s, n === 2 ? 4 : groupSizeFor(n))}{out.rest !== undefined && out.rest > 0n && <span className="text-ui-muted text-base ms-3">{t.remainder.replace('{n}', toBaseString(out.rest, n).toUpperCase())}</span>}</dd><CopyButton size="icon-sm" variant="ghost" text={s} /></div>; })}</dl></>}</section>
    </div>
  );
}
