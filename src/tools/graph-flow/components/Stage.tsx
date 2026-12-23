import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { EyeOff, Highlighter, X } from 'lucide-react';
import { Button, ColorInput, TextInput, cx } from '../../../components/ui';
import { numberOf } from '../lib/draw/base';
import { toSvg } from '../lib/paint';
import type { ToolProps } from '../../../sites/props';
import type { At, Grid, Look, Part, Scene, Table } from '../types';

const LINES = new Set(['line', 'area', 'radar']), BY_ROW = new Set(['pie', 'donut', 'funnel', 'waterfall', 'treemap']), ALL = new Set(['line', 'area', 'column', 'bar', 'combo', 'radar']);
interface Props { t: ToolProps['t']; lang: string; scene: Scene; table: Table; look: Look; grid: Grid; colorOf: (at: At) => string; still: boolean; onLook: (l: Partial<Look>) => void; onCell: (r: number, c: number, v: string) => void; onPart: (p: Part) => void }

/** The chart on the page: it tells its numbers under the mouse and lets you change what you click. */
export default function Stage({ t, lang, scene, table, look, grid, colorOf, still, onLook, onCell, onPart }: Props) {
  const box = useRef<HTMLDivElement>(null), [over, setOver] = useState<{ at: At; x: number; y: number } | null>(null), [open, setOpen] = useState<{ at: At; x: number; y: number } | null>(null), name = [look.title, look.sub].filter(Boolean).join('. ') || t[`kind_${look.kind}`], svg = useMemo(() => toSvg(scene, { name, live: true }), [scene, name]);
  useEffect(() => { setOver(null); setOpen(null); }, [look.kind, grid.length]);
  useEffect(() => { if (!open) return; const away = (e: Event) => { if (!(e.target as Element).closest?.('[data-mark]')) setOpen(null); }, esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); }; addEventListener('pointerdown', away, true); addEventListener('keydown', esc); return () => { removeEventListener('pointerdown', away, true); removeEventListener('keydown', esc); }; }, [open]);
  const find = (e: PointerEvent | React.MouseEvent): { at: At; x: number; y: number } | null => {
    const b = box.current!.getBoundingClientRect(), k = scene.w / b.width, x = (e.clientX - b.left) * k, y = (e.clientY - b.top) * k, hit = (e.target as Element).closest?.('[data-at]')?.getAttribute('data-at')?.split(',').map(Number), at = hit ? { c: hit[0], r: hit[1] } : null, near = (list: typeof scene.spots, far: number, wide = 1) => { let best = null as (typeof list)[number] | null, d = far; for (const s of list) { const q = Math.hypot((s.x - x) * wide, s.y - y); if (q < d) { d = q; best = s; } } return best; };
    // On a line there is nothing to hit between two points: the closest one answers.
    if (LINES.has(look.kind) || at?.r === -1 && look.kind !== 'race') { const s = near(at && at.c > 0 ? scene.spots.filter(q => q.c === at.c) : scene.spots, LINES.has(look.kind) && look.kind !== 'radar' ? 1e4 : 26, LINES.has(look.kind) ? 3 : 1); if (s && y > scene.spots.reduce((n, q) => Math.min(n, q.y), 1e9) - 40) return { at: { c: s.c, r: s.r }, x: s.x, y: s.y }; return null; }
    if (at && at.c >= 0) { const s = scene.spots.find(q => q.c === at.c && (q.r === at.r || look.kind === 'race')); return s ? { at: { c: at.c, r: s.r }, x: s.x, y: s.y } : { at, x, y }; } return null;
  };
  const row = (r: number) => table.ids.indexOf(r), value = (at: At) => table.cols.find(c => c.id === at.c)?.values[row(at.r)] ?? null, say = (v: number | null) => v === null ? '–' : numberOf({ ...look, short: false }, lang, v), byRow = BY_ROW.has(look.kind) || table.cols.length === 1 && (look.kind === 'column' || look.kind === 'bar') || look.kind === 'scatter' && table.cols.length < 4, key = (at: At) => byRow ? `r${at.r}` : `c${at.c}`;
  const tip = over && !open && over.at.r > 0 ? { ...over, head: table.rows[row(over.at.r)], list: look.kind === 'scatter' ? table.cols : ALL.has(look.kind) ? table.cols.slice(0, 9) : table.cols.filter(c => c.id === over.at.c) } : null, all = BY_ROW.has(look.kind) && look.kind !== 'waterfall' ? table.cols[0]?.values.reduce<number>((n, v) => n + (v ?? 0), 0) ?? 0 : 0, pc = (v: number, of: number) => `${(v / of) * 100}%`;
  return (
    <div ref={box} className={cx('relative select-none', look.paper === 'clear' && 'bg-[repeating-conic-gradient(var(--color-ui-fill)_0_25%,transparent_0_50%)] bg-[length:20px_20px]')} style={{ aspectRatio: `${scene.w}/${scene.h}` }}>
      <div className="absolute inset-0 [&>svg]:size-full [&_[data-at]]:cursor-pointer [&_[data-part]]:cursor-text" onPointerMove={e => { if (!still) setOver(find(e)); }} onPointerLeave={() => setOver(null)} onClick={e => { const part = (e.target as Element).closest('[data-part]')?.getAttribute('data-part'); if (part) { onPart(part as Part); return; } const f = find(e); if (f && f.at.r > 0) { setOpen(f); setOver(null); } }} dangerouslySetInnerHTML={{ __html: svg }} />
      {tip && (look.kind === 'line' || look.kind === 'area') && <i aria-hidden="true" className="absolute w-px pointer-events-none bg-ui-muted/60" style={{ left: pc(tip.x, scene.w), top: '18%', bottom: '10%' }} />}
      {tip && <div role="status" className="absolute z-20 pointer-events-none rounded-ui bg-ui-raised text-ui-text shadow-ui-pop px-3 py-2 text-[13px] w-max max-w-56" style={{ left: pc(tip.x, scene.w), top: pc(tip.y, scene.h), transform: `translate(${tip.x > scene.w * 0.62 ? 'calc(-100% - 14px)' : '14px'}, ${tip.y > scene.h * 0.6 ? 'calc(-100% - 6px)' : '6px'})` }}>
        {tip.head && <b className="block font-medium truncate">{tip.head}</b>}
        {tip.list.map(c => { const v = c.values[row(tip.at.r)]; return <span key={c.id} className={cx('flex items-center gap-2', c.id !== tip.at.c && 'text-ui-muted')}><i aria-hidden="true" className="size-2 rounded-full shrink-0" style={{ background: colorOf(byRow ? { c: -1, r: tip.at.r } : { c: c.id, r: -1 }) }} />{tip.list.length > 1 || !all ? <span className="truncate">{c.name}</span> : null}<span className="ms-auto ps-3 tabular-nums">{say(v)}{all && v !== null ? ` (${new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 1 }).format(v / all)})` : ''}</span></span>; })}
      </div>}
      {open && <div data-mark="" role="dialog" aria-label={table.rows[row(open.at.r)] || t.value} className="absolute z-30 w-60 rounded-ui-lg bg-ui-raised text-ui-text shadow-ui-pop p-3 space-y-3" style={{ left: `clamp(8px, calc(${pc(open.x, scene.w)} - 120px), calc(100% - 248px))`, top: `min(calc(${pc(open.y, scene.h)} + 12px), calc(100% - 100px))` }}>
        <div className="flex items-start gap-2"><p className="min-w-0 flex-1 text-[15px] font-medium leading-snug">{table.rows[row(open.at.r)] || open.at.r}{table.cols.length > 1 && !BY_ROW.has(look.kind) && <span className="block text-[13px] font-normal text-ui-muted truncate">{table.cols.find(c => c.id === open.at.c)?.name}</span>}</p><button type="button" aria-label={t.ui.close} onClick={() => setOpen(null)} className="ui-focus size-8 -m-1 grid place-items-center rounded-full text-ui-muted hover:bg-ui-fill cursor-pointer"><X className="size-4" /></button></div>
        <TextInput autoFocus aria-label={t.value} value={grid[open.at.r]?.[open.at.c] ?? ''} aria-invalid={value(open.at) === null} onChange={e => onCell(open.at.r, open.at.c, e.target.value)} onKeyDown={e => { if (e.key === 'Enter') setOpen(null); }} />
        <ColorInput label={t.ui.color} value={look.ink[key(open.at)] ?? colorOf(byRow ? { c: -1, r: open.at.r } : { c: open.at.c, r: -1 })} onChange={v => onLook({ ink: { ...look.ink, [key(open.at)]: v } })} />
        <div className="flex gap-1.5"><Button size="sm" className="flex-1" variant={look.focus === key(open.at) ? 'primary' : 'secondary'} icon={<Highlighter />} aria-pressed={look.focus === key(open.at)} onClick={() => onLook({ focus: look.focus === key(open.at) ? null : key(open.at) })}>{t.standOut}</Button>{!byRow && table.cols.length > 1 && <Button size="icon" variant="secondary" icon={<EyeOff />} title={t.hideIt} aria-label={t.hideIt} onClick={() => { onLook({ hide: [...look.hide, open.at.c] }); setOpen(null); }} />}</div>
      </div>}
    </div>
  );
}
