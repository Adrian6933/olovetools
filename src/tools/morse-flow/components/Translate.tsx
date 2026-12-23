import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Lightbulb, Play, Square, Vibrate, Volume2 } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Chip, CopyButton, Disclosure, Row, Segmented, Slider, cx, downloadBlob, toast, usePersisted } from '../../../components/ui';
import { DEFAULT_TONE, renderWav } from '../lib/audio';
import { scriptFor, type Script } from '../lib/scripts';
import { schedule, type Schedule } from '../lib/timing';
import { decode, encode, toTimeline } from '../lib/translate';
import { usePlayer } from '../lib/usePlayer';

const isNum = (v: unknown): v is number => typeof v === 'number' && v > 0 && v < 2000, SIGNAL = /^[\s.\-_/|·•–—−…]+$/;
/** The message drawn as ink on a paper tape, the way telegraphs printed it. */
function Tape({ plan, at }: { plan: Schedule; at: number | null }) {
  const box = useRef<HTMLDivElement>(null), U = 7, w = (plan.total / plan.unit) * U;
  useEffect(() => { if (at !== null && box.current) box.current.scrollLeft = (at / plan.unit) * U - box.current.clientWidth / 2; }, [at, plan]);
  return <div ref={box} className="overflow-x-auto no-scrollbar rounded-ui bg-ui-fill" dir="ltr" aria-hidden="true"><svg width={w + 48} height="56" className="block min-w-full">{plan.events.slice(0, 6000).map((e, i) => (e.symbol.kind === 'dit' || e.symbol.kind === 'dah') && <rect key={i} x={24 + (e.start / plan.unit) * U} y="22" width={(e.duration / plan.unit) * U} height="12" rx="2" className={at !== null && at >= e.start ? 'fill-acc' : 'fill-ui-muted'} />)}</svg></div>;
}
export function Translate({ lang, t }: ToolProps) {
  const [s, setS] = useState<{ text: string; side: 'text' | 'code' }>({ text: '', side: 'text' }), [script, setScript] = useState<Script>(scriptFor(lang)), [wpm, setWpm] = usePersisted('morse:wpm', 15, isNum), [gaps, setGaps] = usePersisted('morse:gaps', 15, isNum), [hz, setHz] = usePersisted('morse:hz', 600, isNum), [send, setSend] = useState({ sound: true, light: false, shake: false }), [canShake, setCanShake] = useState(false);
  useEffect(() => { setCanShake('vibrate' in navigator && matchMedia('(pointer: coarse)').matches); const h = new URLSearchParams(location.search).get('m'); if (h) setS({ text: h.slice(0, 2000), side: SIGNAL.test(h) ? 'code' : 'text' }); }, []);
  const r = useMemo(() => (s.side === 'text' ? encode(s.text) : decode(s.text, script)), [s, script]), code = s.side === 'text' ? r.output : s.text, text = s.side === 'text' ? s.text : r.output, plan = useMemo(() => schedule(toTimeline(code.replace(/_/g, '-').replace(/[^.\-/\s]/g, '')), { wpm, farnsworthWpm: Math.min(wpm, gaps) }), [code, wpm, gaps]), tone = { ...DEFAULT_TONE, frequency: hz }, p = usePlayer(tone, send), bad = [...new Set(r.issues.map(i => i.value))], ready = plan.events.length > 0;
  const type = (v: string, side: 'text' | 'code') => { p.stop(); setS(side === 'text' && v.trim().length > 1 && SIGNAL.test(v) && /[.\-_·•–—−]/.test(v) ? { text: v, side: 'code' } : { text: v, side }); }, wav = async () => { const b = await renderWav(plan, tone); if (b) downloadBlob(b, 'morse.wav'); else toast(t.ui.failed, 'error'); }, chars = useMemo(() => code.trim().split(/\s*(\/)\s*|\s+/).filter(Boolean), [code]);
  const area = (side: 'text' | 'code', title: string, hint: string, value: string) => <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5 flex flex-col"><div className="flex items-center justify-between min-h-11 mb-1"><h2 className="font-semibold">{title}</h2>{value && <CopyButton size="sm" variant="ghost" text={value} label={t.ui.copy} />}</div>
    {side === 'code' && p.now ? <p className="flex-1 min-h-40 max-h-72 overflow-auto font-mono text-[22px] leading-relaxed break-words" dir="ltr">{chars.map((c, i) => <span key={i} className={cx('me-3 inline-block', i === p.now!.char ? 'text-acc-text' : i < p.now!.char ? '' : 'text-ui-muted')}>{c}</span>)}</p>
      : <textarea value={value} onChange={e => type(e.target.value, side)} aria-label={title} placeholder={hint} spellCheck={false} dir={side === 'code' ? 'ltr' : 'auto'} className={cx('flex-1 min-h-40 max-h-72 w-full resize-none bg-transparent outline-none placeholder:text-ui-muted', side === 'code' ? 'font-mono text-[22px] leading-relaxed' : 'text-[22px] leading-relaxed')} />}</section>;
  return (
    <div className="space-y-5">
      {send.light && p.now && <button type="button" onClick={p.stop} aria-label={t.stop} className={cx('fixed inset-0 z-[80] cursor-pointer', p.now.on ? 'bg-white' : 'bg-black')} />}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">{area('text', t.text, t.textHint, text)}{area('code', t.morse, '... --- ...', code)}</div>
      {bad.length > 0 && <p role="status" className="text-[15px] text-ui-warning text-center">{t.noCode.replace('{x}', bad.slice(0, 8).join('  '))}</p>}
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5 space-y-4">
        <Tape plan={plan} at={p.now?.at ?? null} />
        <div className="flex flex-wrap items-center gap-2"><Button variant="primary" disabled={!ready} icon={p.playing ? <Square /> : <Play />} onClick={() => (p.playing ? p.stop() : void p.start(plan))}>{p.playing ? t.stop : t.play}</Button><Chip active={send.sound} onClick={() => setSend({ ...send, sound: !send.sound })}><Volume2 className="w-4 h-4" />{t.sound}</Chip><Chip active={send.light} onClick={() => setSend({ ...send, light: !send.light })}><Lightbulb className="w-4 h-4" />{t.light}</Chip>{canShake && <Chip active={send.shake} onClick={() => setSend({ ...send, shake: !send.shake })}><Vibrate className="w-4 h-4" />{t.shake}</Chip>}<Button variant="secondary" className="sm:ms-auto" disabled={!ready} icon={<Download />} onClick={() => void wav()}>{t.getSound}</Button></div>
      </section>
      <Disclosure title={t.settings}><div className="divide-y divide-ui-border"><Row stack label={t.speed} value={t.wpm.replace('{n}', String(wpm))}><Slider label={t.speed} min={5} max={40} value={wpm} onChange={v => { if (gaps >= wpm) setGaps(v); setWpm(v); }} /></Row><Row stack label={t.gaps} hint={t.gapsHint} value={t.wpm.replace('{n}', String(Math.min(gaps, wpm)))}><Slider label={t.gaps} min={3} max={wpm} value={Math.min(gaps, wpm)} onChange={setGaps} /></Row><Row stack label={t.pitch} value={`${hz} Hz`}><Slider label={t.pitch} min={300} max={1200} step={10} value={hz} onChange={setHz} /></Row><Row label={t.alphabet} hint={t.alphabetHint}><Segmented label={t.alphabet} value={script} onChange={setScript} options={[{ value: 'latin', label: 'ABC' }, { value: 'cyrillic', label: 'АБВ' }, { value: 'kana', label: 'アイウ' }]} /></Row></div></Disclosure>
    </div>
  );
}
