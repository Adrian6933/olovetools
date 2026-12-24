import type { ToolProps } from '../../sites/props';
import type { Want } from '../../lib/clips/make';
import type { Entry } from '../../lib/clips/useClips';
import { Select } from '../ui';

/** The qualities there are among all the clips. */
export function Quality({ t, list, want, onChange }: { t: ToolProps['t']; list: Entry[]; want: Want; onChange: (w: Want) => void }) {
  const all = list.flatMap(e => e.clip?.qualities ?? []), heights = [...new Set(all.filter(q => !q.hevc && q.height).map(q => q.height))].sort((a, b) => b - a);
  const options = [{ value: 'best', label: t.best }, ...(all.some(q => q.hevc) ? [{ value: 'sharp', label: t.sharp }] : []), ...heights.slice(1).map(h => ({ value: String(h), label: `${h}p` }))];
  const now = String(want);
  return <Select label={t.quality} value={options.some(o => o.value === now) ? now : 'best'} onChange={v => onChange(v === 'best' || v === 'sharp' ? v : Number(v))} options={options} />;
}
