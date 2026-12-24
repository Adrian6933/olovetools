import { useState } from 'react';
import { ArrowUpRight, Circle, Diamond, Eraser, Frame, Hand, Highlighter, ImagePlus, MousePointer2, PenLine, Square, StickyNote, Type } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Popover, cx } from '../../../components/ui';
import type { Desk } from '../lib/desk';
import type { Tool } from '../lib/types';

const SHAPES = [['box', Square, 'R'], ['oval', Circle, 'O'], ['diamond', Diamond, 'D']] as const;
const button = (on: boolean) => cx('ui-focus grid size-11 shrink-0 place-items-center rounded-ui cursor-pointer transition [&>svg]:size-5', on ? 'bg-acc text-acc-ink' : 'hover:bg-ui-fill');

export function ToolBar({ t, desk, onImage }: { t: ToolProps['t']; desk: Desk; onImage: () => void }) {
  const [shape, setShape] = useState<(typeof SHAPES)[number][0]>('box'), Shape = SHAPES.find(s => s[0] === shape)![1], shaping = SHAPES.some(s => s[0] === desk.tool);
  const one = (tool: Tool, icon: React.ReactNode, name: string, key: string) => <button type="button" title={`${name} (${key})`} aria-label={name} aria-pressed={desk.tool === tool} onClick={() => desk.use(tool)} className={button(desk.tool === tool)}>{icon}</button>;
  const line = <span className="mx-1 h-6 w-px shrink-0 bg-ui-border" aria-hidden />;
  return (
    <div role="toolbar" aria-label={t.tools} className="flex max-w-full items-center rounded-ui-lg border border-ui-border bg-ui-surface/95 p-1.5 shadow-ui-card backdrop-blur-xl max-sm:grid max-sm:grid-cols-6 max-sm:gap-x-1.5">
      {one('select', <MousePointer2 />, t.toolSelect, 'V')}
      <span className="contents max-sm:hidden">{one('hand', <Hand />, t.toolHand, 'H')}{line}</span>
      {one('pen', <PenLine />, t.toolPen, 'P')}
      {one('marker', <Highlighter />, t.toolMarker, 'M')}
      {one('eraser', <Eraser />, t.toolEraser, 'E')}
      <span className="contents max-sm:hidden">{line}</span>
      {one('note', <StickyNote />, t.toolNote, 'N')}
      <Popover label={t.shapes} side="top" align="end" className="w-max" trigger={p => <button type="button" title={t.shapes} aria-label={t.shapes} aria-pressed={shaping} {...p} onClick={() => { if (!shaping) desk.use(shape); p.onClick(); }} className={button(shaping)}><Shape /></button>}>
        {close => <div className="flex gap-1">{SHAPES.map(([kind, Icon, key]) => <button key={kind} type="button" title={`${t[`shape_${kind}`]} (${key})`} aria-label={t[`shape_${kind}`]} aria-pressed={desk.tool === kind} onClick={() => { setShape(kind); desk.use(kind); close(); }} className={button(desk.tool === kind)}><Icon /></button>)}</div>}
      </Popover>
      {one('arrow', <ArrowUpRight />, t.toolArrow, 'A')}
      {one('text', <Type />, t.toolText, 'T')}
      <button type="button" title={t.toolImage} aria-label={t.toolImage} onClick={onImage} className={button(false)}><ImagePlus /></button>
      {one('frame', <Frame />, t.toolFrame, 'F')}
    </div>
  );
}
