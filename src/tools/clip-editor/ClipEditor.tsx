import { useEffect, useRef, useState } from 'react';
import { Download, LoaderCircle, Maximize, Mic, Music, Pause, Play, Plus, Redo2, Scissors, Sparkles, Trash2, Type, Undo2 } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, DropZone, Kbd, Menu, MenuItem, Segmented, Slider, Toaster, toast, useFilePicker, useShortcuts } from '../../components/ui';
import { stamp } from '../../lib/film/time';
import { useHandoffIntake } from '../../lib/useHandoff';
import { ExportDialog } from './components/ExportDialog';
import { PiecePanel } from './components/PiecePanel';
import { Stickers } from './components/Stickers';
import { Stage } from './components/Stage';
import { Timeline } from './components/Timeline';
import { TitlePanel } from './components/TitlePanel';
import { TrackPanel } from './components/TrackPanel';
import { Voice } from './components/Voice';
import { example } from './lib/example';
import { RATIOS, TITLE, clamp, lay, newId, split, type Ratio, type Title } from './lib/model';
import { usePlayer } from './lib/usePlayer';
import { trackOf, useProject } from './lib/useProject';

const SEEN = 'video/*,image/*,.mkv,.mov,.heic,.heif', HEARD = 'audio/*,.mp3,.m4a,.wav,.ogg,.opus,.flac', ALL = `${SEEN},${HEARD}`;

function Shape({ ratio }: { ratio: Ratio }) {
  const [w, h] = ratio.split(':').map(Number), k = 14 / Math.max(w, h);
  return <i aria-hidden className="inline-block rounded-[3px] border-2 border-current" style={{ width: Math.max(8, w * k), height: Math.max(8, h * k) }} />;
}

