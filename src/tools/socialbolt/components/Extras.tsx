import { ArrowDown, Music2 } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, downloadBlob, toast } from '../../../components/ui';
import type { Asset, ResolvedMedia } from '../types';
import type { Grab } from '../lib/useGrab';
import { filenameFor } from '../lib/socialApi';
import { Picture } from './Picture';

/** The rest of what a post carries: its song, its cover, the author's picture. */
export function Extras({ t, media, files, grab }: { t: ToolProps['t']; media: ResolvedMedia; files: Asset[]; grab: Grab }) {
  if (!files.length) return null;
  const save = async (a: Asset) => {
    const name = filenameFor(media, a, a.kind === 'audio' ? '' : a.id);
    try { downloadBlob(await grab.get(a, name), name); } catch { toast(t.err_download_failed, 'error'); }
  };
  return (
    <ul className="divide-y divide-ui-border">
      {files.map(a => {
        const label = a.kind === 'audio' ? t.song : t[a.labelKey];
        return (
          <li key={a.id} className="flex items-center gap-4 py-3">
            {a.kind === 'image' ? <Picture url={a.url} className="size-11 rounded-ui-sm object-cover bg-ui-fill" /> : <span className="grid size-11 place-items-center rounded-ui-sm bg-ui-fill"><Music2 className="size-5" aria-hidden /></span>}
            <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-medium">{label}{a.badge && a.kind === 'image' ? ` ${a.badge}` : ''}</span>{a.note && <span className="block truncate text-[13px] text-ui-muted">{a.note}</span>}</span>
            <Button size="icon" aria-label={`${t.ui.download}: ${label}`} icon={<ArrowDown />} disabled={grab.progress[a.url] !== undefined} onClick={() => void save(a)} />
          </li>
        );
      })}
    </ul>
  );
}
