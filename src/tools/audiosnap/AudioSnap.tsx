import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FileAudio, Minus, Pause, Play, Plus, Redo2, Repeat, Scissors, Trash2, Undo2, VolumeX } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Chip, DropZone, Group, NextSteps, Row, Segmented, Select, Slider, Switch, Toaster, clock, cx, downloadBlob, formatBytes, toast, useFilePicker, useHashMode, useShortcuts, useUndo } from '../../components/ui';
import { useHandoffIntake } from '../../lib/useHandoff';
import { encodeSound, resample, soundFormats, type SoundFormat } from '../../lib/sound';
import { decodeAudioFile } from './lib/audio';
import { NO_FX, applyFx, compose, cutRange, keepRange, lengthOf, loudParts, muteRange, peaksOf, type Fx, type Piece } from './lib/clip';
import { Wave, type Range } from './components/Wave';
import { Recorder } from './components/Recorder';

const ACCEPT = 'audio/*,video/*,.mp3,.wav,.m4a,.ogg,.opus,.flac,.aac,.webm,.mp4,.mov';
const NAMES: Record<SoundFormat, string> = { mp3: 'MP3', m4a: 'M4A', m4r: 'M4R', wav: 'WAV', ogg: 'Opus', flac: 'FLAC' };

export default function AudioSnap({ lang, t }: ToolProps) {
  const ui = t.ui;
  const [mode, setMode] = useHashMode(['file', 'record'] as const, 'file');
  const [name, setName] = useState('');
  const [sources, setSources] = useState<AudioBuffer[]>([]);
  const edit = useUndo<Piece[]>([], 0);
  const [busy, setBusy] = useState('');
  const [sel, setSel] = useState<Range | null>(null);
  const [view, setView] = useState<Range>({ a: 0, b: 1 });
  const [head, setHead] = useState(0);
  const [fx, setFx] = useState<Fx>(NO_FX);
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(false);
  const [raw, setRaw] = useState(false);
  const [formats, setFormats] = useState<SoundFormat[]>(['mp3', 'wav']);
  const [format, setFormat] = useState<SoundFormat>('mp3');
  const [kbps, setKbps] = useState('192');
  const [saved, setSaved] = useState(0);
  const pick = useFilePicker(ACCEPT);
  const audio = useRef<{ ctx: AudioContext; node: AudioBufferSourceNode | null; raf: number } | null>(null);
  const cache = useRef<{ key: string; buffer: AudioBuffer } | null>(null);

  const pieces = edit.value;
  const clip = useMemo(() => (sources.length && pieces.length ? compose(sources, pieces) : null), [sources, pieces]);
  const peaks = useMemo(() => (clip ? peaksOf(clip) : null), [clip]);
  const duration = clip?.duration ?? 0;
  const range = sel ?? { a: 0, b: duration };
  const outLength = (range.b - range.a) / fx.speed;

  useEffect(() => { soundFormats().then(setFormats).catch(() => undefined); }, []);
  const halt = useCallback(() => { const a = audio.current; if (a) { cancelAnimationFrame(a.raf); if (a.node) { a.node.onended = null; try { a.node.stop(); } catch { /* already stopped */ } a.node = null; } } setPlaying(false); }, []);
  useEffect(() => () => { halt(); void audio.current?.ctx.close(); }, [halt]);
  useEffect(() => { setView({ a: 0, b: Math.max(0.1, duration) }); setHead(h => Math.min(h, duration)); }, [duration]);
  useEffect(() => halt, [fx, clip, raw, halt]);

  const open = useCallback(async (f: File) => {
    halt(); setBusy(t.decodingLabel);
    try { const { buffer } = await decodeAudioFile(f); setSources([buffer]); edit.reset([{ src: 0, from: 0, to: buffer.duration }]); setName(f.name.replace(/\.[^.]+$/, '')); setSel(null); setHead(0); setFx(NO_FX); setSaved(0); setMode('file'); }
    catch { toast.error(t.errorDecode); } finally { setBusy(''); }
  }, [t]); // eslint-disable-line react-hooks/exhaustive-deps
  useHandoffIntake(f => void open(f));
  const join = async () => {
    const f = (await pick())[0];
    if (!f) return;
    setBusy(t.decodingLabel);
    try { let { buffer } = await decodeAudioFile(f); if (buffer.sampleRate !== sources[0].sampleRate) buffer = await resample(buffer, sources[0].sampleRate); setSources(s => [...s, buffer]); edit.set([...pieces, { src: sources.length, from: 0, to: buffer.duration }]); setSel(null); }
    catch { toast.error(t.errorDecode); } finally { setBusy(''); }
  };

  const render = async (r: Range, f: Fx): Promise<AudioBuffer> => {
    const key = JSON.stringify([pieces, sources.length, r, f]);
    if (cache.current?.key === key) return cache.current.buffer;
    const part = r.a <= 0.0005 && r.b >= duration - 0.0005 ? clip! : compose([clip!], [{ src: 0, from: r.a, to: r.b }]);
    const buffer = JSON.stringify(f) === JSON.stringify(NO_FX) ? part : await applyFx(part, f);
    cache.current = { key, buffer };
    return buffer;
  };
  const play = async () => {
    if (!clip || busy) return;
    if (playing) { halt(); return; }
    audio.current ??= { ctx: new AudioContext(), node: null, raf: 0 };
    const a = audio.current;
    await a.ctx.resume();
    const f = raw ? NO_FX : fx, r = range, buffer = await render(r, f);
    const from = head > r.a + 0.01 && head < r.b - 0.05 ? (head - r.a) / f.speed : 0;
    const node = a.ctx.createBufferSource();
    node.buffer = buffer; node.loop = loop; node.connect(a.ctx.destination);
    const t0 = a.ctx.currentTime - from;
    node.onended = () => { halt(); setHead(r.a); };
    a.node = node; node.start(0, from); setPlaying(true);
    const tick = () => { const p = a.ctx.currentTime - t0; setHead(Math.min(r.b, r.a + (loop ? p % buffer.duration : p) * f.speed)); a.raf = requestAnimationFrame(tick); };
    tick();
  };

  const change = (next: Piece[], at = 0) => { if (!lengthOf(next)) { toast.error(t.errorTooShort); return; } halt(); edit.set(next); setSel(null); setHead(at); };
  const pauses = () => {
    const parts = loudParts(clip!, 0.5);
    const total = parts.reduce((s, [a, b]) => s + b - a, 0);
    if (!parts.length || duration - total < 0.15) { toast.info(t.noPauses); return; }
    change(parts.flatMap(([a, b]) => keepRange(pieces, a, b)));
    toast.success(t.pausesGone.replace('{n}', (duration - total).toFixed(1)));
  };
  const ringtone = () => {
    const a = sel?.a ?? Math.min(head, Math.max(0, duration - 5));
    setSel({ a, b: Math.min(duration, a + 30) }); setFx(f => ({ ...f, fadeIn: 0.3, fadeOut: 1.5 }));
    if (formats.includes('m4r')) setFormat('m4r');
    toast.success(t.ringtoneReady);
  };
  const make = async () => { const b = await render(range, fx); return encodeSound(b, format, Number(kbps), { title: name }); };
  const save = async () => { setBusy(t.exportingLabel); try { const blob = await make(); setSaved(blob.size); downloadBlob(blob, `${name}${sel || edit.canUndo ? '-edit' : ''}.${format}`); } catch { toast.error(t.errorExport); } finally { setBusy(''); } };
  const zoom = (k: number) => { const span = Math.min(duration, Math.max(0.05, (view.b - view.a) * k)), mid = sel ? (sel.a + sel.b) / 2 : head >= view.a && head <= view.b ? head : (view.a + view.b) / 2, a = Math.min(duration - span, Math.max(0, mid - span / 2)); setView({ a, b: a + span }); };
  const put = <K extends keyof Fx>(k: K, v: Fx[K]) => setFx(f => ({ ...f, [k]: v }));

  useShortcuts({
    ' ': () => void play(), 'mod+z': () => { halt(); edit.undo(); }, 'shift+mod+z': () => { halt(); edit.redo(); },
    delete: () => { if (sel) change(cutRange(pieces, sel.a, sel.b), sel.a); }, backspace: () => { if (sel) change(cutRange(pieces, sel.a, sel.b), sel.a); },
    escape: () => setSel(null), i: () => clip && setSel({ a: head, b: Math.max(head + 0.05, sel?.b ?? duration) }), o: () => clip && setSel({ a: Math.min(sel?.a ?? 0, head - 0.05), b: head }), 'mod+a': () => clip && setSel({ a: 0, b: duration }),
  });

  if (mode === 'record') return <><Toaster closeLabel={ui.close} />{busy ? <p className="py-24 text-center text-ui-muted">{busy}</p> : <Recorder t={t} onDone={f => void open(f)} />}</>;
  if (!clip || !peaks) return <><Toaster closeLabel={ui.close} /><DropZone accept={ACCEPT} onFiles={f => void open(f[0])} icon={<FileAudio />} title={busy || t.dropTitle} hint={t.dropHint2} buttonLabel={ui.chooseFile} dropLabel={ui.dropNow} className="min-h-[24rem]" /><div className="mt-4 text-center"><Button variant="ghost" onClick={() => setMode('record')}>{t.recordInstead}</Button></div></>;

  const ticks = (() => { const span = view.b - view.a, step = [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800].find(s => span / s <= 8) ?? 3600; return Array.from({ length: Math.ceil(span / step) + 1 }, (_, i) => (Math.ceil(view.a / step) + i) * step).filter(x => x < view.b); })();
  const lossy = format !== 'wav' && format !== 'flac';
  return (
    <div className="space-y-5">
      <Toaster closeLabel={ui.close} />
      <section className="rounded-[2rem] bg-ui-surface shadow-ui-card overflow-hidden">
        <div className="flex items-center gap-2 px-5 pt-4">
          <input value={name} onChange={e => setName(e.target.value)} aria-label={ui.fileName} className="ui-focus min-w-0 flex-1 bg-transparent text-[15px] font-medium outline-none truncate rounded" />
          <Button size="icon-sm" variant="ghost" aria-label={ui.undo} title={ui.undo} disabled={!edit.canUndo} icon={<Undo2 />} onClick={() => { halt(); setSel(null); edit.undo(); }} />
          <Button size="icon-sm" variant="ghost" aria-label={ui.redo} title={ui.redo} disabled={!edit.canRedo} icon={<Redo2 />} onClick={() => { halt(); setSel(null); edit.redo(); }} />
          <Button size="sm" variant="ghost" onClick={() => { halt(); setSources([]); edit.reset([]); }}>{t.otherAudio}</Button>
        </div>
        <Wave className="h-48 sm:h-64 mx-4 mt-3" peaks={peaks} duration={duration} rate={clip.sampleRate} view={view} onView={setView} sel={sel} onSel={r => { halt(); setSel(r); if (r) setHead(r.a); }} head={head} onHead={h => { halt(); setHead(h); }} fadeIn={fx.fadeIn} fadeOut={fx.fadeOut} label={t.label_trim} />
        <div dir="ltr" aria-hidden="true" className="relative h-6 mx-4 mt-1.5 text-[11px] text-ui-subtle tabular-nums">{ticks.map(x => <span key={x} className="absolute -translate-x-1/2 first:translate-x-0" style={{ left: `${((x - view.a) / (view.b - view.a)) * 100}%` }}>{clock(x, view.b - view.a < 8)}</span>)}</div>

        <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-t border-ui-border min-h-16">
          {sel ? <>
            <Button size="sm" variant="primary" icon={<Scissors />} onClick={() => change(keepRange(pieces, sel.a, sel.b))}>{t.keepOnly}</Button>
            <Button size="sm" icon={<Trash2 />} onClick={() => change(cutRange(pieces, sel.a, sel.b), sel.a)}>{t.cutOut}</Button>
            <Button size="sm" icon={<VolumeX />} onClick={() => change(muteRange(pieces, sel.a, sel.b), sel.a)}>{t.silenceIt}</Button>
            <span className="text-[13px] text-ui-muted tabular-nums ms-1">{clock(sel.a)} – {clock(sel.b)}</span>
          </> : <p className="text-sm text-ui-muted">{t.selectTip}</p>}
          <span className="ms-auto flex items-center gap-0.5"><Button size="icon-sm" variant="ghost" aria-label={t.zoomOut} title={t.zoomOut} icon={<Minus />} onClick={() => zoom(2)} /><Button size="sm" variant="ghost" onClick={() => setView({ a: 0, b: duration })}>{t.zoomFit}</Button><Button size="icon-sm" variant="ghost" aria-label={t.zoomIn} title={t.zoomIn} icon={<Plus />} onClick={() => zoom(0.5)} /></span>
        </div>
      </section>

      <div className="flex items-center justify-center gap-4">
        <Button size="icon" variant="ghost" aria-label={t.transportLoop} title={t.transportLoop} aria-pressed={loop} className={cx(loop && 'text-acc-text bg-acc/12')} icon={<Repeat />} onClick={() => { halt(); setLoop(!loop); }} />
        <button type="button" onClick={() => void play()} aria-label={t.transportPlay} title={t.transportPlay} className="ui-focus grid place-items-center w-16 h-16 rounded-full bg-acc text-acc-ink cursor-pointer active:scale-95 transition-transform">{playing ? <Pause className="w-6 h-6" fill="currentColor" /> : <Play className="w-6 h-6 translate-x-0.5" fill="currentColor" />}</button>
        <span className="tabular-nums text-sm text-ui-muted w-24">{clock(head)} / {clock(duration, false)}</span>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        <Chip active={false} onClick={pauses}>{t.removePauses}</Chip>
        <Chip active={false} onClick={ringtone}>{t.ringtone}</Chip>
        <Chip active={false} onClick={() => void join()}>{t.addAudio}</Chip>
        <Chip active={raw} onClick={() => setRaw(!raw)} title={t.compareHint}>{t.hearOriginal}</Chip>
      </div>

      <div className="grid gap-5 md:grid-cols-2 items-start">
        <Group>
          <Row stack label={t.volume} value={`${fx.volume > 0 ? '+' : ''}${fx.volume} dB`}><Slider label={t.volume} min={-24} max={24} step={1} value={fx.volume} onChange={v => put('volume', v)} /></Row>
          <Row stack label={t.fadeInLabel} value={`${fx.fadeIn} s`}><Slider label={t.fadeInLabel} min={0} max={10} step={0.1} value={fx.fadeIn} onChange={v => put('fadeIn', Math.min(v, outLength / 2))} /></Row>
          <Row stack label={t.fadeOutLabel} value={`${fx.fadeOut} s`}><Slider label={t.fadeOutLabel} min={0} max={10} step={0.1} value={fx.fadeOut} onChange={v => put('fadeOut', Math.min(v, outLength / 2))} /></Row>
          <Row stack label={t.speedLabel} value={`${fx.speed}×`}><Slider label={t.speedLabel} min={0.5} max={2} step={0.05} value={fx.speed} onChange={v => put('speed', v)} /></Row>
          <Row stack label={t.pitch} value={`${fx.pitch > 0 ? '+' : ''}${fx.pitch}`}><Slider label={t.pitch} min={-12} max={12} step={1} value={fx.pitch} onChange={v => put('pitch', v)} /></Row>
        </Group>
        <div className="space-y-5">
          <Group>
            <Row label={t.voice} hint={t.voiceHint}><Switch label={t.voice} checked={fx.voice} onChange={v => put('voice', v)} /></Row>
            <Row label={t.even} hint={t.evenHint}><Switch label={t.even} checked={fx.even} onChange={v => put('even', v)} /></Row>
            <Row label={t.reverse}><Switch label={t.reverse} checked={fx.reverse} onChange={v => put('reverse', v)} /></Row>
            <Row label={t.micMono}><Switch label={t.micMono} checked={fx.mono} onChange={v => put('mono', v)} /></Row>
          </Group>
          <Group footer={format === 'm4r' ? t.m4rHint : undefined}>
            <Row label={t.formatLabel}><Select label={t.formatLabel} value={format} onChange={setFormat} options={formats.map(f => ({ value: f, label: f === 'm4r' ? t.m4rLabel : NAMES[f] }))} /></Row>
            {lossy && <Row label={t.bitrateLabel}><Segmented label={t.bitrateLabel} value={kbps} onChange={setKbps} options={['128', '192', '320'].map(v => ({ value: v, label: v }))} /></Row>}
            <div className="p-4 space-y-2"><Button fill variant="primary" disabled={!!busy} onClick={() => void save()}>{busy || `${sel ? t.saveSelection : ui.download} (${clock(outLength, outLength < 60)})`}</Button>{saved > 0 && <p className="text-center text-xs text-ui-muted">{formatBytes(saved, lang)}</p>}</div>
          </Group>
        </div>
      </div>
      <NextSteps t={t} lang={lang} from="audiosnap" steps={[['subtitles-bolt', 'nextSubs'], ['zip-flow', 'nextZip']]} getResult={async () => ({ blob: await make(), name: `${name}.${format}` })} />
    </div>
  );
}
