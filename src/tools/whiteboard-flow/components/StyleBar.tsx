import { Copy, Ellipsis, Trash2 } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Menu, MenuItem, Popover, cx } from '../../../components/ui';
import type { Desk } from '../lib/desk';
import { DAY, NIGHT } from '../lib/look';
import { FILLS, INKS, ROUTES, SIZES, type Fill, type Heads, type Item, type Route } from '../lib/types';

const cell = (on: boolean) => cx('ui-focus grid size-9 shrink-0 place-items-center rounded-ui-sm cursor-pointer transition', on ? 'bg-ui-fill-strong' : 'hover:bg-ui-fill');
const svg = (children: React.ReactNode) => <svg viewBox="0 0 24 24" className="size-5 fill-none stroke-current" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>;
const FILL_ART: Record<Fill, React.ReactNode> = { none: svg(<rect x="4" y="4" width="16" height="16" rx="4" />), soft: svg(<rect x="4" y="4" width="16" height="16" rx="4" className="fill-current/30" />), solid: svg(<rect x="4" y="4" width="16" height="16" rx="4" className="fill-current" />) };
const ROUTE_ART: Record<Route, React.ReactNode> = { straight: svg(<path d="M4 20 20 4" />), curve: svg(<path d="M4 20C16 20 8 4 20 4" />), elbow: svg(<path d="M4 20h6a2 2 0 0 0 2-2V6a2 2 0 0 1 2-2h6" />) };
const HEADS: [Heads, React.ReactNode][] = [['end', svg(<path d="M4 12h16m-6-6 6 6-6 6" />)], ['both', svg(<path d="M4 12h16M15 7l5 5-5 5M9 7l-5 5 5 5" />)], ['none', svg(<path d="M4 12h16" />)]];
const SIDES = ['left', 'center', 'right', 'top', 'middle', 'bottom'] as const;

