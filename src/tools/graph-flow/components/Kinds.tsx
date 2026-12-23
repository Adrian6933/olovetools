import { memo, useMemo } from 'react';
import type { ToolProps } from '../../../sites/props';
import { cx } from '../../../components/ui';
import { draw } from '../lib/draw';
import { fits } from '../lib/data';
import { measureWith, toSvg } from '../lib/paint';
import { KINDS, type Kind, type Look, type Table } from '../types';

interface Props { t: ToolProps['t']; lang: string; table: Table; look: Look; dark: boolean; onPick: (k: Kind) => void }
/** Every kind of chart, drawn small with the numbers that are in the table. */
export default memo(function Kinds({ t, lang, table, look, dark, onPick }: Props) {
  const { palette, own, stack, lines, ink, each, hide, sort } = look, small = useMemo(() => {
    // A handful of rows says enough at this size, and keeps typing fast in long tables.
    const n = table.rows.length, some = n > 60 ? Array.from({ length: 60 }, (_, i) => Math.floor((i * n) / 60)) : null, x: Table = some ? { ...table, rows: some.map(i => table.rows[i]), ids: some.map(i => table.ids[i]), cols: table.cols.map(c => ({ ...c, values: some.map(i => c.values[i]) })), xs: table.xs && some.map(i => table.xs![i]) } : table;
    return KINDS.map(kind => fits(kind, table) ? toSvg(draw(x, { ...look, kind, dark, paper: 'clear', round: false }, { w: 120, h: 76, measure: measureWith('Inter'), lang, words: { total: '', other: '' }, mini: true })) : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, palette, own, stack, lines, ink, each, hide, sort, dark, lang]);
  return (
    <div role="radiogroup" aria-label={t.kindStrip} className="flex gap-1 overflow-x-auto [scrollbar-width:none] snap-x px-4 -mx-4 lg:mx-0 lg:px-0">
      {KINDS.map((k, i) => <button key={k} type="button" role="radio" aria-checked={look.kind === k} disabled={!small[i]} title={small[i] ? undefined : t.notFit} onClick={() => onPick(k)} className={cx('ui-focus shrink-0 snap-start w-24 lg:w-auto lg:flex-1 lg:min-w-0 rounded-ui p-1.5 text-[12px] cursor-pointer transition-colors disabled:cursor-not-allowed', look.kind === k ? 'bg-ui-surface text-ui-text shadow-ui-card font-medium' : 'text-ui-muted hover:bg-ui-fill')}>
        {small[i] ? <span className="block [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: small[i]! }} /> : <span className="block aspect-[120/76] rounded-ui-sm border border-dashed border-ui-border-strong opacity-50" />}
        <span className={cx('block truncate pt-1', !small[i] && 'opacity-50')}>{t[`kind_${k}`]}</span>
      </button>)}
    </div>
  );
});
