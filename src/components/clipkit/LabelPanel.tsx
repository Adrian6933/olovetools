import { useEffect } from 'react';
import { ImagePlus, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import type { Label, LabelLook } from '../../lib/film/label';
import { decodeFile } from '../../lib/decodeImage';
import { keep, kept } from '../../lib/keep';
import { STUDIO_FONTS } from '../../lib/studioFonts';
import { Button, ColorInput, Dial, Segmented, Select, TextInput, cx, toast, useFilePicker } from '../ui';

const LOGO = 'clip-logo', LOOKS: LabelLook[] = ['edge', 'box', 'plain'];

/** The channel's name, any text or a logo on top of the video. */
export function LabelPanel({ t, lang, label, onChange }: { t: ToolProps['t']; lang: string; label: Label; onChange: (next: Partial<Label>) => void }) {
  const pick = useFilePicker('image/*'), put = async (file: Blob, quiet = false) => { try { onChange({ logo: (await decodeFile(file as File, 512)).bitmap }); } catch { if (!quiet) toast(t.ui.fileBad.replace('{name}', (file as File).name ?? ''), 'error'); } };
  useEffect(() => { if (!label.logo) void kept<Blob>(LOGO).then(b => { if (b) void put(b, true); }, () => undefined); }, []);
  const choose = async () => { const [file] = await pick(); if (file) { await put(file); void keep(LOGO, file).catch(() => undefined); } };
  return (
    <div className="space-y-4">
      <div>
        <TextInput aria-label={t.labelText} value={label.text} maxLength={60} onChange={e => onChange({ text: e.target.value })} />
        <p className="pt-1.5 text-[13px] text-ui-muted">{t.labelHint}</p>
      </div>
      <div className="flex items-start gap-4">
        <div role="radiogroup" aria-label={t.labelSpot} className="grid w-27 shrink-0 grid-cols-3 gap-1 rounded-ui bg-ui-fill p-1.5">
          {Array.from({ length: 9 }, (_, i) => <button key={i} type="button" role="radio" aria-checked={label.spot === i} aria-label={`${t.labelSpot} ${i + 1}`} onClick={() => onChange({ spot: i })} className={cx('ui-focus h-7 rounded-md cursor-pointer transition', label.spot === i ? 'bg-acc' : 'bg-ui-fill-strong hover:opacity-70')} />)}
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <Select label={t.labelFont} value={label.font} onChange={font => onChange({ font })} options={STUDIO_FONTS.map(f => ({ value: f.family, label: f.family }))} />
          <div className="flex flex-wrap items-center gap-2">
            <ColorInput label={t.ui.color} value={label.ink} onChange={ink => onChange({ ink })} />
            {label.logo ? <Button size="sm" icon={<X />} onClick={() => { onChange({ logo: undefined }); void keep(LOGO, undefined).catch(() => undefined); }}>{t.logo}</Button> : <Button size="sm" icon={<ImagePlus />} onClick={() => void choose()}>{t.logo}</Button>}
          </div>
        </div>
      </div>
      <Segmented fill label={t.labelLook} value={label.look} onChange={look => onChange({ look })} options={LOOKS.map(l => ({ value: l, label: t[`look_${l}`] }))} />
      <Dial label={t.labelSize} show={label.size.toLocaleString(lang, { style: 'percent', maximumFractionDigits: 1 })} min={0.025} max={0.14} step={0.005} value={label.size} onChange={size => onChange({ size })} />
    </div>
  );
}
