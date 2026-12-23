import React, { useEffect, useRef, useState } from 'react';
import { ImageUp, Trash2, X } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Segmented, Switch, TextInput, cx, useFilePicker } from '../../../components/ui';
import { keep, kept } from '../../../lib/keep';
import { inkPath } from '../lib/geometry';
import { newId } from '../lib/sources';
import { lifted, written, type Signature } from '../lib/signature';

const STORE = 'pdf:signatures', INKS = ['#111111', '#1b3fae'], HANDS = ['Caveat, cursive', '"Snell Roundhand", "Segoe Script", "Brush Script MT", cursive'];

export function Preview({ s, className }: { s: Signature; className?: string }) {
  return s.kind === 'image' ? <img src={s.src} alt="" className={cx('object-contain', className)} /> : <svg viewBox={`0 0 ${s.w} ${s.h}`} className={className} aria-hidden="true"><g fill="none" stroke={s.color} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round">{s.lines.map((l, i) => <path key={i} d={inkPath(l)} />)}</g></svg>;
}

/** Draw it, write it or take it from a photo. It is only remembered in this browser, and only if asked to. */
export function SignaturePad({ t, use, close }: { t: ToolProps['t']; use: (s: Signature) => void; close: () => void }) {
  const [way, setWay] = useState<'draw' | 'type' | 'photo'>('draw'), [saved, setSaved] = useState<Signature[]>([]), [color, setColor] = useState(INKS[1]), [lines, setLines] = useState<number[][]>([]), [text, setText] = useState(''), [hand, setHand] = useState(0), [photo, setPhoto] = useState<{ file: File; src: string; w: number; h: number } | null>(null), [bad, setBad] = useState(false), [remember, setRemember] = useState(false), pad = useRef<SVGSVGElement>(null), pick = useFilePicker('image/*', false);
  useEffect(() => { void kept<Signature[]>(STORE).then(s => { if (s?.length) { setSaved(s); setRemember(true); } }, () => undefined); }, []);
  const at = (e: React.PointerEvent) => { const r = pad.current!.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 480, ((e.clientY - r.top) / r.height) * 180]; };
  const down = (e: React.PointerEvent) => { e.preventDefault(); pad.current!.setPointerCapture(e.pointerId); setLines(l => [...l, at(e)]); };
  const draw = (e: React.PointerEvent) => { if (!pad.current!.hasPointerCapture(e.pointerId)) return; const p = at(e); setLines(l => { const now = l.at(-1)!; return Math.hypot(p[0] - now.at(-2)!, p[1] - now.at(-1)!) < 2 ? l : [...l.slice(0, -1), [...now, ...p]]; }); };
  const fromPhoto = async (file: File | undefined, ink = color) => { if (!file) return; const r = await lifted(file, ink).catch(() => null); setBad(!r); setPhoto(r && { file, ...r }); };
  const ready = way === 'draw' ? lines.length > 0 : way === 'type' ? !!text.trim() : !!photo;
  const done = async () => {
    let s: Signature; if (way === 'draw') { const xs = lines.flatMap(l => l.filter((_, i) => !(i % 2))), ys = lines.flatMap(l => l.filter((_, i) => i % 2)), x = Math.min(...xs) - 3, y = Math.min(...ys) - 3; s = { id: newId(), kind: 'ink', color, width: 3.2, w: Math.max(...xs) - x + 3, h: Math.max(...ys) - y + 3, lines: lines.map(l => l.map((v, i) => v - (i % 2 ? y : x))) }; }
    else { const { src, w, h } = way === 'type' ? await written(text.trim(), HANDS[hand], color) : photo!; s = { id: newId(), kind: 'image', color, src, w, h }; }
    if (remember) void keep(STORE, [s, ...saved].slice(0, 6)); use(s);
  };
  const forget = (id: string) => { const next = saved.filter(s => s.id !== id); setSaved(next); void keep(STORE, next); };
  return (
    <div role="group" aria-label={t.sign} className="rounded-ui-xl bg-ui-raised shadow-ui-pop p-4 sm:p-5 grid gap-4 w-[min(30rem,calc(100vw-1.5rem))] max-h-[70dvh] overflow-y-auto">
      <div className="flex items-center justify-between"><h2 className="text-lg font-semibold tracking-[-0.02em]">{t.yourSignature}</h2><Button size="icon" variant="ghost" icon={<X />} aria-label={t.ui.close} onClick={close} /></div>
      {saved.length > 0 && <ul className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1">{saved.map(s => <li key={s.id} className="relative shrink-0"><button type="button" onClick={() => use(s)} aria-label={t.useThis} className="ui-focus block rounded-ui bg-white p-2 cursor-pointer ring-1 ring-black/10"><Preview s={s} className="h-12 w-28" /></button><button type="button" aria-label={t.ui.remove} onClick={() => forget(s.id)} className="ui-focus absolute top-0.5 end-0.5 p-1.5 text-black/50 hover:text-black cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button></li>)}</ul>}
      <Segmented fill label={t.sign} value={way} onChange={setWay} options={[{ value: 'draw', label: t.byHand }, { value: 'type', label: t.byKeys }, { value: 'photo', label: t.byPhoto }]} />
      {way === 'draw' ? <div className="relative"><svg ref={pad} viewBox="0 0 480 180" onPointerDown={down} onPointerMove={draw} className="block w-full rounded-ui-lg bg-white touch-none cursor-crosshair ring-1 ring-black/10" role="img" aria-label={t.drawHere}><path d="M40 138H440" stroke="#c9c9ce" strokeDasharray="3 5" />{!lines.length && <text x="240" y="98" textAnchor="middle" fontSize="17" fill="#8e8e93">{t.drawHere}</text>}<g fill="none" stroke={color} strokeWidth="3.200" strokeLinecap="round" strokeLinejoin="round">{lines.map((l, i) => <path key={i} d={inkPath(l)} />)}</g></svg>{lines.length > 0 && <button type="button" onClick={() => setLines([])} className="ui-focus absolute top-2 end-2 px-2.5 h-8 rounded-full text-sm text-black/60 hover:text-black cursor-pointer">{t.ui.clear}</button>}</div>
        : way === 'type' ? <div className="grid gap-3"><TextInput autoFocus value={text} aria-label={t.yourName} placeholder={t.yourName} maxLength={60} onChange={e => setText(e.target.value)} /><div className="grid grid-cols-2 gap-2">{HANDS.map((f, i) => <button key={f} type="button" aria-pressed={hand === i} onClick={() => setHand(i)} className={cx('ui-focus h-20 px-3 rounded-ui-lg bg-white truncate text-3xl cursor-pointer', hand === i ? 'ring-3 ring-(--ui-accent)' : 'ring-1 ring-black/10')} style={{ fontFamily: f, color }}>{text || t.yourName}</button>)}</div></div>
          : <button type="button" onClick={async () => void fromPhoto((await pick())[0])} className="ui-focus grid place-items-center gap-2 h-40 w-full rounded-ui-lg bg-white text-black/60 cursor-pointer ring-1 ring-black/10 px-6 text-center text-[15px]">{photo ? <img src={photo.src} alt="" className="max-h-32 max-w-full object-contain" /> : <><ImageUp className="w-6 h-6" aria-hidden="true" />{bad ? t.noInk : t.photoHint}</>}</button>}
      <div className="flex items-center gap-2">{INKS.map((c, i) => <button key={c} type="button" aria-pressed={color === c} aria-label={i ? t.blue : t.black} onClick={() => { setColor(c); if (photo) void fromPhoto(photo.file, c); }} className={cx('ui-focus w-8 h-8 rounded-full cursor-pointer', color === c ? 'outline-3 outline-(--ui-accent) outline-offset-2' : 'ring-1 ring-ui-border-strong')} style={{ background: c }} />)}<span className="ms-auto flex items-center gap-2.5 text-sm text-ui-muted text-end">{t.remember}<Switch label={t.remember} checked={remember} onChange={setRemember} /></span></div>
      <Button variant="primary" className="h-12 text-base" disabled={!ready} onClick={() => void done()}>{t.putIt}</Button>
    </div>
  );
}
