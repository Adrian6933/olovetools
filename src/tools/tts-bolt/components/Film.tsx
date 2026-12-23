import { useEffect, useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, ColorInput, Progress, Segmented, cx, downloadBlob, toast, useFilePicker } from '../../../components/ui';
import { encodeMp4 } from '../../../lib/encode';
import { SHAPES, SKIES, drawFilm, getFonts, linesOf, type Look } from '../lib/film';
import type { Piece, Sound } from '../types';

/** A video ready to post: the voice, and its words appearing as they are said. */
export default function Film({ t, list, sound, name, onClose }: { t: ToolProps['t']; list: Array<{ piece: Piece; sound: Sound; raw: string }>; sound: AudioBuffer; name: string; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), canvas = useRef<HTMLCanvasElement>(null), [look, setLook] = useState<Look>({ shape: 'tall', sky: 0, photo: null, accent: '#ff6b57', few: 3 }), [busy, setBusy] = useState<number | null>(null), stop = useRef<AbortController | null>(null), pick = useFilePicker('image/*'), put = (p: Partial<Look>) => setLook(l => ({ ...l, ...p })), [w, h] = SHAPES[look.shape], total = sound.duration;
  useEffect(() => { box.current?.showModal(); void getFonts(list.map(x => x.raw).join('').slice(0, 200)); return () => stop.current?.abort(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const c = canvas.current!; c.width = w / 2; c.height = h / 2; const x = c.getContext('2d')!, lines = linesOf(list, look.few), t0 = performance.now(); let id = 0; const run = () => { drawFilm(x, look, lines, ((performance.now() - t0) / 1000) % total, total); id = requestAnimationFrame(run); }; run(); return () => cancelAnimationFrame(id); }, [look, list, w, h, total]);
  const save = async () => { const c = document.createElement('canvas'), fps = 30, job = stop.current = new AbortController(); c.width = w; c.height = h; const x = c.getContext('2d')!, lines = linesOf(list, look.few); setBusy(0); try { await getFonts(list.map(q => q.raw).join('').slice(0, 200)); downloadBlob(await encodeMp4({ canvas: c, frames: Math.ceil(total * fps), fps, audio: sound, signal: job.signal, draw: i => drawFilm(x, look, lines, i / fps, total), onProgress: setBusy }), `${name}.mp4`); } catch { if (!job.signal.aborted) toast(t.ui.failed, 'error'); } setBusy(null); };
  return (
    <dialog ref={box} aria-label={t.film} onClose={onClose} className="m-auto w-[min(52rem,calc(100vw-1.5rem))] max-w-none max-h-[92dvh] rounded-ui-xl bg-ui-raised text-ui-text p-5 sm:p-6 shadow-ui-pop backdrop:bg-black/50">
      <div className="flex items-center justify-between mb-4"><h2 className="font-display text-[20px] font-semibold">{t.film}</h2><Button size="icon" variant="ghost" icon={<X />} aria-label={t.ui.close} onClick={() => box.current?.close()} /></div>
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_17rem] gap-6">
        <div className="grid place-items-center h-[38dvh] sm:h-[60dvh] min-h-0"><canvas ref={canvas} role="img" aria-label={t.film} className="max-w-full max-h-[38dvh] sm:max-h-[60dvh] rounded-ui-lg" /></div>
        <div className="space-y-5"><Segmented fill label={t.shape} value={look.shape} onChange={shape => put({ shape })} options={[{ value: 'tall', label: '9:16' }, { value: 'square', label: '1:1' }, { value: 'wide', label: '16:9' }]} />
          <div><p className="text-[13px] text-ui-muted mb-2">{t.behind}</p><div role="group" aria-label={t.behind} className="grid grid-cols-4 gap-2">{SKIES.map((s, i) => <button key={i} type="button" aria-label={`${t.behind} ${i + 1}`} aria-pressed={!look.photo && look.sky === i} onClick={() => put({ sky: i, photo: null })} className={cx('ui-focus h-11 rounded-ui cursor-pointer', !look.photo && look.sky === i ? 'ring-2 ring-[var(--ui-accent)] ring-offset-2 ring-offset-ui-raised' : 'ring-1 ring-ui-border')} style={{ background: `linear-gradient(135deg,${s.join()})` }} />)}<button type="button" onClick={() => void pick().then(async f => { if (f[0]) try { put({ photo: await createImageBitmap(f[0]) }); } catch { toast(t.ui.fileBad, 'error'); } })} aria-label={t.ownPhoto} title={t.ownPhoto} className={cx('ui-focus col-span-2 h-11 rounded-ui grid place-items-center bg-ui-fill hover:bg-ui-fill-strong cursor-pointer', look.photo && 'ring-2 ring-[var(--ui-accent)]')}><ImagePlus className="w-5 h-5" /></button></div></div>
          <div><p className="text-[13px] text-ui-muted mb-2">{t.wordsAtOnce}</p><Segmented fill label={t.wordsAtOnce} value={String(look.few)} onChange={v => put({ few: +v })} options={['1', '3', '5'].map(value => ({ value, label: value }))} /></div>
          <div><p className="text-[13px] text-ui-muted mb-2">{t.wordColor}</p><ColorInput label={t.wordColor} value={look.accent} onChange={accent => put({ accent })} /></div>
          {busy === null ? <Button variant="primary" className="w-full" onClick={() => void save()}>{t.makeFilm}</Button> : <div className="space-y-2"><Progress label={t.ui.working} value={busy * 100} /><Button variant="ghost" className="w-full" onClick={() => stop.current?.abort()}>{t.cancel}</Button></div>}
        </div>
      </div>
    </dialog>
  );
}
