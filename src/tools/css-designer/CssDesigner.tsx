import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardPaste, Ellipsis, ImagePlus, Link2, Redo2, Undo2 } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Code, CopyButton, Menu, MenuItem, Segmented, Select, TextArea, Toaster, copyText, cx, downloadBlob, toast, useFilePicker, usePersisted, useShortcuts, useUndo } from '../../components/ui';
import { squash, unsquash } from '../../lib/squash';
import { useHandoffIntake } from '../../lib/useHandoff';
import { SIZE, SUBJECTS, type ColorSpace, type Design, type Subject } from './types';
import { toHex, parseColor } from './lib/color';
import { write, type Format } from './lib/css';
import { IDEAS, type Back, type Idea } from './lib/ideas';
import { readCss, revive } from './lib/read';
import { toPng } from './lib/shot';
import { inside } from './components/Element';
import Ideas from './components/Ideas';
import Inspector, { sectionsOf, sizeRow, type Section } from './components/Inspector';
import Stage, { BACKS } from './components/Stage';

const KEEP = 'css-designer', FORMATS = ['css', 'tailwind', 'react'] as const, SPACES = ['hex', 'rgb', 'hsl', 'oklch'] as const, NAMES: Record<Subject, string> = { card: 'card', button: 'button', text: 'title', photo: 'photo', box: 'box' };
const isOne = <T extends string>(all: readonly T[]) => (v: unknown): v is T => all.includes(v as T);

