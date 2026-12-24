import { useEffect, useState } from 'react';
import { ChevronDown, Download, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { canFolder } from '../../lib/zip/out';
import { chapters } from '../../lib/clips/make';
import type { ReadyEntry } from '../../lib/clips/useClips';
import type { Done, Save, Way } from '../../lib/clips/useSave';
import { stamp } from '../../lib/film/time';
import { Button, Menu, MenuItem, Progress, copyText, cx, toast } from '../ui';

interface Props { t: ToolProps['t']; name: string; list: ReadyEntry[]; waiting: boolean; save: Save; sound: boolean; className?: string }

/** Saves them all: the usual thing in one tap and the other ways next to it. */
export function SaveBar({ t, name, list, waiting, save, sound, className }: Props) {
  const [folder, setFolder] = useState(false), { job, last } = save, one = list.length === 1, seconds = list.reduce((n, e) => n + (e.end ?? e.clip.seconds) - e.start, 0);
  useEffect(() => setFolder(canFolder()), []);
  const tell = (d: Done | null) => { if (!d) return; if (d.failed.length) toast(d.list.length && d.way !== 'one' ? t.someFailed.replace('{n}', String(d.failed.length)) : t.ui.failed, 'error', 7000); else toast(t.saved, 'success'); };
  const run = (way: Way) => void save.run(list, way, `${name}-${list.length}`).then(tell);
  const copy = async (text: string) => { toast((await copyText(text)) ? t.ui.copied : t.ui.failed, 'success'); };
  if (job) {
    const share = Object.values(job.at).reduce((n, f) => n + f, 0), all = job.way === 'one' ? share / job.total : (job.done + share) / job.total;
    return (
      <div className={cx('flex items-center gap-4', className)}>
        <div className="min-w-0 flex-1"><Progress label={job.way === 'one' ? t.joining : t.saving.replace('{a}', String(Math.min(job.total, job.done + 1))).replace('{b}', String(job.total))} value={Math.min(100, all * 100)} /></div>
        <Button size="icon" variant="ghost" aria-label={t.cancel} icon={<X />} onClick={save.cancel} />
      </div>
    );
  }
  const joined = last?.way === 'one' && !last.failed.length ? last.list : null;
  return (
    <div className={cx('flex flex-wrap items-center gap-x-4 gap-y-2', className)}>
      <p className="min-w-0 flex-1 text-[15px] tabular-nums"><span className="font-medium">{t.count.replace('{n}', String(list.length))}</span> <span className="text-ui-muted">{stamp(seconds)}</span></p>
      {joined && <Button size="sm" variant="ghost" onClick={() => void copy(chapters(joined, stamp))}>{t.copyChapters}</Button>}
      <div className="flex gap-px">
        <Button variant="primary" className={cx('h-13 px-6', 'rounded-e-none')} disabled={!list.length || waiting} icon={<Download />} onClick={() => run(one ? 'each' : 'zip')}>{one ? t.ui.download : t.downloadZip}</Button>
        <Menu side="top" trigger={p => <Button {...p} variant="primary" size="icon" className="h-13 rounded-s-none" aria-label={t.moreWays} disabled={!list.length || waiting} icon={<ChevronDown />} />}>
          {!one && <MenuItem onClick={() => run('one')}>{sound ? t.oneSound : t.oneVideo}</MenuItem>}
          {!one && <MenuItem onClick={() => run('each')}>{t.loose}</MenuItem>}
          {folder && <MenuItem onClick={() => run('folder')}>{t.toFolder}</MenuItem>}
          <MenuItem onClick={() => void copy(list.map(e => `${e.clip.who} - ${e.clip.title}\n${e.clip.link}`).join('\n\n'))}>{t.copyCredits}</MenuItem>
          <MenuItem onClick={() => void copy(list.map(e => e.clip.link).join('\n'))}>{t.copyLinks}</MenuItem>
        </Menu>
      </div>
    </div>
  );
}
