import React from 'react';
import { FlipHorizontal2, ImagePlus } from 'lucide-react';
import type { Layer, Sticker } from '../types';
import { ART, EMOJI, PEOPLE, START_COLOR, THINGS, type Art } from '../lib/stickers';
import { Button, ColorInput, Row, Slider } from '../../../components/ui';

const src = (a: Art) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(a.svg(START_COLOR[a.id] ?? '#ff3b4e'))}`;
const PIC = new Map([...PEOPLE, ...THINGS].map(a => [a.id, src(a)]));
export function StickersPanel({ t, layer: l, onAdd, onOwn, onPatch }: { t: Record<string, string>; layer: Sticker | undefined; onAdd: (art: string) => void; onOwn: () => void; onPatch: (id: string, p: Partial<Layer>) => void }) {
  const cell = 'ui-focus aspect-square rounded-xl grid place-items-center bg-[#8d93a3]/12 hover:bg-[#8d93a3]/30 active:scale-90 transition-transform';
  const grid = (list: Art[], cols: string) => <div className={`grid ${cols} gap-1`}>{list.map(a => <button key={a.id} type="button" aria-label={t[`s_${a.id}`]} title={t[`s_${a.id}`]} className={cell} onClick={() => onAdd(a.id)}><img alt="" src={PIC.get(a.id)} className="max-w-[78%] max-h-[82%] object-contain" /></button>)}</div>;
  return (
    <div className="space-y-4">
      {l && <div className="rounded-2xl bg-ui-fill px-4 py-1"><Row stack label={t.size}><Slider label={t.size} min={3} max={120} value={Math.min(120, l.size)} onChange={size => onPatch(l.id, { size })} /></Row>{ART[l.art]?.tint && <Row label={t.color}><ColorInput label={t.color} value={l.color} onChange={color => onPatch(l.id, { color })} /></Row>}<Row label={t.flip}><Button size="icon-sm" aria-label={t.flip} icon={<FlipHorizontal2 />} onClick={() => onPatch(l.id, { flip: !l.flip })} /></Row></div>}
      <Button fill icon={<ImagePlus />} onClick={onOwn}>{t.ownSticker}</Button>
      {grid(PEOPLE, 'grid-cols-5')}{grid(THINGS, 'grid-cols-5')}
      <div className="grid grid-cols-7 gap-1">{EMOJI.map(e => <button key={e} type="button" className={`${cell} text-[24px]`} onClick={() => onAdd(`emoji:${e}`)}>{e}</button>)}</div>
    </div>
  );
}
