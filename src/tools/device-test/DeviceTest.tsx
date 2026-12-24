import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Keyboard, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Toaster, copyText, cx, toast } from '../../components/ui';
import { CHECKS, ICONS, type CheckId, type CheckProps, type Mark } from './lib/checks';
import { readSystemInfo } from './lib/system';
import CameraCheck from './components/CameraCheck';
import DeviceInfo, { report } from './components/DeviceInfo';
import MicCheck from './components/MicCheck';
import MouseCheck from './components/MouseCheck';
import PadCheck from './components/PadCheck';
import ScreenCheck from './components/ScreenCheck';
import SoundCheck from './components/SoundCheck';

const BODY: Record<CheckId, (p: CheckProps) => React.ReactNode> = { camera: CameraCheck, mic: MicCheck, sound: SoundCheck, screen: ScreenCheck, mouse: MouseCheck, gamepad: PadCheck, device: DeviceInfo };
/** A list of parts to go through, and one stage where each is tried. */
export default function DeviceTest({ lang, t }: ToolProps) {
  const [at, setAt] = useState<CheckId>('camera'), [marks, setMarks] = useState<Partial<Record<CheckId, Mark>>>({}), done = CHECKS.filter(c => marks[c]), next = CHECKS[CHECKS.indexOf(at) + 1], Body = BODY[at];
  useEffect(() => { const read = () => { const h = location.hash.slice(1) as CheckId; if (CHECKS.includes(h)) setAt(h); }; read(); addEventListener('hashchange', read); return () => removeEventListener('hashchange', read); }, []);
  const go = (c: CheckId) => { setAt(c); history.replaceState(null, '', `#${c}`); document.querySelector(`[data-check="${c}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); }, onMark = useMemo(() => Object.fromEntries(CHECKS.map(c => [c, (ok: boolean, fact = '') => setMarks(m => m[c]?.ok === ok && m[c]?.fact === fact ? m : { ...m, [c]: { ok, fact } })])) as Record<CheckId, CheckProps['onMark']>, []);
  const copy = useCallback(() => { const lines = CHECKS.filter(c => marks[c]).map(c => `${t[c]}: ${marks[c]!.ok ? t.works : t.fails}${marks[c]!.fact ? ` (${marks[c]!.fact})` : ''}`); void copyText(`${lines.join('\n')}\n\n${report(t, readSystemInfo(t.unknown, t.yes, t.no))}`).then(() => toast(t.ui.copied, 'success')); }, [marks, t]);
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[17rem_minmax(0,1fr)] rounded-ui-xl bg-ui-surface shadow-ui-card overflow-hidden">
      <Toaster closeLabel={t.ui.close} />
      <div className="lg:border-e border-b lg:border-b-0 border-ui-border flex flex-col min-w-0">
        <nav aria-label={t.parts} className="flex lg:flex-col gap-1 p-2 overflow-x-auto [scrollbar-width:none]">{CHECKS.map(c => { const I = ICONS[c], m = marks[c]; return <button key={c} data-check={c} type="button" aria-current={at === c ? 'step' : undefined} onClick={() => go(c)} className={cx('ui-focus shrink-0 flex items-center gap-3 rounded-ui px-3 py-2.5 text-start cursor-pointer', at === c ? 'bg-acc/15' : 'hover:bg-ui-fill')}><I className={cx('w-5 h-5 shrink-0', at === c ? 'text-acc-text' : 'text-ui-muted')} aria-hidden="true" /><span className="min-w-0 flex-1"><span className="block text-[15px] font-medium whitespace-nowrap">{t[c]}</span>{m && <span className="hidden lg:block truncate text-[13px] text-ui-muted">{m.ok ? m.fact || t.works : m.fact || t.fails}</span>}</span>{m && (m.ok ? <Check className="w-5 h-5 text-ui-success shrink-0" aria-label={t.works} /> : <X className="w-5 h-5 text-ui-danger shrink-0" aria-label={t.fails} />)}</button>; })}
          <a href={`/${lang}/key-doctor/`} className="ui-focus shrink-0 flex items-center gap-3 rounded-ui px-3 py-2.5 hover:bg-ui-fill text-[15px] font-medium whitespace-nowrap"><Keyboard className="w-5 h-5 text-ui-muted" aria-hidden="true" />{t.keyboard}</a></nav>
        {done.length > 0 && <div className="hidden lg:block mt-auto p-4 border-t border-ui-border space-y-3"><p className="text-[13px] text-ui-muted">{t.tested}: {done.length} / {CHECKS.length - 1}</p><Button size="sm" className="w-full" onClick={copy}>{t.copyReport}</Button></div>}
      </div>
      <section aria-label={t[at]} className="min-h-[30rem] lg:min-h-[36rem] flex flex-col min-w-0"><Body key={at} t={t} lang={lang} onMark={onMark[at]} />{next && marks[at] && <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ui-border px-4 sm:px-5 py-3"><Button className="lg:hidden" size="sm" variant="ghost" onClick={copy}>{t.copyReport}</Button><Button size="sm" variant="primary" className="ms-auto" onClick={() => go(next)}>{t.continueWith}: {String(t[next]).toLocaleLowerCase(lang)}</Button></div>}</section>
    </div>
  );
}
