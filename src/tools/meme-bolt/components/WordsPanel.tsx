import React from 'react';
import { AlignCenter, AlignLeft, AlignRight, Plus, X } from 'lucide-react';
import type { Layer, Meme, Words } from '../types';
import { INK } from '../lib/cast';
import { FONTS } from '../lib/text';
import { Button, ColorInput, Disclosure, Row, Segmented, Select, Slider, Switch, cx } from '../../../components/ui';
import { fontStack } from '../../../lib/studioFonts';

const LOOKS: Array<{ id: string; set: Partial<Words> }> = [
  { id: 'meme', set: { font: 'Anton', caps: true, color: '#ffffff', line: INK, lineWidth: 9, back: '' } }, { id: 'plain', set: { font: 'Bricolage Grotesque', caps: false, color: INK, lineWidth: 0, back: '' } },
  { id: 'label', set: { font: 'Inter', caps: false, color: '#ffffff', lineWidth: 0, back: INK } }, { id: 'sub', set: { font: 'Inter', caps: false, color: '#ffe14d', line: INK, lineWidth: 6, back: '' } }, { id: 'hand', set: { font: 'Caveat', caps: false, color: '#ff3b4e', line: '#ffffff', lineWidth: 6, back: '' } },
];
export function WordsPanel({ meme, selected, t, box, onSelect, onPatch, onAdd, onRemove }: { meme: Meme; selected: string; t: Record<string, string> & { ui: Record<string, string> }; box: React.RefObject<HTMLTextAreaElement | null>; onSelect: (id: string) => void; onPatch: (id: string, p: Partial<Layer>) => void; onAdd: () => void; onRemove: (id: string) => void }) {
  const texts = meme.layers.filter((l): l is Words => l.kind === 'text'), l = texts.find(q => q.id === selected), set = (p: Partial<Words>) => l && onPatch(l.id, p);
  return (
    <div className="space-y-3">
      {texts.map((q, i) => (
        <div key={q.id} className={cx('rounded-2xl bg-ui-fill transition-shadow', q.id === selected && 'shadow-[inset_0_0_0_2px_var(--ui-accent)]')}>
          <div className="flex items-start"><textarea ref={q.id === selected ? box : undefined} aria-label={`${t.text} ${i + 1}`} placeholder={t.writeHere} rows={Math.min(5, Math.max(1, Math.ceil(q.text.length / 30), q.text.split('\n').length))} value={q.text} onFocus={() => onSelect(q.id)} onChange={e => onPatch(q.id, { text: e.target.value })} className="flex-1 min-w-0 resize-none bg-transparent outline-none px-4 py-3 text-[16px] leading-snug" /><Button size="icon-sm" variant="ghost" className="m-1.5" aria-label={t.ui.remove} title={t.ui.remove} icon={<X />} onClick={() => onRemove(q.id)} /></div>
        </div>
      ))}
      <Button fill icon={<Plus />} onClick={onAdd}>{t.addText}</Button>
      {l && <div className="space-y-3 pt-1">
        <div className="grid grid-cols-5 gap-2">{LOOKS.map(({ id, set: p }) => <button key={id} type="button" aria-label={t[`look_${id}`]} title={t[`look_${id}`]} aria-pressed={l.font === p.font && l.color === p.color && l.back === p.back} onClick={() => set(p)} className="ui-focus h-14 rounded-xl grid place-items-center bg-[#8d93a3] aria-pressed:shadow-[0_0_0_2px_var(--color-ui-surface),0_0_0_4px_var(--ui-accent)]"><span className="text-[22px] leading-none px-1.5 py-1 rounded-md" style={{ fontFamily: fontStack(p.font!), fontWeight: 700, color: p.color, background: p.back || undefined, WebkitTextStroke: p.lineWidth ? `${p.lineWidth / 2}px ${p.line}` : undefined, paintOrder: 'stroke fill' }}>{p.caps ? 'AB' : 'Ab'}</span></button>)}</div>
        <Row label={t.font}><Select label={t.font} value={l.font} onChange={font => set({ font })} options={FONTS.map(f => ({ value: f.family, label: f.label }))} /></Row>
        <Row label={t.color}><ColorInput label={t.color} value={l.color} onChange={color => set({ color })} /></Row>
        <Row stack label={t.size}><Slider label={t.size} min={2} max={30} step={0.5} value={Math.min(30, l.size)} onChange={size => set({ size, h: Math.max(l.h, size * 2.6) })} /></Row>
        <Disclosure title={t.more}><div className="space-y-1">
          <Row stack label={t.outline}><Slider label={t.outline} min={0} max={20} value={l.lineWidth} onChange={lineWidth => set({ lineWidth })} /></Row>
          {l.lineWidth > 0 && <Row label={t.outlineColor}><ColorInput label={t.outlineColor} value={l.line} onChange={line => set({ line })} /></Row>}
          <Row label={t.backing}><Switch label={t.backing} checked={!!l.back} onChange={on => set({ back: on ? (l.color === '#ffffff' ? INK : '#ffffff') : '' })} /></Row>
          {l.back && <Row label={t.backingColor}><ColorInput label={t.backingColor} value={l.back} onChange={back => set({ back })} /></Row>}
          <Row label={t.align}><Segmented label={t.align} value={l.align} onChange={align => set({ align })} options={[{ value: 'left', ariaLabel: t.left, label: <AlignLeft className="w-4 h-4" /> }, { value: 'center', ariaLabel: t.center, label: <AlignCenter className="w-4 h-4" /> }, { value: 'right', ariaLabel: t.right, label: <AlignRight className="w-4 h-4" /> }]} /></Row>
          <Row label={t.caps}><Switch label={t.caps} checked={l.caps} onChange={caps => set({ caps })} /></Row>
        </div></Disclosure>
      </div>}
    </div>
  );
}
