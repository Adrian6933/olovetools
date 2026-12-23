import type { ToolProps } from '../../../sites/props';
import { ColorInput, Dial, Segmented, Select } from '../../../components/ui';
import { STUDIO_FONTS } from '../../../lib/studioFonts';
import type { Look } from '../lib/look';

export default function LookPanel({ t, look, onChange }: { t: ToolProps['t']; look: Look; onChange: (l: Look) => void }) {
  const put = (p: Partial<Look>) => onChange({ ...look, ...p });
  return <div className="space-y-4"><Select label={t.typeface} value={look.font} onChange={font => put({ font })} options={STUDIO_FONTS.map(f => ({ value: f.family, label: f.family }))} /><Dial label={t.size} show={`${look.size} %`} min={3} max={12} step={0.5} value={look.size} onChange={size => put({ size })} /><Segmented fill label={t.backing} value={look.back} onChange={back => put({ back })} options={(['outline', 'box', 'none'] as const).map(v => ({ value: v, label: t[`back_${v}`] }))} /><Segmented fill label={t.place} value={look.place} onChange={place => put({ place })} options={(['top', 'middle', 'bottom'] as const).map(v => ({ value: v, label: t[`place_${v}`] }))} /><ColorInput label={t.ui.color} value={look.color} onChange={color => put({ color })} /></div>;
}