export default function ClipEditor({ lang, t }: ToolProps) {
  const project = useProject(name => toast(t.ui.fileBad.replace('{name}', name), 'error')), { film, edit, shelf, picked, pick, length } = project;
  const playing = usePlayer(film, shelf), { now, seek, toggle, pause, watch } = playing;
  const [zoom, setZoom] = useState(1), [saving, setSaving] = useState(false), [voice, setVoice] = useState(false), [gallery, setGallery] = useState(false), clock = useRef<HTMLSpanElement>(null), stage = useRef<HTMLDivElement>(null), voiceAt = useRef(0);
  const pickSeen = useFilePicker(SEEN, true), pickHeard = useFilePicker(HEARD, true), full = film.pieces.length > 0;
  const piece = picked?.kind === 'piece' ? film.pieces.find(p => p.id === picked.id) : undefined, title = picked?.kind === 'title' ? film.titles.find(x => x.id === picked.id) : undefined, track = picked?.kind === 'track' ? film.tracks.find(x => x.id === picked.id) : undefined;

  useHandoffIntake((file, _from, more) => void project.add([file, ...more]));
  useEffect(() => watch(time => { if (clock.current) clock.current.textContent = stamp(time, true); }), [watch, full]);

  const add = (files: File[]) => void project.add(files, piece?.id, now());
  const cut = () => { const next = split(film, now()); if (!next) { toast(t.noSplit); return; } edit(() => next.film); pick({ kind: 'piece', id: next.id }); };
  const remove = () => {
    if (!picked) return;
    const key = ({ piece: 'pieces', title: 'titles', track: 'tracks' } as const)[picked.kind];
    edit(f => ({ ...f, [key]: (f[key] as { id: string }[]).filter(x => x.id !== picked.id) }));
  };
  const write = () => { pause(); const id = newId(), start = Math.min(now(), Math.max(0, length - 1)); edit(f => ({ ...f, titles: [...f.titles, { ...TITLE, id, text: t.titleNew, start, end: Math.min(length, start + 3) }] })); pick({ kind: 'title', id }); seek(start + Math.min(0.6, (length - start) / 2)); };
  const stick = (x: Omit<Title, 'id' | 'start' | 'end'>, long: number) => { pause(); setGallery(false); const id = newId(), start = Math.min(now(), Math.max(0, length - 1)); edit(f => ({ ...f, titles: [...f.titles, { ...x, id, start, end: Math.min(length, start + long) }] })); pick({ kind: 'title', id }); seek(start + Math.min(1, (length - start) / 2)); };
  const say = async (file: File) => { setVoice(false); pause(); const [s] = await project.load([file]); if (!s) return; const x = trackOf(s, voiceAt.current, 1); edit(f => ({ ...f, tracks: [...f.tracks, x] })); pick({ kind: 'track', id: x.id }); };
  const sample = async () => { const { files, film: make } = await example([t.example1, t.example2, t.example3]), got = await project.load(files); if (got.length === files.length) project.reset(make(got.map(s => s.id))); };
  const step = (by: number) => { pause(); seek(clamp(now() + by, 0, length)); };
  const jump = (way: 1 | -1) => { const marks = [0, ...lay(film.pieces).map(s => s.end)], at = now(), to = way > 0 ? marks.find(m => m > at + 0.05) : marks.filter(m => m < at - 0.05).at(-1); if (to !== undefined) { pause(); seek(to); } };
  useShortcuts(full && !saving ? {
    space: toggle, s: cut, t: write, delete: remove, backspace: remove, escape: () => pick(null),
    arrowleft: () => step(-1 / 30), arrowright: () => step(1 / 30), 'shift+arrowleft': () => step(-1), 'shift+arrowright': () => step(1), arrowup: () => jump(-1), arrowdown: () => jump(1),
    'mod+z': project.undo, 'shift+mod+z': project.redo, 'mod+y': project.redo,
  } : {});

  if (!full) return (
    <>
      <Toaster closeLabel={t.ui.close} />
      <DropZone accept={ALL} multiple acceptPaste windowDrop onFiles={add} title={t.dropTitle} hint={t.dropHint} buttonLabel={t.ui.chooseFiles} dropLabel={t.ui.dropNow} icon={project.loading > 0 || !project.ready ? <LoaderCircle className="animate-spin" /> : undefined} />
      <div className="mt-4 text-center"><Button variant="ghost" onClick={() => void sample()}>{t.ui.tryExample}</Button></div>
    </>
  );

  return (
    <div className="space-y-3">
      <Toaster closeLabel={t.ui.close} top />
      <DropZone accept={ALL} multiple acceptPaste windowDrop onFiles={add} dropLabel={t.ui.dropNow}>
        <div className="flex flex-wrap items-center gap-2">
          <Menu align="start" trigger={p => <Button {...p} aria-label={t.add} icon={project.loading > 0 ? <LoaderCircle className="animate-spin" /> : <Plus />}><span className="hidden sm:inline">{t.add}</span></Button>}>
            <MenuItem onClick={() => void pickSeen().then(add)}>{t.addSeen}</MenuItem>
            <MenuItem onClick={() => void pickHeard().then(add)}>{t.addSong}</MenuItem>
            <MenuItem hint="T" onClick={write}>{t.addTitle}</MenuItem>
            <MenuItem onClick={() => setGallery(true)}>{t.addSticker}</MenuItem>
            <MenuItem onClick={() => { pause(); setVoice(true); }}>{t.addVoice}</MenuItem>
            <MenuItem onClick={() => { if (window.confirm(t.startOverAsk)) project.clear(); }}>{t.startOver}</MenuItem>
          </Menu>
          <div className="flex">
            <Button size="icon" variant="ghost" aria-label={t.ui.undo} title={t.ui.undo} disabled={!project.canUndo} icon={<Undo2 />} onClick={project.undo} />
            <Button size="icon" variant="ghost" aria-label={t.ui.redo} title={t.ui.redo} disabled={!project.canRedo} icon={<Redo2 />} onClick={project.redo} />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Menu trigger={p => <Button {...p} aria-label={`${t.ratio} ${film.ratio}`} icon={<Shape ratio={film.ratio} />}><span className="hidden sm:inline">{film.ratio}</span></Button>}>
              {RATIOS.map(r => <MenuItem key={r} active={film.ratio === r} hint={t[`ratio_${r.replace(':', '_')}`]} onClick={() => edit(f => ({ ...f, ratio: r }))}>{r}</MenuItem>)}
            </Menu>
            <Button variant="primary" icon={<Download />} onClick={() => { pause(); setSaving(true); }}>{t.export}</Button>
          </div>
        </div>
      </DropZone>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div ref={stage} className="flex min-w-0 flex-col gap-2 [&:fullscreen]:bg-black [&:fullscreen]:p-3">
          <Stage project={project} playing={playing} label={t.picture} className="max-h-[46dvh] lg:h-[52dvh] lg:max-h-none [:fullscreen>&]:h-auto [:fullscreen>&]:max-h-none [:fullscreen>&]:flex-1" />
          <div className="flex items-center gap-1 rounded-ui-lg bg-ui-surface p-1.5 shadow-ui-card">
            <Button size="icon" variant="ghost" aria-label={t.split} title={`${t.split} (S)`} icon={<Scissors />} onClick={cut} />
            <Button size="icon" variant="ghost" aria-label={t.addTitle} title={`${t.addTitle} (T)`} icon={<Type />} onClick={write} />
            <Button size="icon" variant="ghost" aria-label={t.addSong} title={t.addSong} icon={<Music />} onClick={() => void pickHeard().then(add)} />
            <Button size="icon" variant="ghost" aria-label={t.ui.remove} title={t.ui.remove} disabled={!picked} icon={<Trash2 />} onClick={remove} />
            <div className="mx-auto flex items-center gap-2 text-[14px] tabular-nums">
              <button type="button" aria-label={playing.playing ? t.pause : t.play} onClick={toggle} className="ui-focus flex size-10 items-center justify-center rounded-full bg-acc text-acc-ink active:scale-95">{playing.playing ? <Pause className="size-5 fill-current" /> : <Play className="ml-0.5 size-5 fill-current" />}</button>
              <span><span ref={clock} className="font-medium">0:00.0</span><span className="hidden text-ui-muted sm:inline">{` / ${stamp(length, true)}`}</span></span>
            </div>
            <div className="hidden w-28 px-1 sm:block"><Slider label={t.zoomLine} min={0} max={1} step={0.01} value={Math.log(zoom) / Math.log(40)} onChange={v => setZoom(40 ** v)} /></div>
            <Button size="icon" variant="ghost" aria-label={t.fullscreen} title={t.fullscreen} icon={<Maximize />} onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen?.())} />
          </div>
        </div>
        <aside className="row-start-3 rounded-ui-lg bg-ui-surface p-4 shadow-ui-card lg:row-start-auto lg:max-h-[calc(52dvh+3.75rem)] lg:overflow-y-auto">
          {gallery ? <Stickers t={t} lang={lang} onPick={stick} onClose={() => setGallery(false)} />
            : piece ? <PiecePanel key={piece.id} t={t} lang={lang} project={project} playing={playing} piece={piece} />
            : title ? <TitlePanel key={title.id} t={t} lang={lang} project={project} playing={playing} title={title} />
            : track ? <TrackPanel key={track.id} t={t} lang={lang} project={project} track={track} />
            : <div className="space-y-4">
              <p className="text-[15px]">{t.nothing}</p>
              <Segmented fill label={t.ratio} value={film.ratio} onChange={ratio => edit(f => ({ ...f, ratio }))} options={RATIOS.map(r => ({ value: r, label: r }))} />
              <div className="flex flex-col gap-2">
                <Button icon={<Type />} onClick={write}>{t.addTitle}</Button>
                <Button icon={<Music />} onClick={() => void pickHeard().then(add)}>{t.addSong}</Button>
                <Button icon={<Sparkles />} onClick={() => setGallery(true)}>{t.addSticker}</Button>
                <Button icon={<Mic />} onClick={() => { pause(); setVoice(true); }}>{t.addVoice}</Button>
              </div>
              <ul className="hidden space-y-1.5 text-[13px] text-ui-muted lg:block">{([[t.keyPlay, t.keySpace], [t.split, 'S'], [t.addTitle, 'T'], [t.keyFrame, '← →'], [t.keyPiece, '↑ ↓']] as const).map(([what, key]) => <li key={what} className="flex items-center justify-between gap-3">{what}<Kbd>{key}</Kbd></li>)}</ul>
            </div>}
        </aside>
        <div className="min-w-0 space-y-3 lg:col-span-2">
          {voice && <Voice t={t} onStart={() => { voiceAt.current = now() >= length - 0.1 ? 0 : now(); if (!playing.playing) toggle(); }} onDone={f => void say(f)} onClose={() => setVoice(false)} />}
          <Timeline t={t} lang={lang} project={project} playing={playing} zoom={zoom} />
        </div>
      </div>
      {saving && <ExportDialog t={t} lang={lang} project={project} playing={playing} onClose={() => setSaving(false)} />}
    </div>
  );
}
