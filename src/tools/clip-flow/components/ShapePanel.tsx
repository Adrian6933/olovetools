import type { ToolProps } from '../../../sites/props';
import { Dial, Switch, cx } from '../../../components/ui';
import type { Shape, ShapeKind } from '../lib/types';

const KINDS: [ShapeKind, string, React.ReactNode][] = [
  ['full', 'shapeFull', <rect key="a" x="3" y="9" width="30" height="18" rx="2.5" className="fill-current" />],
  ['crop', 'shapeCrop', <rect key="b" x="10" y="3" width="17" height="30" rx="2.5" className="fill-current" />],
  ['fit', 'shapeFit', <g key="c"><rect x="10" y="3" width="17" height="30" rx="2.5" className="fill-current opacity-35" /><rect x="10" y="13" width="17" height="10" className="fill-current" /></g>],
  ['cam', 'shapeCam', <g key="d"><path d="M12.500 3h12A2.500 2.500 0 0 1 27 5.500V12H10V5.500A2.500 2.500 0 0 1 12.500 3Z" className="fill-current opacity-45" /><path d="M10 13.500h17v17a2.500 2.500 0 0 1-2.500 2.500h-12a2.500 2.500 0 0 1-2.500-2.500Z" className="fill-current" /></g>],
];

/** What comes out: the picture as it is, or made for a phone. */
export function ShapePanel({ t, lang, shape, onChange, exact, onExact }: { t: ToolProps['t']; lang: string; shape: Shape; onChange: (s: Shape) => void; exact: boolean; onExact: (v: boolean) => void }) {
  const percent = (n: number) => n.toLocaleString(lang, { style: 'percent', maximumFractionDigits: 0 });
  return (
    <section className="space-y-4 rounded-ui-xl bg-ui-surface p-4 shadow-ui-card">
      <div role="radiogroup" aria-label={t.shape} className="grid grid-cols-4 gap-1">
        {KINDS.map(([kind, key, art]) => (
          <button key={kind} type="button" role="radio" aria-checked={shape.kind === kind} onClick={() => onChange({ ...shape, kind })}
            className={cx('ui-focus flex flex-col items-center gap-1.5 rounded-ui px-1 py-2.5 text-center text-[13px] leading-tight cursor-pointer transition', shape.kind === kind ? 'bg-acc/15 text-acc-text font-medium' : 'text-ui-muted hover:bg-ui-fill')}>
            <svg viewBox="0 0 36 36" className="size-9" aria-hidden>{art}</svg>{t[key]}
          </button>
        ))}
      </div>
      {shape.kind === 'cam' && <p className="text-[15px] text-ui-muted">{t.camHint}</p>}
      {(shape.kind === 'crop' || shape.kind === 'cam') && <Dial label={t.lookAt} show={percent(shape.x)} min={0} max={1} step={0.01} value={shape.x} onChange={x => onChange({ ...shape, x })} />}
      {shape.kind === 'cam' && <Dial label={t.camShare} show={percent(shape.share)} min={0.2} max={0.6} step={0.01} value={shape.share} onChange={share => onChange({ ...shape, share })} />}
      {shape.kind === 'full' && (
        <label className="flex items-center justify-between gap-4 text-[15px]"><span>{t.exact}<span className="block text-[13px] text-ui-muted">{t.exactHint}</span></span><Switch label={t.exact} checked={exact} onChange={onExact} /></label>
      )}
    </section>
  );
}
