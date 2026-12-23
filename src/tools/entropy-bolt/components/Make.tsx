import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, QrCode, RefreshCw } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Chip, CopyButton, Disclosure, Popover, Row, Segmented, Select, Slider, Switch, TextInput, cx, downloadBlob, usePersisted, useShortcuts } from '../../../components/ui';
import { DEFAULT_OPTIONS, charsetFor, generate, type Options } from '../lib/charsets';
import { generatorBits } from '../lib/entropy';
import { WORD_LANGS, loadWords, type WordLang } from '../lib/lists';
import { DEFAULT_PHRASE, generatePhrase, type PhraseOptions } from '../lib/passphrase';
import { randomInt } from '../lib/random';
import { Meter, Painted, howLong } from './Strength';

type Kind = 'random' | 'words' | 'pin'; interface Saved { kind: Kind; random: Options; phrase: PhraseOptions; pin: number; words: WordLang | null }
const BASE: Saved = { kind: 'random', random: DEFAULT_OPTIONS, phrase: { ...DEFAULT_PHRASE, words: 6 }, pin: 6, words: null }, isSaved = (v: unknown): v is Saved => !!v && typeof v === 'object' && 'random' in v && 'phrase' in v && 'pin' in v;
/** A PIN anyone would try first is drawn again. */
const pin = (n: number): string => { for (;;) { const s = Array.from({ length: n }, () => randomInt(10)).join(''), run = [...s].slice(1).map((c, i) => +c - +s[i]); if (new Set(s).size > 2 && !run.every(d => d === 1) && !run.every(d => d === -1) && !/^(19|20)\d\d$/.test(s)) return s; } };
function Qr({ text }: { text: string }) { const box = useRef<HTMLDivElement>(null); useEffect(() => { let live = true; void import('qr-code-styling').then(({ default: Q }) => { if (!live || !box.current) return; box.current.replaceChildren(); new Q({ width: 208, height: 208, data: text, type: 'svg', qrOptions: { errorCorrectionLevel: 'M' }, dotsOptions: { type: 'rounded', color: '#000' }, backgroundOptions: { color: '#fff' } }).append(box.current); }); return () => { live = false; }; }, [text]); return <div ref={box} className="w-56 h-56 p-2 bg-white rounded-ui-lg [&_svg]:block" />; }

