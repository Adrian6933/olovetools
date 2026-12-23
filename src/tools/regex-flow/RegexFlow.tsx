import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CircleAlert, Link, TriangleAlert, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Chip, Code, CopyButton, Disclosure, Editor, Pane, Rows, Segmented, TextInput, Toaster, copyText, cx, toast, usePersisted, type CodeLang, type EditorHandle } from '../../components/ui';
import { Explain } from './components/Explain';
import { parsePattern } from './lib/ast';
import { CODE_TARGETS } from './lib/codegen';
import { regexErrorKey } from './lib/errors';
import { explain } from './lib/explain';
import { CHEAT_SHEET, LIBRARY, type LibraryEntry } from './lib/library';
import { lint } from './lib/lint';
import { paintMatches, paintPattern } from './lib/paint';
import { follow, useRun } from './lib/useRun';

const FLAGS = ['g', 'i', 'm', 's', 'u'] as const, VIEWS = ['explain', 'found', 'replace', 'cases', 'code'] as const; type View = (typeof VIEWS)[number];
const LANG: Record<string, CodeLang> = { python: 'python', php: 'php', typescript: 'typescript', shell: 'bash' }, isView = (v: unknown) => VIEWS.includes(v as View);
const pack = (o: unknown) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), unpack = (s: string) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));

