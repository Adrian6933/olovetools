import React, { useEffect, useMemo, useState } from 'react';
import { ImageDown, Keyboard as KeyIcon, RotateCcw } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Segmented, Select, Switch, Toaster, cx, downloadBlob, useHashMode, usePersisted } from '../../components/ui';
import { Codes, chord } from './components/Codes';
import { Keyboard } from './components/Keyboard';
import { board, nameOf, type Size } from './lib/board';
import { guessLayout, layoutFromCode } from './lib/layouts';
import { useLayoutMap } from './lib/layoutMap';
import { picture } from './lib/picture';
import { useKeys } from './lib/useKeys';
import type { LayoutKind } from './types';

const KINDS = ['ansi', 'iso', 'jis'] as const, SIZES = ['full', 'tkl', 'laptop'] as const;
export default function KeyDoctor({ lang, t }: ToolProps) {
  const ui = t.ui, [mode] = useHashMode(['test', 'codes'] as const, 'test'), { keys, on, setOn, reset } = useKeys(), { labels } = useLayoutMap(), [kind, setKind] = useState<LayoutKind>(() => guessLayout(lang)), [size, setSize] = usePersisted<Size>('keys:size', 'full', v => SIZES.includes(v as Size)), [mac, setMac] = useState(false), [touch, setTouch] = useState(false);
  useEffect(() => { setMac(/mac|iphone|ipad/i.test(navigator.platform)); setTouch(!matchMedia('(any-pointer: fine)').matches); }, []);
  useEffect(() => { const k = keys.last && layoutFromCode(keys.last.code); if (k) setKind(k); }, [keys.last]);
  const b = useMemo(() => board(kind, size), [kind, size]), done = b.keys.filter(k => keys.seen[k.code]?.downs).length, all = b.keys.length, left = b.keys.filter(k => !keys.seen[k.code]?.downs), name = (code: string) => { const k = b.keys.find(x => x.code === code); return k ? nameOf(k, labels, mac) || t.space : code; }, stuck = Object.keys(keys.seen).filter(c => keys.seen[c].stuck), twice = Object.keys(keys.seen).filter(c => keys.seen[c].twice), join = (a: string[]) => a.map(name).join(', ');
  const save = async () => { const x = await picture(b, keys, labels, mac, t.progress.replace('{n}', String(done)).replace('{m}', String(all))); if (x) downloadBlob(x, 'keyboard.png'); };
  const fact = (title: string, value: React.ReactNode, note: string, bad = false) => <div className="py-5 sm:px-6 first:ps-0 last:pe-0"><dt className="text-[15px] text-ui-muted">{title}</dt><dd className={cx('text-3xl font-semibold tracking-tight mt-1 tabular-nums break-words', bad && 'text-ui-danger')}>{value}</dd><dd className="text-[13px] text-ui-muted mt-1.5">{note}</dd></div>;
  return (
    <div className="space-y-6">
      <Toaster closeLabel={ui.close} />
      {touch && <p className="flex gap-3 rounded-ui-xl bg-ui-surface shadow-ui-card p-5 text-[15px]"><KeyIcon className="w-5 h-5 shrink-0 text-acc-text mt-0.5" />{t.needKeyboard}</p>}
      {mode === 'codes' ? <Codes keys={keys} t={t} /> : <>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3 min-h-16"><p className="text-3xl sm:text-4xl font-semibold tracking-tight me-auto min-w-0 truncate" role="status">{!on ? t.paused : keys.last ? (done === all ? t.allWork : chord(keys.last)) : t.pressAny}</p><p className="text-ui-muted tabular-nums">{t.progress.replace('{n}', String(done)).replace('{m}', String(all))}</p></div>
        <Keyboard b={b} seen={keys.seen} labels={labels} mac={mac} label={t.boardLabel} />
        <div className="h-1.5 rounded-full bg-ui-fill overflow-hidden" aria-hidden="true"><div className="h-full bg-acc rounded-full transition-[width] duration-300" style={{ width: `${(done / all) * 100}%` }} /></div>
        <div className="flex flex-wrap items-center gap-2"><Segmented label={t.size} value={size} onChange={setSize} options={SIZES.map(value => ({ value, label: t[`size_${value}`] }))} /><Select label={t.shape} value={kind} onChange={v => setKind(v as LayoutKind)} options={KINDS.map(value => ({ value, label: t[`shape_${value}`] }))} /><span className="ms-auto flex gap-2"><Button variant="secondary" icon={<RotateCcw />} onClick={reset}>{t.again}</Button><Button variant="secondary" icon={<ImageDown />} disabled={!done} onClick={() => void save()}>{t.savePicture}</Button></span></div>
        <dl className="grid sm:grid-cols-3 sm:divide-x divide-ui-border max-sm:divide-y rounded-ui-xl bg-ui-surface shadow-ui-card px-6">
          {fact(t.together, keys.most.length || 0, keys.most.length > 1 ? join(keys.most) : t.togetherHint)}
          {fact(t.doubles, twice.length ? join(twice) : t.nothing, twice.length ? t.doublesBad : t.doublesHint, twice.length > 0)}
          {fact(t.stuck, stuck.length ? join(stuck) : t.nothing, stuck.length ? t.stuckBad : t.stuckHint, stuck.length > 0)}
        </dl>
        {done > all * 0.5 && left.length > 0 && <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-6"><h2 className="font-medium">{t.missing}</h2><p className="text-[13px] text-ui-muted mb-4">{t.missingHint}</p><ul className="flex flex-wrap gap-2">{left.map(k => <li key={k.code} className="px-3 h-8 grid place-items-center rounded-lg bg-ui-fill text-sm">{nameOf(k, labels, mac) || t.space}</li>)}</ul></section>}
      </>}
      <label className="flex items-center gap-3 text-[15px]"><Switch label={t.listen} checked={on} onChange={setOn} /><span>{t.listen}<span className="block text-[13px] text-ui-muted">{t.listenHint}</span></span></label>
    </div>
  );
}
