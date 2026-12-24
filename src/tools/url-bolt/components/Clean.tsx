import React, { useMemo, useState } from 'react';
import { ArrowRight, ClipboardPaste, ExternalLink, Share2, ShieldAlert } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, CopyButton, Disclosure, TextInput, cx, toast } from '../../../components/ui';
import { useTextIntake } from '../../../lib/useHandoff';
import { clean, cleanText, linksIn } from '../lib/clean';
import { Qr } from './Qr';
import { analyze, serialize, type ParsedUrl } from '../lib/parse';

const EXAMPLE = 'https://l.facebook.com/l.php?u=https%3A%2F%2Fwww.amazon.es%2FCafetera-Italiana%2Fdp%2FB08N5WRWNW%2Fref%3Dsr_1_3%3Fcrid%3D2X7%26qid%3D1709%26tag%3Dshop-21%26fbclid%3DIwAR0xYz&h=AT3k';
const RISK = ['riskCredentials', 'riskHomograph', 'riskInsecure', 'riskIpHost'] as const;
function Inside({ first, t }: { first: ParsedUrl; t: ToolProps['t'] }) {
  const [m, setM] = useState(first), out = serialize(m), edit = (id: string, key: 'key' | 'value', v: string) => setM({ ...m, params: m.params.map(p => (p.id === id ? { ...p, [key]: v, dirty: true, hasValue: p.hasValue || !!v } : p)) });
  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[15px]">{([[t.site, m.unicodeHost + (m.port ? `:${m.port}` : '')], [t.page, m.segments.filter(Boolean).join(' / ')], [t.part, m.fragment]] as const).map(([k, v]) => v && <React.Fragment key={k}><dt className="text-ui-muted">{k}</dt><dd className="break-all">{v}</dd></React.Fragment>)}</dl>
      {m.params.length > 0 && <div><h3 className="text-[15px] text-ui-muted mb-2">{t.params}</h3><div className="space-y-2">{m.params.map(p => <div key={p.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] gap-2"><TextInput aria-label={t.paramName} value={p.key} onChange={e => edit(p.id, 'key', e.target.value)} /><TextInput aria-label={p.key || t.paramValue} value={p.value} onChange={e => edit(p.id, 'value', e.target.value)} /><Button variant="ghost" size="sm" className="h-11" onClick={() => setM({ ...m, params: m.params.filter(x => x.id !== p.id) })}>{t.ui.remove}</Button></div>)}</div></div>}
      <div className="flex flex-wrap items-center gap-2"><Button variant="secondary" size="sm" onClick={() => setM({ ...m, params: [...m.params, { id: `n${Date.now()}`, key: '', value: '', rawKey: '', rawValue: '', hasValue: true, dirty: true }] })}>{t.addParam}</Button>{out !== serialize(first) && <CopyButton size="sm" text={out} label={t.copyEdited} />}</div>
      {out !== serialize(first) && <p className="break-all text-[15px]" dir="ltr">{out}</p>}
    </div>
  );
}
export function Clean({ lang, t }: ToolProps) {
  const [text, setText] = useState(''), [keep, setKeep] = useState<ReadonlySet<string>>(new Set()), links = useMemo(() => linksIn(text), [text]), all = useMemo(() => links.slice(0, 2000).map(u => clean(u, keep)), [links, keep]), one = links.length === 1 ? all[0] : null, risks = one ? analyze(one.model).filter(f => (RISK as readonly string[]).includes(f.key)) : [], less = one ? one.from.length - one.to.length : 0;
  const set = (v: string) => { setText(v); setKeep(new Set()); }, paste = async () => { try { set(await navigator.clipboard.readText()); } catch { toast(t.pasteBlocked, 'error'); } }, share = async (url: string) => { try { await navigator.share({ url }); } catch { /* closed */ } }, whole = links.length > 1 ? cleanText(text, keep) : '', changed = all.filter(c => c?.changed).length, back = one ? [...keep] : [];
  useTextIntake('url-bolt', set);
  return (
    <div className="space-y-5">
      <div className="rounded-ui-xl bg-ui-surface shadow-ui-card p-3 focus-within:outline-2 focus-within:outline-acc"><textarea value={text} onChange={e => set(e.target.value)} rows={text.length > 160 || text.includes('\n') ? 6 : 3} spellCheck={false} dir="ltr" placeholder={t.pasteHint} aria-label={t.pasteHint} className="w-full resize-none bg-transparent outline-none p-3 text-[17px] leading-relaxed break-all placeholder:text-ui-muted" /><div className="flex gap-2 justify-end">{text ? <Button variant="ghost" onClick={() => set('')}>{t.ui.clear}</Button> : <Button variant="ghost" onClick={() => set(EXAMPLE)}>{t.ui.tryExample}</Button>}<Button variant={text ? 'secondary' : 'primary'} icon={<ClipboardPaste />} onClick={() => void paste()}>{t.ui.paste}</Button></div></div>
      {text.trim() && !links.length && <p role="status" className="text-center text-ui-muted">{t.noLink}</p>}
      {one && <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-6 sm:p-8" aria-live="polite">
        <p className="text-ui-muted">{one.changed ? (less > 0 ? t.shorter.replace('{n}', less.toLocaleString(lang)) : t.ready) : t.already}</p>
        <p className="mt-3 text-[clamp(1.25rem,3.2vw,1.9rem)] leading-snug font-medium break-all" dir="ltr"><span className="text-ui-muted font-normal">{one.model.scheme}://</span>{one.to.slice(one.model.scheme.length + 3)}</p>
        <div className="mt-6 flex flex-wrap gap-2"><CopyButton text={one.to} label={t.copyLink} /><Button variant="secondary" icon={<ExternalLink />} onClick={() => window.open(one.to, '_blank', 'noopener,noreferrer')}>{t.open}</Button><Qr link={one.to} t={t} />{typeof navigator !== 'undefined' && 'share' in navigator && <Button variant="secondary" icon={<Share2 />} onClick={() => void share(one.to)}>{t.ui.share}</Button>}</div>
        {(risks.length > 0 || one.short) && <ul className="mt-6 space-y-2">{risks.map(r => <li key={r.key} className="flex gap-3 text-[15px]"><ShieldAlert className={cx('w-5 h-5 shrink-0 mt-px', r.level === 'danger' ? 'text-ui-danger' : 'text-ui-warning')} />{t[r.key].replace('{d}', r.detail ?? '')}</li>)}{one.short && <li className="flex gap-3 text-[15px]"><ShieldAlert className="w-5 h-5 shrink-0 mt-px text-ui-warning" />{t.shortLink}</li>}</ul>}
        {one.jumps.length > 0 && <p className="mt-6 pt-5 border-t border-ui-border flex flex-wrap items-center gap-2 text-[15px]"><span className="text-ui-muted">{t.wentThrough}</span>{one.jumps.map(j => <React.Fragment key={j}><s className="text-ui-muted">{j}</s><ArrowRight className="w-4 h-4 text-ui-muted" /></React.Fragment>)}<b className="font-medium">{one.model.unicodeHost.replace(/^www\./, '')}</b></p>}
        {(one.removed.length > 0 || back.length > 0) && <div className="mt-5 pt-5 border-t border-ui-border"><h2 className="font-medium">{t.removed}</h2><p className="text-[13px] text-ui-muted mb-3">{t.removedHint}</p><div className="flex flex-wrap gap-2">{one.removed.map((r, i) => <button key={r.key + i} type="button" title={r.value} onClick={() => setKeep(new Set([...keep, r.key]))} className="ui-focus min-h-9 px-3 rounded-full bg-ui-fill text-[14px] line-through decoration-ui-muted cursor-pointer">{r.key === '#' ? t.marked : r.key}</button>)}{back.map(k => <button key={k} type="button" aria-pressed="true" onClick={() => setKeep(new Set([...keep].filter(x => x !== k)))} className="ui-focus min-h-9 px-3 rounded-full bg-acc text-acc-ink text-[14px] cursor-pointer">{k === '#' ? t.marked : k}</button>)}</div></div>}
      </section>}
      {one && <Disclosure pad title={t.inside}><Inside key={one.to} first={one.model} t={t} /></Disclosure>}
      {links.length > 1 && <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5 sm:p-7"><div className="flex flex-wrap items-center gap-2 mb-3"><h2 className="font-semibold me-auto">{t.cleanedN.replace('{n}', String(changed)).replace('{m}', String(links.length))}</h2><CopyButton variant="secondary" text={all.map((c, i) => c?.to ?? links[i]).join('\n')} label={t.copyLinks} /><CopyButton text={whole} label={t.copyText} /></div><ul>{all.slice(0, 300).map((c, i) => <li key={i} className="flex items-center gap-3 min-h-14 border-t border-ui-border"><span className="min-w-0 flex-1 truncate text-[15px]" dir="ltr">{c?.to ?? links[i]}</span>{c && <span className="text-[13px] text-ui-muted whitespace-nowrap max-sm:hidden">{c.changed ? t.shorter.replace('{n}', String(Math.max(0, c.from.length - c.to.length))) : t.same}</span>}<CopyButton size="icon-sm" variant="ghost" text={c?.to ?? links[i]} /></li>)}</ul></section>}
      {one && <p className="text-center text-[15px]"><a className="ui-focus rounded text-acc-text hover:underline" href={`/${lang}/whois-bolt/?d=${encodeURIComponent(one.model.host)}`}>{t.nextWhois}</a></p>}
    </div>
  );
}
