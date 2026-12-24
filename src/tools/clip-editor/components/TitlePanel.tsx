import { Copy, Trash2 } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Chip, ColorInput, Dial, Field, Segmented, Select, TextArea, TextInput } from '../../../components/ui';
import { IDIOMAS_ANIM, type PlantillaId } from '../../../components/clipstudio/editor/animaciones';
import type { LabelLook } from '../../../lib/film/label';
import { STUDIO_FONTS } from '../../../lib/studioFonts';
import { ENTERS, newId, type Title } from '../lib/model';
import type { Playing } from '../lib/usePlayer';
import type { Project } from '../lib/useProject';

/** The ones that show the name of the channel. */
const NAMED: PlantillaId[] = ['banner', 'final'];
const LOOKS: LabelLook[] = ['edge', 'box', 'plain'], HEIGHTS = [0.16, 0.5, 0.82];

export function TitlePanel({ t, lang, project, playing, title: x }: { t: ToolProps['t']; lang: string; project: Project; playing: Playing; title: Title }) {
  const { edit, pick, length } = project, set = (next: Partial<Title>) => edit(f => ({ ...f, titles: f.titles.map(k => (k.id === x.id ? { ...k, ...next } : k)) }));
  return (
    <div className="space-y-5">
      {x.sticker ? <>
        {NAMED.includes(x.sticker.kind) && <Field label={t.channel}><TextInput aria-label={t.channel} maxLength={40} value={x.text} onChange={e => set({ text: e.target.value })} /></Field>}
        <Field label={t.words}><Select label={t.words} value={x.sticker.lang} onChange={lang => set({ sticker: { ...x.sticker!, lang } })} options={IDIOMAS_ANIM.map(l => ({ value: l.id, label: l.nombre }))} /></Field>
      </> : <>
        <TextArea aria-label={t.addTitle} autoFocus={x.text === t.titleNew} onFocus={e => { if (x.text === t.titleNew) e.target.select(); }} rows={2} maxLength={300} value={x.text} onChange={e => set({ text: e.target.value })} />
        <div className="flex items-center gap-2">
          <Select className="min-w-0 flex-1" label={t.font} value={x.font} onChange={font => set({ font })} options={STUDIO_FONTS.map(f => ({ value: f.family, label: f.family }))} />
          <ColorInput label={t.ui.color} value={x.ink} onChange={ink => set({ ink })} />
        </div>
        <Segmented fill label={t.look} value={x.look} onChange={look => set({ look })} options={LOOKS.map(l => ({ value: l, label: t[`look_${l}`] }))} />
      </>}
      <Dial label={t.size} show={(x.size * 100).toLocaleString(lang, { maximumFractionDigits: 0 })} min={0.03} max={0.4} step={0.005} value={x.size} onChange={size => set({ size })} />
      <Field label={t.place}><div className="flex gap-1.5">{HEIGHTS.map((y, i) => <Chip key={y} active={x.x === 0.5 && Math.abs(x.y - y) < 0.005} onClick={() => set({ x: 0.5, y })}>{t[`place_${['top', 'middle', 'bottom'][i]}`]}</Chip>)}</div></Field>
      {!x.sticker && <Field label={t.enter}><div className="flex flex-wrap gap-1.5">{ENTERS.map(k => <Chip key={k} active={x.enter === k} onClick={() => { set({ enter: k }); playing.pause(); playing.seek(x.start); setTimeout(playing.toggle, 60); }}>{t[`enter_${k}`]}</Chip>)}</div></Field>}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => set({ start: 0, end: length })}>{t.wholeFilm}</Button>
        <Button size="sm" icon={<Copy />} onClick={() => { const twin = { ...x, id: newId(), y: Math.min(0.95, x.y + 0.1) }; edit(f => ({ ...f, titles: [...f.titles, twin] })); pick({ kind: 'title', id: twin.id }); }}>{t.duplicate}</Button>
        <Button size="sm" icon={<Trash2 />} onClick={() => edit(f => ({ ...f, titles: f.titles.filter(k => k.id !== x.id) }))}>{t.ui.remove}</Button>
      </div>
    </div>
  );
}