export default function CssDesigner({ t }: ToolProps) {
  const hist = useUndo<Design>(IDEAS[0].design), d = hist.value, [back, setBack] = useState<Back>(IDEAS[0].back), [idea, setIdea] = useState<string | null>(IDEAS[0].id), [open, setOpen] = useState<Section | null>('shadow'), [format, setFormat] = usePersisted<Format>('css-designer-format', 'css', isOne(FORMATS)), [space, setSpace] = usePersisted<ColorSpace>('css-designer-color', 'hex', isOne(SPACES)), [photo, setPhoto] = useState<string | null>(null), [draft, setDraft] = useState<string | null>(null), [ready, setReady] = useState(false);
  const size = useRef<[number, number]>([d.w, d.h]), pick = useFilePicker('image/*'), words = useMemo(() => ({ title: t.sampleTitle as string, label: t.sampleLabel as string }), [t]), section = open && sectionsOf(d).includes(open) ? open : null;

  useEffect(() => { let gone = false; void (async () => { const shared = location.hash.startsWith('#d=') ? revive(await unsquash(location.hash.slice(3))) : null; let saved: { d?: unknown; back?: Back } | null = null; try { saved = JSON.parse(localStorage.getItem(KEEP) ?? 'null'); } catch { /* starts afresh */ } if (gone) return; if (shared) history.replaceState(null, '', location.pathname); const first = shared ?? revive(saved?.d); if (first) { hist.reset(first); setIdea(null); setBack(shared ? 'auto' : saved?.back ?? 'auto'); } setReady(true); })(); return () => { gone = true; }; /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  useEffect(() => { if (!ready || idea) return; const id = setTimeout(() => { try { localStorage.setItem(KEEP, JSON.stringify({ d, back })); } catch { /* only on the page */ } }, 500); return () => clearTimeout(id); }, [d, back, ready, idea]);

  const change = useCallback((f: (d: Design) => Design) => { setIdea(null); hist.set(f); }, [hist.set]), choose = (i: Idea) => { hist.set(i.design); setBack(i.back); setIdea(i.id); if (i.design.shadow.on || i.design.subject === 'text') setOpen(i.design.subject === 'text' ? 'fill' : i.design.fill.kind === 'gradient' && !i.design.move.hover ? 'fill' : 'shadow'); else setOpen(i.design.clip.on ? 'clip' : 'fill'); };
  const read = (css: string): boolean => { const next = readCss(css, d); if (!next) return false; change(() => next); setOpen(next.shadow.on ? 'shadow' : next.fill.kind === 'gradient' ? 'fill' : 'corners'); return true; }, latest = useRef(read); latest.current = read;
  useEffect(() => { const paste = (e: ClipboardEvent) => { if ((e.target as Element).closest?.('input,textarea,[contenteditable]')) return; const x = e.clipboardData?.getData('text/plain') ?? ''; if (x.trim() && latest.current(x)) { e.preventDefault(); toast(t.cssRead, 'success'); } }; addEventListener('paste', paste); return () => removeEventListener('paste', paste); }, [t]);
  // A palette from another tool becomes a gradient.
  useHandoffIntake(f => void f.text().then(x => { const found = [...new Set((x.match(/#[\da-f]{6}\b/gi) ?? []).map(c => toHex(parseColor(c)!)))].slice(0, 6); if (found.length > 1) { change(q => ({ ...q, fill: { ...q.fill, kind: 'gradient', gradient: { ...q.fill.gradient, stops: found.map((color, i) => ({ color, alpha: 1, at: Math.round((i / (found.length - 1)) * 100) })) } } })); setOpen('fill'); } }));
  useShortcuts({ 'mod+z': hist.undo, 'shift+mod+z': hist.redo, 'mod+y': hist.redo });

  const code = useMemo(() => write(d, format, space, NAMES[d.subject]), [d, format, space]);
  const share = async () => { await copyText(`${location.origin}${location.pathname}#d=${await squash(d)}`); toast(t.ui.linkCopied, 'success'); }, save = async () => { try { const [w, h] = size.current; downloadBlob(await toPng({ ...d, w, h }, `<div class="x" style="${d.subject === 'button' || d.subject === 'text' ? 'white-space:nowrap' : `width:${w}px;height:${h}px`}">${inside(d, words, photo)}</div>`), `${NAMES[d.subject]}.png`); } catch { toast(t.ui.failed, 'error'); } };
  const own = () => void pick().then(f => { if (!f[0]) return; const r = new FileReader(); r.onload = () => { setPhoto(r.result as string); change(q => ({ ...q, subject: 'photo', fill: { ...q.fill, kind: 'none' }, w: SIZE.photo[0], h: SIZE.photo[1] })); }; r.readAsDataURL(f[0]); });
  const page = `<!doctype html>\n<meta charset="utf-8">\n<style>\nbody { display: grid; place-items: center; min-height: 100vh; margin: 0; }\n${write(d, 'css', space, NAMES[d.subject])}\n</style>\n${d.subject === 'button' ? `<button class="button">${d.text.label || words.label}</button>` : `<div class="${NAMES[d.subject]}"${d.subject === 'text' ? '' : ` style="width: ${d.w}px; height: ${d.h}px"`}>${d.subject === 'text' ? d.text.label || words.title : ''}</div>`}\n`;

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-[176px_minmax(0,1fr)_320px] gap-x-6 gap-y-4 lg:items-start">
      <Toaster closeLabel={t.ui.close} />
      <div className="min-w-0 order-1"><Ideas t={t} on={idea} words={words} onPick={choose} /></div>
      <div className="min-w-0 lg:space-y-4 lg:order-2 max-lg:contents">
        <div className="max-lg:order-2 flex flex-wrap items-center gap-2 justify-between"><Segmented label={t.subject} value={d.subject} onChange={subject => change(q => ({ ...q, subject, fill: q.fill.kind === 'none' && subject !== 'photo' ? { ...q.fill, kind: 'plain' } : q.fill, w: SIZE[subject][0], h: SIZE[subject][1], text: { ...q.text, label: '', size: subject === 'text' ? 56 : subject === 'button' ? 17 : q.text.size } }))} options={SUBJECTS.map(v => ({ value: v, label: t[`sub_${v}`] }))} />
          <span className="flex items-center"><Button size="icon" variant="ghost" icon={<Undo2 />} disabled={!hist.canUndo} aria-label={t.ui.undo} title={t.ui.undo} onClick={hist.undo} /><Button size="icon" variant="ghost" icon={<Redo2 />} disabled={!hist.canRedo} aria-label={t.ui.redo} title={t.ui.redo} onClick={hist.redo} /><Button size="icon" variant="ghost" icon={<Link2 />} aria-label={t.ui.share} title={t.ui.share} onClick={() => void share()} /><Menu align="end" className="w-64" trigger={p => <Button size="icon" variant="ghost" icon={<Ellipsis />} aria-label={t.more} title={t.more} {...p} />}><MenuItem hint="PNG" onClick={() => void save()}>{t.savePicture}</MenuItem><MenuItem hint="HTML" onClick={() => downloadBlob(new Blob([page], { type: 'text/html' }), `${NAMES[d.subject]}.html`)}>{t.savePage}</MenuItem></Menu></span></div>
        <div className="max-lg:order-3 max-lg:sticky max-lg:top-14 z-20 max-lg:-mx-4 max-lg:px-4 max-lg:py-2 max-lg:bg-ui-bg"><Stage t={t} d={d} back={back} section={section} photo={photo} words={words} onChange={change} size={size} /></div>
        <div className="max-lg:order-4 flex flex-wrap items-center justify-between gap-3">
          <div role="radiogroup" aria-label={t.behind} className="flex items-center gap-2"><span className="text-[13px] text-ui-muted me-1">{t.behind}</span>{(['auto', 'light', 'dark', 'color', 'photo'] as const).map(b => <button key={b} type="button" role="radio" aria-checked={back === b} aria-label={t[`back_${b}`]} title={t[`back_${b}`]} onClick={() => setBack(b)} className={cx('ui-focus w-7 h-7 rounded-full cursor-pointer', b === 'auto' && 'bg-ui-surface', back === b ? 'ring-2 ring-[var(--ui-accent)] ring-offset-2 ring-offset-ui-bg' : 'ring-1 ring-ui-border-strong')} style={b === 'auto' ? undefined : { background: BACKS[b] }} />)}</div>
          {d.subject !== 'button' && d.subject !== 'text' && <span className="flex items-center gap-2">{d.subject === 'photo' && <Button size="sm" variant="ghost" icon={<ImagePlus />} onClick={own}>{t.ownPhoto}</Button>}{sizeRow(d, t, change)}</span>}
        </div>
        <div className="max-lg:order-6 rounded-ui-xl bg-ui-surface shadow-ui-card overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 p-2.5 border-b border-ui-border"><Segmented label={t.format} value={format} onChange={setFormat} options={[{ value: 'css', label: 'CSS' }, { value: 'tailwind', label: 'Tailwind' }, { value: 'react', label: 'React' }]} /><Select label={t.colorAs} value={space} onChange={setSpace} options={SPACES.map(v => ({ value: v, label: v.toUpperCase() }))} /><span className="flex gap-2 ms-auto"><Button variant="ghost" icon={<ClipboardPaste />} aria-expanded={draft !== null} onClick={() => setDraft(x => x === null ? '' : null)}>{t.pasteCss}</Button><CopyButton variant="primary" text={code} label={t.ui.copy} /></span></div>
          {draft !== null && <div className="p-4 space-y-3 border-b border-ui-border"><TextArea autoFocus rows={4} aria-label={t.pasteCss} placeholder={'box-shadow: 0 8px 24px rgba(0,0,0,.2);\nborder-radius: 16px;'} value={draft} onChange={e => setDraft(e.target.value)} className="font-mono text-[14px]" /><div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setDraft(null)}>{t.cancel}</Button><Button variant="primary" disabled={!draft.trim()} onClick={() => { if (read(draft)) setDraft(null); else toast(t.cssUnknown, 'error', 6000); }}>{t.useCss}</Button></div></div>}
          <Code code={code} lang={format === 'react' ? 'javascript' : 'css'} className="p-5 text-[14px] leading-relaxed max-h-96 overflow-auto" />
        </div>
      </div>
      <div className="min-w-0 order-5 lg:order-3 lg:sticky lg:top-18 lg:max-h-[calc(100vh-88px)] lg:overflow-y-auto lg:-m-2 lg:p-2 [scrollbar-width:thin]"><Inspector t={t} d={d} open={section} onOpen={setOpen} onChange={change} /></div>
    </div>
  );
}
