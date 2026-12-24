import { Trash2 } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Dial, Switch } from '../../../components/ui';
import type { Track } from '../lib/model';
import type { Project } from '../lib/useProject';

export function TrackPanel({ t, lang, project, track: x }: { t: ToolProps['t']; lang: string; project: Project; track: Track }) {
  const { edit, film } = project, set = (next: Partial<Track>) => edit(f => ({ ...f, tracks: f.tracks.map(k => (k.id === x.id ? { ...k, ...next } : k)) }));
  const seconds = (n: number) => n.toLocaleString(lang, { style: 'unit', unit: 'second', unitDisplay: 'narrow', maximumFractionDigits: 1 }), silent = film.pieces.every(p => p.kind === 'image' || p.mute);
  return (
    <div className="space-y-5">
      <Dial label={t.volume} show={x.volume.toLocaleString(lang, { style: 'percent', maximumFractionDigits: 0 })} min={0} max={2} step={0.05} value={x.volume} onChange={volume => set({ volume })} />
      <Dial label={t.fadeIn} show={seconds(x.fadeIn)} min={0} max={8} step={0.5} value={x.fadeIn} onChange={fadeIn => set({ fadeIn })} />
      <Dial label={t.fadeOut} show={seconds(x.fadeOut)} min={0} max={8} step={0.5} value={x.fadeOut} onChange={fadeOut => set({ fadeOut })} />
      <label className="flex items-center justify-between gap-3 text-[14px]">{t.loop}<Switch label={t.loop} checked={x.loop} onChange={loop => set({ loop })} /></label>
      {film.pieces.some(p => p.kind === 'video') && <label className="flex items-center justify-between gap-3 text-[14px]">{t.onlySong}<Switch label={t.onlySong} checked={silent} onChange={mute => edit(f => ({ ...f, pieces: f.pieces.map(p => ({ ...p, mute })) }))} /></label>}
      <Button size="sm" icon={<Trash2 />} onClick={() => edit(f => ({ ...f, tracks: f.tracks.filter(k => k.id !== x.id) }))}>{t.ui.remove}</Button>
    </div>
  );
}
