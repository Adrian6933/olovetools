import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Toaster, useHashMode } from '../../components/ui';
import { Find } from './components/Find';
import { Look } from './components/Look';
import { Mail } from './components/Mail';
import { Spread } from './components/Spread';
import { looksLikeDomain, reverseName, sanitizeDomain } from './lib/doh';
import { label } from './lib/registry';

export interface View extends ToolProps { /** What to ask the DNS about. */ host: string; ip: boolean; /** The bare name whose endings are looked up. */ name: string; /** Changes when the same thing is asked again. */ round: number; goFree: () => void; openDomain: (d: string) => void }
export default function WhoisBolt({ lang, t }: ToolProps) {
  const [mode, setMode] = useHashMode(['domain', 'free', 'mail', 'spread'] as const, 'domain'), [text, setText] = useState(''), [asked, setAsked] = useState(''), [round, setRound] = useState(0), [bad, setBad] = useState(false), field = useRef<HTMLInputElement>(null);
  const reverse = reverseName(asked), host = reverse ?? sanitizeDomain(asked), ok = !!reverse || looksLikeDomain(host), name = reverse ? '' : label(asked), usable = mode === 'free' ? !!name : mode === 'mail' ? ok && !reverse : ok;
  const ask = (value: string, now = mode) => {
    const v = value.trim(), r = reverseName(v), h = r ?? sanitizeDomain(v), fine = now === 'free' ? !r && !!label(v) : (!!r && now !== 'mail') || looksLikeDomain(h); setBad(!fine); if (!fine) { field.current?.focus(); return; }
    setText(r || now === 'free' || /[^\x00-\x7f]/.test(v) ? v : h); setAsked(v); setRound(x => x + 1); const url = new URL(location.href); url.searchParams.set('d', r ? v : now === 'free' ? label(v) : h); history.replaceState(null, '', url);
  };
  useEffect(() => { const d = new URLSearchParams(location.search).get('d'); if (d) { const now = location.hash.slice(1); ask(d, now === 'free' || now === 'mail' || now === 'spread' ? now : 'domain'); } }, []);
  useEffect(() => setBad(false), [mode]);
  const view: View = { lang, t, host, ip: !!reverse, name, round, goFree: () => { setText(name); setMode('free'); }, openDomain: d => { setMode('domain'); ask(d, 'domain'); } }, Panel = { domain: Look, free: Find, mail: Mail, spread: Spread }[mode];
  return (
    <div className="space-y-6">
      <Toaster closeLabel={t.ui.close} />
      <form onSubmit={e => { e.preventDefault(); ask(text); }} className="relative max-w-2xl mx-auto">
        <Search className="absolute start-5 top-1/2 -translate-y-1/2 w-5 h-5 text-ui-muted" aria-hidden="true" />
        <input ref={field} value={text} onChange={e => { setText(e.target.value); setBad(false); }} placeholder={t[`ph_${mode}`]} aria-label={t[`ph_${mode}`]} aria-invalid={bad} type="text" inputMode="url" enterKeyHint="search" autoCapitalize="none" autoComplete="off" spellCheck={false} className="w-full h-16 rounded-full bg-ui-surface shadow-ui-card ps-13 pe-20 text-lg outline-none focus:outline-2 focus:outline-acc placeholder:text-ui-muted" />
        <button type="submit" aria-label={t.search} className="ui-focus absolute end-2 top-2 w-12 h-12 grid place-items-center rounded-full bg-acc text-acc-ink cursor-pointer active:scale-95 transition"><ArrowRight className="w-5 h-5 rtl:rotate-180" aria-hidden="true" /></button>
      </form>
      {bad && <p role="alert" className="text-center text-ui-danger -mt-2">{mode === 'free' ? t.badName : t.badDomain}</p>}
      {asked && usable ? <Panel {...view} /> : <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-ui-muted">{t.trySome}{(mode === 'free' ? ['cafeluna', 'nubeazul'] : ['wikipedia.org', 'github.com']).map(x => <button key={x} type="button" onClick={() => ask(x)} className="ui-focus rounded text-acc-text cursor-pointer hover:underline underline-offset-4">{x}</button>)}</div>}
      {asked && usable && <p className="text-center text-[13px] text-ui-muted">{t.whoSees}</p>}
    </div>
  );
}
