import { useRef, type RefObject } from 'react';
import { Group, NumberInput, Row, Segmented, Select, Slider, Switch, TextInput, cx } from '../../../components/ui';
import { STUDIO_FONTS } from '../../../lib/studioFonts';
import { PALETTES } from '../lib/palettes';
import type { ToolProps } from '../../../sites/props';
import type { Look, Part, Table } from '../types';

interface Props { t: ToolProps['t']; look: Look; table: Table; onLook: (l: Partial<Look>) => void; texts: RefObject<Record<Part, HTMLInputElement | null>> }
const Tile = ({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) => <span className="relative size-9 rounded-full overflow-hidden ring-1 ring-ui-border-strong shrink-0" style={{ background: value }}><input type="color" aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="absolute inset-0 size-full opacity-0 cursor-pointer" /></span>;

export default function Options({ t, look, table, onLook, texts }: Props) {
  const k = look.kind, many = table.cols.length > 1, up = k === 'column' || k === 'line' || k === 'area' || k === 'combo', bars = k === 'column' || k === 'bar', on = (label: string, key: 'grid' | 'legend' | 'smooth' | 'dots' | 'round' | 'each' | 'zero' | 'trend' | 'total' | 'short' | 'front') => <Row label={label}><Switch label={label} checked={look[key]} onChange={v => onLook({ [key]: v })} /></Row>, num = useRef(0);
  const maybe = (label: string, key: 'min' | 'max' | 'goal') => <TextInput aria-label={label} className="w-24 text-end" inputMode="decimal" placeholder={t.ui.auto} defaultValue={look[key] ?? ''} key={`${key}${look[key] === null}`} onChange={e => { const v = e.target.value.trim().replace(',', '.'), n = Number(v); clearTimeout(num.current); num.current = window.setTimeout(() => { if (v === '') onLook({ [key]: null }); else if (Number.isFinite(n)) onLook({ [key]: n }); }, 350); }} />;
  const text = (part: Part, label: string, hint: string) => <Row stack label={label}><TextInput ref={e => { texts.current[part] = e; }} aria-label={label} placeholder={hint} value={look[part]} onChange={e => onLook({ [part]: e.target.value })} /></Row>;
  const auto = k === 'column' ? table.rows.length * table.cols.length <= 14 && look.stack === 'none' : k === 'bar' ? table.rows.length * table.cols.length <= 40 && look.stack === 'none' : k === 'waterfall' ? table.rows.length <= 15 : k !== 'line' && k !== 'area' && k !== 'combo' && k !== 'radar' && k !== 'scatter';
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div className="space-y-5 min-w-0">
        <Group title={t.texts}>{text('title', t.chartTitle, t.chartTitleHint)}{text('sub', t.chartSub, t.chartSubHint)}{text('note', t.chartNote, t.chartNoteHint)}</Group>
        <Group title={t.numbers}>
          <Row label={t.unit}><TextInput aria-label={t.unit} className="w-28" placeholder="€, %, km" value={look.unit} onChange={e => onLook({ unit: e.target.value.slice(0, 12) })} /></Row>{look.unit && on(t.unitFront, 'front')}{on(t.shortNumbers, 'short')}
          <Row label={t.digits}><Select<string> label={t.digits} value={look.digits === null ? 'auto' : `${look.digits}`} onChange={v => onLook({ digits: v === 'auto' ? null : +v })} options={[{ value: 'auto', label: t.ui.auto }, ...['0', '1', '2', '3'].map(v => ({ value: v, label: v }))]} /></Row>
        </Group>
      </div>
      <div className="space-y-5 min-w-0">
        <Group title={t.lookTitle}>
          <Row stack label={t.colors}><div role="radiogroup" aria-label={t.colors} className="grid grid-cols-4 gap-2">{[...Object.keys(PALETTES), 'own'].map(p => <button key={p} type="button" role="radio" aria-checked={look.palette === p} title={t[`pal_${p}`]} aria-label={t[`pal_${p}`]} onClick={() => onLook({ palette: p, ink: {} })} className={cx('ui-focus h-11 rounded-ui overflow-hidden flex p-1 ring-inset cursor-pointer', look.palette === p ? 'ring-2 ring-(--ui-accent)' : 'ring-1 ring-ui-border-strong')}>{(p === 'own' ? [look.own] : PALETTES[p].light.slice(0, 5)).map(c => <i key={c} className="flex-1 h-full first:rounded-s-[10px] last:rounded-e-[10px]" style={{ background: c }} />)}</button>)}</div>{look.palette === 'own' && <span className="flex items-center gap-3 pt-1 text-[13px] text-ui-muted"><Tile value={look.own} label={t.pal_own} onChange={v => onLook({ own: v })} />{t.pal_own}</span>}</Row>
          <Row stack label={t.paper}><span className="flex items-center gap-2"><Segmented fill className="flex-1" label={t.paper} value={look.paper === 'clear' ? 'clear' : look.paper ? 'own' : look.dark ? 'dark' : 'light'} onChange={v => onLook(v === 'clear' ? { paper: 'clear' } : { paper: '', dark: v === 'dark' })} options={[{ value: 'light', label: t.paperLight }, { value: 'dark', label: t.paperDark }, { value: 'clear', label: t.paperClear }]} /><Tile value={/^#/.test(look.paper) ? look.paper : look.dark ? '#191919' : '#ffffff'} label={t.paperOwn} onChange={v => onLook({ paper: v })} /></span></Row>
          <Row label={t.font}><Select label={t.font} value={look.font} onChange={v => onLook({ font: v })} options={STUDIO_FONTS.filter(f => f.family !== 'Anton').map(f => ({ value: f.family, label: f.family }))} /></Row>
          <Row label={t.textSize}><Slider className="w-36" label={t.textSize} min={0.7} max={1.6} step={0.05} value={look.text} onChange={v => onLook({ text: v })} /></Row>
        </Group>
        <Group title={t.details}>
          {k === 'race' && <Row label={t.pace}><NumberInput label={t.pace} min={0.3} max={5} step={0.1} value={look.pace} onChange={v => onLook({ pace: v })} /></Row>}
          {many && (bars || k === 'area') && <Row stack label={t.stacking}><Segmented fill label={t.stacking} value={look.stack} onChange={v => onLook({ stack: v })} options={[{ value: 'none', label: t.stackNone }, { value: 'stack', label: t.stackSum }, { value: 'full', label: t.stackFull }]} /></Row>}
          {(bars || k === 'pie' || k === 'donut' || k === 'heat' || k === 'funnel') && <Row label={t.order}><Select label={t.order} value={look.sort} onChange={v => onLook({ sort: v })} options={[{ value: 'none', label: t.orderNone }, { value: 'down', label: t.orderDown }, { value: 'up', label: t.orderUp }]} /></Row>}
          {k !== 'race' && !(k === 'area' && look.stack !== 'none') && <Row label={k === 'scatter' ? t.pointNames : t.showValues}><Switch label={k === 'scatter' ? t.pointNames : t.showValues} checked={look.values ?? auto} onChange={v => onLook({ values: v })} /></Row>}
          {(many || k === 'pie' || k === 'donut') && k !== 'race' && k !== 'treemap' && k !== 'funnel' && k !== 'waterfall' && on(t.showNames, 'legend')}{(up || k === 'bar' || k === 'scatter' || k === 'radar') && on(t.showGrid, 'grid')}{(k === 'line' || k === 'area' || k === 'combo') && on(t.smooth, 'smooth')}{k === 'line' && on(t.dots, 'dots')}{!many && bars && table.rows.length <= 8 && on(t.eachColor, 'each')}{(bars || k === 'combo' || k === 'waterfall' || k === 'treemap' || k === 'heat' || k === 'race') && on(t.round, 'round')}{k === 'waterfall' && on(t.totalBar, 'total')}{k === 'scatter' && on(t.trend, 'trend')}{(k === 'line' || k === 'scatter') && on(t.fromZero, 'zero')}
          {(up || k === 'bar') && <Row label={t.goal}><span className="flex gap-2">{look.goal !== null && <TextInput aria-label={t.goalName} className="w-28" placeholder={t.goalName} value={look.goalName} onChange={e => onLook({ goalName: e.target.value })} />}{maybe(t.goal, 'goal')}</span></Row>}
          {(up || k === 'bar' || k === 'scatter') && <Row label={t.axis}><span className="flex items-center gap-2">{maybe(t.axisMin, 'min')}<span aria-hidden="true" className="text-ui-subtle">–</span>{maybe(t.axisMax, 'max')}</span></Row>}
        </Group>
      </div>
    </div>
  );
}