/** What can be changed of the selection, or of what is about to be drawn. */
export function StyleBar({ t, desk, night }: { t: ToolProps['t']; desk: Desk; night: boolean }) {
  const list = desk.chosen, { tool, pen } = desk, first: Partial<Item> | undefined = list[0], has = (...kinds: string[]) => (list.length ? list.some(i => kinds.includes(i.kind)) : kinds.includes(tool));
  if (!list.length && !has('pen', 'marker', 'note', 'box', 'oval', 'diamond', 'arrow', 'text')) return null;
  const tones = night ? NIGHT : DAY, shapes = has('box', 'oval', 'diamond'), arrows = has('arrow'), note = has('note'), plain = list.length > 0 && list.every(i => i.kind === 'image' || i.kind === 'frame');
  const now = { ink: first?.ink ?? pen.ink, size: first?.size ?? pen.size, fill: first?.fill ?? pen.fill, route: first?.route ?? pen.route, heads: first?.heads ?? pen.heads, dash: list.length ? !!first?.dash : pen.dash }, line = <span className="mx-1 h-6 w-px shrink-0 bg-ui-border" aria-hidden />;
  const dot = (ink: (typeof INKS)[number], size: string) => <span className={cx('block rounded-full ring-1 ring-black/10', size)} style={{ background: note ? tones[ink].note : tones[ink].solid }} />;
  return (
    <div role="toolbar" aria-label={t.style} className="flex max-w-full items-center rounded-ui-lg border border-ui-border bg-ui-surface/95 p-1 shadow-ui-card backdrop-blur-xl">
      {!plain && <>
        <span className="flex max-lg:hidden">{INKS.map(ink => <button key={ink} type="button" aria-label={t[`ink_${ink}`]} title={t[`ink_${ink}`]} aria-pressed={now.ink === ink} onClick={() => desk.dressUp({ ink })} className={cell(now.ink === ink)}>{dot(ink, 'size-5')}</button>)}</span>
        <span className="lg:hidden"><Popover label={t.ui.color} side="top" align="start" className="w-max" trigger={p => <button type="button" aria-label={t.ui.color} {...p} className={cell(false)}>{dot(now.ink, 'size-6')}</button>}>{close => <div className="grid grid-cols-5 gap-1">{INKS.map(ink => <button key={ink} type="button" aria-label={t[`ink_${ink}`]} aria-pressed={now.ink === ink} onClick={() => { desk.dressUp({ ink }); close(); }} className={cell(now.ink === ink)}>{dot(ink, 'size-6')}</button>)}</div>}</Popover></span>
        {line}
        {SIZES.map(size => <button key={size} type="button" aria-label={t[`size_${size}`]} title={t[`size_${size}`]} aria-pressed={now.size === size} onClick={() => desk.dressUp({ size })} className={cell(now.size === size)}><span className="rounded-full bg-current" style={{ width: 2 + size * 3.5, height: 2 + size * 3.5 }} /></button>)}
      </>}
      {(shapes || arrows) && <>
        {line}
        <>
          {shapes && FILLS.map(fill => <button key={fill} type="button" aria-label={t[`fill_${fill}`]} title={t[`fill_${fill}`]} aria-pressed={now.fill === fill} onClick={() => desk.dressUp({ fill })} className={cx(cell(now.fill === fill), 'max-md:hidden')}>{FILL_ART[fill]}</button>)}
          {arrows && ROUTES.map(route => <button key={route} type="button" aria-label={t[`route_${route}`]} title={t[`route_${route}`]} aria-pressed={now.route === route} onClick={() => desk.dressUp({ route })} className={cx(cell(now.route === route), 'max-md:hidden')}>{ROUTE_ART[route]}</button>)}
        </>
        <Popover label={t.more} side="top" align="end" className="w-max" trigger={p => <button type="button" aria-label={t.lineStyle} title={t.lineStyle} {...p} className={cell(false)}>{shapes ? FILL_ART[now.fill] : ROUTE_ART[now.route]}</button>}>
          <div className="space-y-1">
            {shapes && <div className="flex gap-1 md:hidden">{FILLS.map(fill => <button key={fill} type="button" aria-label={t[`fill_${fill}`]} aria-pressed={now.fill === fill} onClick={() => desk.dressUp({ fill })} className={cell(now.fill === fill)}>{FILL_ART[fill]}</button>)}</div>}
            {arrows && <div className="flex gap-1 md:hidden">{ROUTES.map(route => <button key={route} type="button" aria-label={t[`route_${route}`]} aria-pressed={now.route === route} onClick={() => desk.dressUp({ route })} className={cell(now.route === route)}>{ROUTE_ART[route]}</button>)}</div>}
            {arrows && <div className="flex gap-1">{HEADS.map(([heads, art]) => <button key={heads} type="button" aria-label={t[`heads_${heads}`]} title={t[`heads_${heads}`]} aria-pressed={now.heads === heads} onClick={() => desk.dressUp({ heads })} className={cell(now.heads === heads)}>{art}</button>)}</div>}
            <div className="flex gap-1">{[false, true].map(dash => <button key={String(dash)} type="button" aria-label={dash ? t.dashed : t.whole} title={dash ? t.dashed : t.whole} aria-pressed={now.dash === dash} onClick={() => desk.dressUp({ dash })} className={cell(now.dash === dash)}>{svg(<path d="M3 12h18" strokeDasharray={dash ? '3 5' : undefined} />)}</button>)}</div>
          </div>
        </Popover>
      </>}
      {list.length > 0 && <>
        {!plain && line}
        <Button size="icon" variant="ghost" className="size-9 max-sm:hidden" title={t.duplicate} aria-label={t.duplicate} icon={<Copy />} onClick={desk.duplicate} />
        <Button size="icon" variant="ghost" className="size-9" title={t.ui.remove} aria-label={t.ui.remove} icon={<Trash2 />} onClick={() => desk.remove()} />
        <Menu side="top" trigger={p => <Button size="icon" variant="ghost" className="size-9" aria-label={t.more} title={t.more} icon={<Ellipsis />} {...p} />}>
          <MenuItem hint="Ctrl D" onClick={desk.duplicate}>{t.duplicate}</MenuItem>
          <MenuItem hint="]" onClick={() => desk.stack(true)}>{t.toFront}</MenuItem>
          <MenuItem hint="[" onClick={() => desk.stack(false)}>{t.toBack}</MenuItem>
          {list.length > 1 && <MenuItem onClick={desk.tidy}>{t.tidy}</MenuItem>}
          {list.length > 1 && SIDES.map(side => <MenuItem key={side} onClick={() => desk.alignTo(side)}>{t[`align_${side}`]}</MenuItem>)}
        </Menu>
      </>}
    </div>
  );
}
