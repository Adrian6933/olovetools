import { useState } from 'react';
import { ArrowLeft, ArrowRight, Copy, FlipHorizontal2, LoaderCircle, RotateCw, Scissors, Snowflake, Trash2 } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Chip, Dial, Field, NumberInput, Segmented, Switch, cx, toast } from '../../../components/ui';
import { noPauses, still } from '../lib/cuts';
import { FITS, JOINS, MOVES, PHOTO, PIECE, TONES, lay, lengthOf, newId, reorder, split, trim, type Piece } from '../lib/model';
import { canTone } from '../lib/paint';
import type { Playing } from '../lib/usePlayer';
import type { Project } from '../lib/useProject';

const SPEEDS = [0.5, 1, 1.5, 2, 4];

export function PiecePanel({ t, lang, project, playing, piece: p }: { t: ToolProps['t']; lang: string; project: Project; playing: Playing; piece: Piece }) {
  const { film, edit, shelf, pick } = project, source = shelf[p.src], i = film.pieces.findIndex(x => x.id === p.id), [busy, setBusy] = useState<'pause' | 'still' | null>(null);
  const set = (next: Partial<Piece>) => edit(f => ({ ...f, pieces: f.pieces.map(x => (x.id === p.id ? { ...x, ...next } : x)) }));
  const percent = (n: number) => n.toLocaleString(lang, { style: 'percent', maximumFractionDigits: 0 }), seconds = (n: number) => n.toLocaleString(lang, { style: 'unit', unit: 'second', unitDisplay: 'narrow', maximumFractionDigits: 1 });
  const move = (to: number) => edit(f => ({ ...f, pieces: reorder(f.pieces, i, to) }));

  const quiet = async () => {
    setBusy('pause');
    try {
      const parts = await noPauses(p, source);
      if (!parts) { toast(t.noPauses); return; }
      edit(f => ({ ...f, pieces: f.pieces.flatMap(x => (x.id === p.id ? parts : [x])) }));
      toast(t.pausesOut.replace('{n}', String(parts.length)).replace('{s}', seconds(lengthOf(p) - parts.reduce((n, x) => n + lengthOf(x), 0))), 'success');
    } catch { toast(t.ui.failed, 'error'); } finally { setBusy(null); }
  };
  const freeze = async () => {
    const spot = lay(film.pieces)[i], time = Math.min(Math.max(playing.now(), spot.at), spot.end - 0.02);
    setBusy('still');
    try {
      const [photo] = await project.load([await still(source, p.start + (time - spot.at) * p.speed)]);
      if (!photo) return;
      const piece: Piece = { ...p, id: newId(), src: photo.id, kind: 'image', start: 0, end: PHOTO / 2, speed: 1, join: 'cut', move: 'none' };
      edit(f => { const cut = split(f, time), list = cut?.film.pieces ?? f.pieces, k = cut ? i + 1 : time > (spot.at + spot.end) / 2 ? i + 1 : i; return { ...f, pieces: [...list.slice(0, k), piece, ...list.slice(k)] }; });
      pick({ kind: 'piece', id: piece.id });
    } catch { toast(t.ui.failed, 'error'); } finally { setBusy(null); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-1.5">
        <Button size="icon" aria-label={t.before} title={t.before} disabled={i <= 0} icon={<ArrowLeft />} onClick={() => move(i - 1)} />
        <Button size="icon" aria-label={t.after} title={t.after} disabled={i >= film.pieces.length - 1} icon={<ArrowRight />} onClick={() => move(i + 1)} />
        <Button size="icon" aria-label={t.duplicate} title={t.duplicate} icon={<Copy />} onClick={() => { const twin = { ...p, id: newId() }; edit(f => ({ ...f, pieces: [...f.pieces.slice(0, i + 1), twin, ...f.pieces.slice(i + 1)] })); pick({ kind: 'piece', id: twin.id }); }} />
        <Button size="icon" aria-label={t.turn} title={t.turn} icon={<RotateCw />} onClick={() => set({ turn: ((p.turn + 1) % 4) as Piece['turn'] })} />
        <Button size="icon" aria-label={t.flip} title={t.flip} aria-pressed={p.flip} icon={<FlipHorizontal2 />} onClick={() => set({ flip: !p.flip })} />
        <Button size="icon" aria-label={t.ui.remove} title={t.ui.remove} icon={<Trash2 />} onClick={() => edit(f => ({ ...f, pieces: f.pieces.filter(x => x.id !== p.id) }))} />
      </div>
      {p.kind === 'video' ? <>
        <div>
          <Dial label={t.ui.speed} show={`${p.speed.toLocaleString(lang)}×`} min={0.25} max={4} step={0.05} value={p.speed} onChange={speed => set({ speed })} />
          <div className="flex gap-1.5 pt-1.5">{SPEEDS.map(s => <Chip key={s} active={p.speed === s} onClick={() => set({ speed: s })}>{s.toLocaleString(lang)}×</Chip>)}</div>
        </div>
        {source?.sound && <div className="space-y-2">
          <Dial label={t.volume} show={p.mute ? t.muted : percent(p.volume)} min={0} max={2} step={0.05} value={p.mute ? 0 : p.volume} onChange={volume => set({ volume, mute: false })} />
          <label className="flex items-center justify-between text-[14px]">{t.mute}<Switch label={t.mute} checked={p.mute} onChange={mute => set({ mute })} /></label>
        </div>}
        <div className="flex flex-wrap gap-2">
          {source?.sound && <Button size="sm" disabled={!!busy} title={t.pausesHint} icon={busy === 'pause' ? <LoaderCircle className="animate-spin" /> : <Scissors />} onClick={() => void quiet()}>{t.pauses}</Button>}
          <Button size="sm" disabled={!!busy} title={t.freezeHint} icon={busy === 'still' ? <LoaderCircle className="animate-spin" /> : <Snowflake />} onClick={() => void freeze()}>{t.freeze}</Button>
        </div>
      </> : <Field label={t.stays}><NumberInput label={t.stays} unit="s" min={0.5} max={120} step={0.5} value={Math.round(p.end * 10) / 10} onChange={n => set(trim(p, 'end', n, n))} /></Field>}
      <div className="space-y-3">
        <Field label={t.frame} hint={p.fit === 'cover' || p.zoom > 1 ? t.frameHint : undefined}><Segmented fill label={t.frame} value={p.fit} onChange={fit => set({ fit })} options={FITS.map(f => ({ value: f, label: t[`fit_${f}`] }))} /></Field>
        <Dial label={t.zoom} show={percent(p.zoom)} min={1} max={4} step={0.02} value={p.zoom} onChange={zoom => set({ zoom })} />
      </div>
      <Field label={t.move}><Segmented fill label={t.move} value={p.move} onChange={m => set({ move: m })} options={MOVES.map(m => ({ value: m, label: t[`move_${m}`] }))} /></Field>
      {canTone() && <Field label={t.tone}><div className="flex flex-wrap gap-1.5">{TONES.map(k => <Chip key={k} active={p.tone === k} onClick={() => set({ tone: k })}>{t[`tone_${k}`]}</Chip>)}</div></Field>}
      {film.pieces.length > 1 && <div className={cx('space-y-3', i === 0 && 'hidden')}>
        <Field label={t.join}><div className="flex flex-wrap gap-1.5">{JOINS.map(j => <Chip key={j} active={p.join === j} onClick={() => { set({ join: j }); const s = lay(film.pieces)[i]; playing.pause(); playing.seek(Math.max(0, s.at - 0.6)); if (j !== 'cut') setTimeout(playing.toggle, 60); }}>{t[`join_${j}`]}</Chip>)}</div></Field>
        {p.join !== 'cut' && <Dial label={t.joinFor} show={seconds(p.joinFor)} min={0.2} max={2} step={0.1} value={p.joinFor} onChange={joinFor => set({ joinFor })} />}
      </div>}
      {film.pieces.length > 1 && <Button size="sm" onClick={() => { const { fit, tone, move: m, join, joinFor } = p; edit(f => ({ ...f, pieces: f.pieces.map((x, k) => ({ ...x, fit, tone, move: m, ...(i > 0 && k > 0 ? { join, joinFor } : {}) })) })); toast(t.allDone, 'success'); }}>{t.toAll}</Button>}
      {JSON.stringify({ ...p, ...PIECE }) !== JSON.stringify({ ...p, start: 0 }) && <button type="button" className="ui-focus ml-3 rounded text-[13px] text-ui-muted underline underline-offset-3 hover:text-ui-text" onClick={() => { const { start: _, ...plain } = PIECE; set(plain); }}>{t.asItWas}</button>}
    </div>
  );
}
