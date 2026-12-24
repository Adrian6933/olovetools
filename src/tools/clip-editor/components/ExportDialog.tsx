import { useEffect, useRef } from 'react';
import { Download, FileArchive, ImageDown, Music, X, Zap } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Field, NextSteps, Progress, Segmented, TextInput, usePersisted } from '../../../components/ui';
import { stamp } from '../../../lib/film/time';
import { downloadBlob, formatBytes } from '../../../lib/download';
import { asItIs, sheetOf } from '../lib/model';
import { smoothest, snapshot } from '../lib/render';
import { sizeOf, useExport, type Quality } from '../lib/useExport';
import type { Playing } from '../lib/usePlayer';
import type { Project } from '../lib/useProject';

const SHORTS = [720, 1080, 1440, 2160], NAMES: Record<number, string> = { 720: '720p', 1080: '1080p', 1440: '2K', 2160: '4K' }, FPS = [0, 30, 60];

export function ExportDialog({ t, lang, project, playing, onClose }: { t: ToolProps['t']; lang: string; project: Project; playing: Playing; onClose: () => void }) {
  const { film, edit, shelf, length } = project, ref = useRef<HTMLDialogElement>(null), name = film.name || shelf[film.pieces[0]?.src]?.name || 'video';
  const [q, setQ] = usePersisted<Quality>('clip-editor:quality', { short: 1080, fps: 0 }, v => SHORTS.includes((v as Quality)?.short) && FPS.includes((v as Quality)?.fps));
  const { job, made, failed, run, cancel } = useExport(film, shelf, name), plain = asItIs(film, shelf[film.pieces[0]?.src]), size = sheetOf(film.ratio, q.short);
  const go = (what: Parameters<typeof run>[0]) => { playing.pause(); void run(what, q, length); };
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} aria-label={t.exportTitle} onClose={onClose} onCancel={e => { if (job) e.preventDefault(); }} onClick={e => { if (e.target === ref.current && !job) ref.current?.close(); }}
      className="m-auto max-h-[96dvh] w-[min(30rem,calc(100vw-1rem))] overflow-y-auto rounded-ui-xl bg-ui-bg p-0 text-ui-text backdrop:bg-black/60">
      <div className="space-y-5 p-5 sm:p-6">
        <header className="flex items-center gap-3"><h2 className="flex-1 text-lg font-semibold">{t.exportTitle}</h2><Button size="icon" variant="ghost" disabled={!!job} aria-label={t.ui.close} icon={<X />} onClick={() => ref.current?.close()} /></header>
        {job ? <div className="space-y-4 py-4 text-center">
          <p className="text-4xl font-semibold tabular-nums">{job.at.toLocaleString(lang, { style: 'percent', maximumFractionDigits: 0 })}</p>
          <Progress value={job.at * 100} label={t.saving} />
          <p className="text-[14px] text-ui-muted">{job.left === null ? t.saving : t.timeLeft.replace('{t}', stamp(Math.ceil(job.left)))}</p>
          <Button onClick={cancel}>{t.cancel}</Button>
        </div> : <>
          <Field label={t.ui.fileName}><TextInput aria-label={t.ui.fileName} value={film.name} placeholder={name} maxLength={80} onChange={e => { const { value } = e.target; edit(f => ({ ...f, name: value })); }} /></Field>
          <Field label={t.quality}><Segmented fill label={t.quality} value={String(q.short)} onChange={v => setQ({ ...q, short: Number(v) })} options={SHORTS.map(s => ({ value: String(s), label: NAMES[s] }))} /></Field>
          <Field label={t.fps}><Segmented fill label={t.fps} value={String(q.fps)} onChange={v => setQ({ ...q, fps: Number(v) })} options={FPS.map(f => ({ value: String(f), label: f ? String(f) : t.ui.auto }))} /></Field>
          <div className="space-y-2">
            <Button variant="primary" className="w-full" icon={<Download />} onClick={() => go('video')}>{t.saveVideo}</Button>
            <p className="text-center text-[13px] text-ui-muted tabular-nums">{`MP4, ${size.width} × ${size.height}, ${q.fps || smoothest(film, shelf)} fps, ${stamp(length)}, ~${formatBytes(sizeOf(film, shelf, q, length), lang)}`}</p>
          </div>
          {plain && <button type="button" onClick={() => go('copy')} className="ui-focus flex w-full items-start gap-3 rounded-ui-lg bg-ui-fill p-4 text-left hover:bg-ui-fill-strong"><Zap className="mt-0.5 size-5 shrink-0 text-acc-text" /><span><b className="block text-[15px] font-semibold">{t.copy}</b><span className="text-[13px] text-ui-muted">{t.copyHint}</span></span></button>}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" icon={<Music />} onClick={() => go('sound')}>{t.onlySound}</Button>
            {film.pieces.length > 1 && <Button size="sm" icon={<FileArchive />} onClick={() => go('pieces')}>{t.eachPiece}</Button>}
            <Button size="sm" icon={<ImageDown />} onClick={() => { const c = playing.canvas.current; if (c) void snapshot(c).then(b => downloadBlob(b, `${name}.png`)); }}>{t.thisPicture}</Button>
          </div>
          {failed && <p role="alert" className="rounded-ui bg-ui-fill p-3 text-[14px]">{t.exportFailed}</p>}
          {made && <div className="space-y-3 border-t border-ui-border pt-4">
            <p role="status" className="text-[15px] font-medium">{t.saved.replace('{name}', made.name)}{made.bytes ? <span className="text-ui-muted"> {formatBytes(made.bytes, lang)}</span> : null}</p>
            {made.blob && made.what !== 'sound' && <NextSteps t={t} lang={lang} from="clip-editor" steps={[['subtitles-bolt', 'nextSubtitles'], ['gif-bolt', 'nextGif'], ['framebolt', 'nextFrames']]} getResult={async () => ({ blob: made.blob!, name: made.name })} />}
          </div>}
        </>}
      </div>
    </dialog>
  );
}