export default function RegexFlow({ lang, t }: ToolProps) {
  const ui = t.ui, first = LIBRARY[0], [pattern, setPattern] = useState(first.pattern), [flags, setFlags] = useState(first.flags), [text, setText] = useState(first.sample), [swap, setSwap] = useState(first.replacement), [from, setFrom] = useState(first.id);
  const [view, setView] = usePersisted<View>('regex:view', 'explain', isView), [target, setTarget] = usePersisted('regex:code', 'javascript', v => CODE_TARGETS.some(c => c.id === v)), [hover, setHover] = useState<{ start: number; end: number } | null>(null), [on, setOn] = useState(-1), field = useRef<EditorHandle>(null), page = useRef<EditorHandle>(null), caret = useRef(0);
  useEffect(() => { const m = location.hash.match(/^#r=(.+)/); if (m) try { const [p, f, x, s] = unpack(m[1]) as string[]; setPattern(p); setFlags(f); setText(x); setSwap(s ?? ''); setFrom(''); } catch { /* a broken link opens the example */ } }, []);
  const say = useMemo(() => (k: string, p?: Record<string, string | number>) => Object.entries(p ?? {}).reduce((s, [n, v]) => s.replaceAll(`{${n}}`, String(v)), t[k] ?? k), [t]);
  const run = useRun({ pattern, flags, text, replacement: swap, mode: view === 'replace' ? 'replace' : 'match' }), tree = useMemo(() => parsePattern(pattern).root, [pattern]), nodes = useMemo(() => (tree && pattern ? explain(tree, say) : []), [tree, pattern, say]), notes = useMemo(() => (tree && pattern ? lint(tree, flags, pattern).filter(f => f.severity !== 'info' && f.code !== 'no-global') : []), [tree, flags, pattern]);
  const lines = useMemo(() => { if (view !== 'cases' || !run.ok || !pattern) return []; let whole: RegExp; try { whole = new RegExp(`^(?:${pattern})$`, flags.replace(/[gy]/g, '')); } catch { return []; } return text.split('\n').filter(Boolean).slice(0, 300).map(l => ({ l, ok: l.length < 2000 && whole.test(l) })); }, [view, run, pattern, flags, text]);
  const error = pattern && !run.ok ? (run.slow ? t.tooSlow : t[regexErrorKey(run.error) ?? ''] ?? run.error ?? '') : '', code = CODE_TARGETS.find(c => c.id === target)!, warnings = code.caveats(pattern, flags), at = follow(run, text);
  const use = (e: LibraryEntry) => { setPattern(e.pattern); setFlags(e.flags); setText(e.sample); setSwap(e.replacement); setFrom(e.id); setOn(-1); };
  const put = (token: string) => { const c = Math.min(caret.current, pattern.length); setPattern(p => p.slice(0, c) + token + p.slice(c)); caret.current = c + token.length; setFrom(''); requestAnimationFrame(() => field.current?.go(caret.current)); };
  const share = async () => { const url = `${location.origin}${location.pathname}#r=${pack([pattern, flags, text.slice(0, 4000), swap])}`; if (await copyText(url)) toast.success(ui.linkCopied); };

  return (
    <>
      <Toaster closeLabel={ui.close} />
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1 pb-4" role="group" aria-label={t.ready}>{LIBRARY.map(e => <Chip key={e.id} active={from === e.id} onClick={() => use(e)}>{t[`lib_${e.id}`]}</Chip>)}</div>
      <section className={cx('rounded-ui-xl bg-ui-surface shadow-ui-card', error && 'shadow-[inset_0_0_0_1.5px_var(--color-ui-danger)]')}>
        <div className="flex items-start px-4 sm:px-5 pt-2 gap-1"><span aria-hidden="true" className="font-mono text-xl leading-8 py-3 text-ui-subtle">/</span>
          <div className="flex-1 min-w-0 [&_textarea]:text-xl! [&_pre]:text-xl! [&_textarea]:leading-8! [&_pre]:leading-8! [&_textarea]:py-3! [&_pre]:py-3! [&_textarea]:px-1! [&_pre]:px-1!"><Editor ref={field} wrap value={pattern} onChange={v => { setPattern(v.replace(/\n/g, '')); setFrom(''); }} onSelect={(_, z) => { caret.current = z; }} paint={p => paintPattern(p, nodes, hover)} label={t.pattern} placeholder={t.patternHint} /></div>
          <span aria-hidden="true" className="font-mono text-xl leading-8 py-3 text-ui-subtle">/{flags}</span></div>
        <div className="flex flex-wrap items-center gap-1.5 px-4 pb-4">{FLAGS.map(f => <Chip key={f} active={flags.includes(f)} title={f} onClick={() => setFlags(x => (x.includes(f) ? x.replace(f, '') : x + f))}>{t[`with_${f}`]}</Chip>)}<div className="ms-auto flex">{pattern && <Button size="icon-sm" variant="ghost" aria-label={ui.clear} title={ui.clear} icon={<X />} onClick={() => { setPattern(''); setFrom(''); }} />}<CopyButton size="icon-sm" variant="ghost" text={pattern} /><Button size="icon-sm" variant="ghost" aria-label={t.copyLink} title={t.copyLink} icon={<Link />} onClick={() => void share()} /></div></div>
        {(error || notes.length > 0) && <ul className="border-t border-ui-border px-5 py-3 space-y-1.5 text-sm" role="status">{error ? <li className="flex gap-2 text-ui-danger"><CircleAlert className="w-4.5 h-4.5 shrink-0 mt-0.5" />{error}</li> : notes.slice(0, 2).map((n, i) => <li key={i} className="flex gap-2 text-ui-warning"><TriangleAlert className="w-4.5 h-4.5 shrink-0 mt-0.5" />{say(`lint_${n.code}`, n.params)}</li>)}</ul>}
      </section>
      <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-5 lg:h-[34rem]">
        <Pane className="h-[42svh] lg:h-auto" title={t.testText} meta={pattern && run.ok ? t.count.replace('{n}', run.total.toLocaleString(lang)) : undefined} actions={text && <Button size="icon-sm" variant="ghost" aria-label={ui.clear} title={ui.clear} icon={<X />} onClick={() => page.current?.replace('')} />}><Editor ref={page} wrap value={text} onChange={v => { setText(v); setOn(-1); }} paint={x => paintMatches(x, at, on)} label={t.testText} placeholder={t.testHint} onFile={async f => setText((await f.text()).slice(0, 2_000_000))} /></Pane>
        <Pane className="h-[60svh] lg:h-auto" title={<Segmented label={t.view} value={view} onChange={setView} options={VIEWS.map(value => ({ value, label: t[`view_${value}`] }))} />}>
          {view === 'explain' ? <div className="h-full overflow-auto p-3">{nodes.length ? <Explain nodes={nodes} onHover={setHover} /> : <p className="p-5 text-ui-muted">{t.explainEmpty}</p>}</div>
            : view === 'found' ? (run.matches.length ? <Rows count={run.matches.length} height={46} label={t.view_found}>{i => { const m = run.matches[i]; return <button type="button" onClick={() => { setOn(i); page.current?.go(m.start, m.end); }} className={cx('ui-focus w-full h-[46px] flex items-center gap-4 px-5 text-start border-b border-ui-border hover:bg-ui-fill', on === i && 'bg-ui-fill')}><span className="w-8 text-end text-xs text-ui-subtle tabular-nums shrink-0">{i + 1}</span><code dir="ltr" className="truncate text-[13px] flex-1">{m.value || t.nothing}</code>{m.groups.filter(g => g.value !== undefined).slice(0, 3).map(g => <code key={g.number} dir="ltr" className="truncate max-w-28 text-xs text-ui-muted max-sm:hidden">{g.name ?? g.number}: {g.value}</code>)}</button>; }}</Rows> : <p className="p-8 text-ui-muted">{t.noneFound}</p>)
            : view === 'replace' ? <div className="h-full flex flex-col"><div className="p-3 border-b border-ui-border flex gap-2"><TextInput aria-label={t.swapWith} placeholder={t.swapWith} value={swap} onChange={e => setSwap(e.target.value)} className="flex-1 font-mono" /><CopyButton text={run.replaced} label={ui.copy} /></div><pre dir="ltr" className="flex-1 overflow-auto p-5 m-0 font-mono text-[13px] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{run.replaced}</pre><p className="border-t border-ui-border px-5 py-2.5 text-[13px] text-ui-muted">{t.swapHint}</p></div>
            : view === 'cases' ? <div className="h-full overflow-auto"><p className="px-5 py-3 text-[13px] text-ui-muted border-b border-ui-border">{t.casesHint}</p><ul>{lines.map((c, i) => <li key={i} className="flex items-center gap-4 px-5 py-2.5 border-b border-ui-border"><span className={cx('text-[13px] font-medium w-14 shrink-0', c.ok ? 'text-ui-success' : 'text-ui-muted')}>{c.ok ? t.fits : t.fitsNot}</span><code dir="ltr" className="text-[13px] truncate">{c.l}</code></li>)}</ul></div>
            : <div className="h-full flex flex-col"><div className="flex items-start gap-2 p-3 border-b border-ui-border"><div className="flex flex-wrap gap-1.5 flex-1">{CODE_TARGETS.map(c => <Chip key={c.id} active={c.id === target} onClick={() => setTarget(c.id)}>{c.label}</Chip>)}</div><CopyButton size="sm" text={code.build(pattern, flags, swap)} label={ui.copy} /></div>{warnings.map(w => <p key={w} className="px-5 pt-3 text-sm text-ui-warning">{t[`caveat_${w}`] ?? t[w]}</p>)}<div className="flex-1 overflow-auto p-5"><Code lang={LANG[code.language] ?? 'javascript'} code={code.build(pattern, flags, swap)} /></div></div>}
        </Pane>
      </div>
      <div className="mt-5"><Disclosure pad title={t.cheats}><div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-6 pt-1">{CHEAT_SHEET.map(g => <section key={g.id}><h3 className="text-sm font-medium mb-1.5">{t[`cheatGroup_${g.id}`]}</h3><ul>{g.items.map(c => <li key={c.key}><button type="button" onClick={() => (g.id === 'replacement' ? setSwap(s => s + c.token) : put(c.token))} className="ui-focus w-full grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 text-start rounded-lg px-2 -mx-2 py-1.5 hover:bg-ui-fill"><code dir="ltr" className="text-[13px] text-acc-text">{c.token}</code><span className="text-[13px] text-ui-muted">{t[c.key]}</span></button></li>)}</ul></section>)}</div></Disclosure></div>
    </>
  );
}