export function Make({ lang, t }: ToolProps) {
  const ui = t.ui, [o, setO] = usePersisted<Saved>('entropy:make', BASE, isSaved), [list, setList] = useState<string[]>([]), [words, setWords] = useState<string[]>([]), [now, setNow] = useState({ text: '', bits: 0 }), [many, setMany] = useState(10), wordLang = o.words ?? (WORD_LANGS.some(w => w.value === lang) ? lang as WordLang : 'en');
  useEffect(() => { let live = true; void loadWords(wordLang).then(w => { if (live) setWords(w); }); return () => { live = false; }; }, [wordLang]);
  const one = useCallback(() => { if (o.kind === 'words') { const r = generatePhrase(words, o.phrase); return { text: r.phrase, bits: r.bits }; } if (o.kind === 'pin') return { text: pin(o.pin), bits: o.pin * Math.log2(10) }; return { text: generate(o.random).password, bits: generatorBits(o.random) }; }, [o, words]);
  const fresh = useCallback(() => setNow(one()), [one]); useEffect(() => { fresh(); setList([]); }, [fresh]);
  useShortcuts({ space: e => { if ((e.target as HTMLElement).closest('button,[role=switch]')) return; e.preventDefault(); fresh(); } });
  const r = o.random, p = o.phrase, setR = (x: Partial<Options>) => { const n = { ...r, ...x }; if (charsetFor(n)) setO({ ...o, random: n }); }, setP = (x: Partial<PhraseOptions>) => setO({ ...o, phrase: { ...p, ...x } }), n = now.text.length, size = o.kind === 'pin' ? 'text-6xl sm:text-7xl tracking-[0.12em]' : n <= 14 ? 'text-4xl sm:text-5xl' : n <= 26 ? 'text-3xl sm:text-4xl' : n <= 50 ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-xl';
  const dial = o.kind === 'words' ? { label: t.howWords, value: p.words, min: 3, max: 10, set: (v: number) => setP({ words: v }) } : o.kind === 'pin' ? { label: t.howLong, value: o.pin, min: 4, max: 12, set: (v: number) => setO({ ...o, pin: v }) } : { label: t.howLong, value: r.length, min: 8, max: 64, set: (v: number) => setR({ length: v }) };
  return (
    <div className="space-y-5">
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5 sm:p-8">
        <div className="flex justify-center"><Segmented label={t.kind} value={o.kind} onChange={kind => setO({ ...o, kind })} options={[{ value: 'random', label: t.kindRandom }, { value: 'words', label: t.kindWords }, { value: 'pin', label: 'PIN' }]} /></div>
        <output dir="ltr" aria-live="off" className={cx('flex flex-wrap items-center justify-center content-center text-center min-h-44 py-6 font-mono font-medium leading-snug select-all', o.kind === 'words' ? '[overflow-wrap:anywhere]' : 'break-all', size)}><span>{now.text ? <Painted text={now.text} /> : '\u200b'}</span></output>
        <Meter bits={now.bits} t={t} />
        <p className="text-ui-muted text-[15px] mt-1">{t.wouldTake.replace('{t}', howLong(now.bits, 1e10, t, lang))}</p>
        <div className="flex flex-wrap gap-2.5 mt-6"><CopyButton text={now.text} label={ui.copy} variant="primary" className="flex-1 min-w-40" /><Button variant="secondary" icon={<RefreshCw />} onClick={fresh}>{t.another}</Button><Popover label={t.toPhone} trigger={x => <Button {...x} size="icon" variant="secondary" aria-label={t.toPhone} title={t.toPhone} icon={<QrCode />} />}><div className="p-2 w-60"><Qr text={now.text} /><p className="text-[13px] text-ui-muted px-1 pt-3 pb-1">{t.toPhoneHint}</p></div></Popover></div>
      </section>
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5 sm:p-8 space-y-6">
        <label className="block"><span className="flex items-baseline justify-between mb-3"><span className="font-medium">{dial.label}</span><span className="text-2xl font-semibold tabular-nums">{dial.value}</span></span><Slider label={dial.label} value={dial.value} min={dial.min} max={dial.max} onChange={dial.set} /></label>
        {o.kind === 'random' && <><div className="flex flex-wrap gap-2" role="group" aria-label={t.includes}>{([['upper', 'ABC'], ['lower', 'abc'], ['digits', '123'], ['symbols', '#$&']] as const).map(([k, l]) => <Chip key={k} active={r[k]} onClick={() => setR({ [k]: !r[k] })}><span className="font-mono">{l}</span></Chip>)}</div><div><Row label={t.noConfusing} hint="i l 1 L o O 0"><Switch label={t.noConfusing} checked={r.excludeSimilar} onChange={excludeSimilar => setR({ excludeSimilar })} /></Row><Row label={t.leaveOut} hint={t.leaveOutHint}><TextInput aria-label={t.leaveOut} value={r.exclude} onChange={e => setR({ exclude: e.target.value })} className="w-32 font-mono" /></Row></div></>}
        {o.kind === 'words' && <div><Row label={t.wordsIn}><Select label={t.wordsIn} value={wordLang} onChange={v => setO({ ...o, words: v as WordLang })} options={WORD_LANGS} /></Row><Row label={t.between}><Segmented label={t.between} value={p.separator} onChange={separator => setP({ separator })} options={[{ value: '-', label: '-' }, { value: '.', label: '.' }, { value: '_', label: '_' }, { value: ' ', label: t.space }]} /></Row><Row label={t.initials}><Switch label={t.initials} checked={p.capitalisation === 'title'} onChange={v => setP({ capitalisation: v ? 'title' : 'lower' })} /></Row><Row label={t.withNumber}><Switch label={t.withNumber} checked={p.addNumber} onChange={addNumber => setP({ addNumber })} /></Row><Row label={t.withSymbol}><Switch label={t.withSymbol} checked={p.addSymbol} onChange={addSymbol => setP({ addSymbol })} /></Row></div>}
      </section>
      <Disclosure pad title={t.several}><div className="flex flex-wrap items-center gap-2 pb-2"><Segmented label={t.several} value={String(many)} onChange={v => { setMany(+v); setList([]); }} options={['5', '10', '25', '100'].map(value => ({ value, label: value }))} /><Button variant="secondary" onClick={() => setList(Array.from({ length: many }, () => one().text))}>{t.create}</Button>{list.length > 0 && <span className="ms-auto flex gap-1"><CopyButton text={list.join('\n')} label={ui.copy} /><Button size="icon" variant="ghost" aria-label={ui.download} title={ui.download} icon={<Download />} onClick={() => downloadBlob(new Blob([list.join('\n')]), 'passwords.txt')} /></span>}</div>{list.length > 0 && <ol className="max-h-96 overflow-auto -mx-2">{list.map((x, i) => <li key={i} className="flex items-center gap-3 px-2 py-1 border-t border-ui-border"><code dir="ltr" className="flex-1 min-w-0 break-all text-sm"><Painted text={x} /></code><CopyButton size="icon-sm" variant="ghost" text={x} /></li>)}</ol>}</Disclosure>
    </div>
  );
}
