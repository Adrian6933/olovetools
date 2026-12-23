import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, FileImage, FileMinus2, FileText, Files, FileOutput, ListChecks, Lock, PenLine, Plus, Redo2, RotateCw, Scissors, Signature as SignIcon, Trash2, Undo2, Copy, ScanLine, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Card, Menu, MenuItem, Popover, Slider, TextInput, Toaster, cx, toast, useFilePicker, usePersisted, useShortcuts, useUndo } from '../../components/ui';
import { useHandoffIntake } from '../../lib/useHandoff';
import type { Deck, Sheet, Source } from './types';
import { turned } from './lib/geometry';
import { parsePageRange } from './lib/pageRange';
import { Locked, forget, isBlank, isPdf, isPhoto, newId, openPdf, openPhoto, pageHas, photoSize, scanned, sheetsOf, type Paper } from './lib/sources';
import { Desk, type Tool } from './components/Desk';
import { Fan } from './components/Fan';
import { Save, type Aim } from './components/Save';
import { Table } from './components/Table';

type Goal = 'merge' | 'sign' | 'split' | 'squeeze' | 'pictures' | 'words' | 'lock' | 'fill';
const EMPTY: Deck = { sheets: [], answers: {} }, ACCEPT = 'application/pdf,.pdf,image/*,.heic,.heif,.tif,.tiff';

export default function PdfFlow({ lang, t }: ToolProps) {
  const { value: deck, set: change, undo, redo, reset, canUndo, canRedo } = useUndo<Deck>(EMPTY), sources = useRef(new Map<string, Source>()), [name, setName] = useState(''), [picked, setPicked] = useState(new Set<string>()), [at, setAt] = useState<{ id: string; begin?: Tool } | null>(null), [over, setOver] = useState(false), [busy, setBusy] = useState(0), [shut, setShut] = useState<{ file: File; wrong: boolean }[]>([]), [key, setKey] = useState(''), [paper, setPaperNow] = usePersisted<Paper>('pdf:paper', 'photo'), [size, setSize] = usePersisted('pdf:size', 150), [only, setOnly] = useState<{ sheets: Sheet[]; n: number } | null>(null), [range, setRange] = useState(''), [word, setWord] = useState(''), [aim, setAim] = useState<Aim>({ as: 'pdf', weight: 'original', lock: false });
  const goal = useRef<Goal>('merge'), depth = useRef(0), camera = useRef<HTMLInputElement>(null), pick = useFilePicker(ACCEPT, true), { sheets } = deck, chosen = useMemo(() => sheets.filter(s => picked.has(s.id)), [sheets, picked]);
  const lay = useCallback((s: Source) => { sources.current.set(s.id, s); const fresh = sheetsOf(s, paper); change(d => ({ ...d, sheets: [...d.sheets, ...fresh] })); return fresh; }, [change, paper]);

  const add = async (files: File[]) => {
    const good = files.filter(f => isPdf(f) || isPhoto(f)), first = !sheets.length; if (good.length < files.length) toast(t.notThis, 'error'); if (!good.length) return;
    if (!name) setName(good[0].name.replace(/\.\w{2,5}$/, '')); setBusy(b => b + 1); const laid: Sheet[] = [];
    try { for (const f of good) try { laid.push(...lay(isPdf(f) ? await openPdf(f) : await openPhoto(f))); } catch (e) { if (e instanceof Locked) setShut(q => [...q, { file: f, wrong: false }]); else toast(t.broken.replace('{name}', f.name), 'error', 6000); } } finally { setBusy(b => b - 1); }
    if (first && laid.length) begin(laid);
  };
  /** Takes someone who came to do one thing straight to it. */
  const begin = (laid: Sheet[]) => {
    const g = goal.current; goal.current = 'merge';
    if (g === 'sign') setAt({ id: laid.at(-1)!.id, begin: 'sign' }); else if (g === 'fill') { const page = laid.find(s => sources.current.get(s.source!)?.fields.some(f => f.page === s.page)); setAt({ id: (page ?? laid[0]).id, begin: page ? 'hand' : 'text' }); }
    else if (g === 'split') change(d => ({ ...d, sheets: d.sheets.map((s, i) => ({ ...s, cut: i < d.sheets.length - 1 })) }));
    if (g === 'squeeze' || g === 'pictures' || g === 'words' || g === 'lock') setAim({ as: g === 'pictures' || g === 'words' ? g : 'pdf', weight: g === 'squeeze' ? 'light' : 'original', lock: g === 'lock' });
  };
  const unlock = async (e: React.FormEvent) => { e.preventDefault(); const { file } = shut[0]; try { const first = !sheets.length, laid = lay(await openPdf(file, key)); setShut(q => q.slice(1)); setKey(''); if (first) begin(laid); } catch (err) { if (err instanceof Locked) setShut(q => [{ file, wrong: true }, ...q.slice(1)]); else { toast(t.broken.replace('{name}', file.name), 'error'); setShut(q => q.slice(1)); } } };
  const addPick = async (g: Goal = 'merge') => { goal.current = g; await add(await pick()); }, take = useRef(add); take.current = add;
  useHandoffIntake((f, _from, more) => void add([f, ...more]));
  useEffect(() => {
    const has = (e: DragEvent) => e.dataTransfer?.types.includes('Files'), enter = (e: DragEvent) => { if (has(e)) { depth.current++; setOver(true); } }, leave = () => { depth.current = Math.max(0, depth.current - 1); if (!depth.current) setOver(false); }, move = (e: DragEvent) => { if (has(e)) e.preventDefault(); };
    const drop = (e: DragEvent) => { if (!has(e)) return; e.preventDefault(); depth.current = 0; setOver(false); void take.current([...e.dataTransfer!.files]); }, paste = (e: ClipboardEvent) => { if (!(e.target as HTMLElement).closest('input, textarea') && e.clipboardData?.files.length) void take.current([...e.clipboardData.files]); };
    addEventListener('dragenter', enter); addEventListener('dragleave', leave); addEventListener('dragover', move); addEventListener('drop', drop); addEventListener('paste', paste); return () => { removeEventListener('dragenter', enter); removeEventListener('dragleave', leave); removeEventListener('dragover', move); removeEventListener('drop', drop); removeEventListener('paste', paste); };
  }, []);

  const edit = (f: (s: Sheet) => Sheet) => change(d => ({ ...d, sheets: d.sheets.map(s => (picked.has(s.id) ? f(s) : s)) })), drop = () => { change(d => ({ ...d, sheets: d.sheets.filter(s => !picked.has(s.id)) })); setPicked(new Set()); };
  const twin = () => change(d => ({ ...d, sheets: d.sheets.flatMap(s => (picked.has(s.id) ? [s, { ...s, id: newId(), cut: false }] : [s])) })), blank = () => change(d => { const near = d.sheets.filter(s => picked.has(s.id)).at(-1) ?? d.sheets.at(-1), at = near ? d.sheets.indexOf(near) + 1 : 0; return { ...d, sheets: [...d.sheets.slice(0, at), { id: newId(), source: null, page: 0, w: near?.w ?? 595.28, h: near?.h ?? 841.89, turn: 0, marks: [], cut: false }, ...d.sheets.slice(at)] }; });
  const clean = async () => { setBusy(b => b + 1); try { const swap = new Map<string, string>(); for (const id of new Set(chosen.map(s => s.source))) { const s = sources.current.get(id ?? ''); if (s?.kind !== 'photo') continue; if (s.from) swap.set(s.id, s.from); else { const made = [...sources.current.values()].find(x => x.from === s.id) ?? (await scanned(s)); sources.current.set(made.id, made); swap.set(s.id, made.id); } } change(d => ({ ...d, sheets: d.sheets.map(s => (picked.has(s.id) && swap.has(s.source ?? '') ? { ...s, source: swap.get(s.source!)! } : s)) })); } finally { setBusy(b => b - 1); } };
  const choose = (f: (s: Sheet, i: number) => boolean) => setPicked(new Set(sheets.filter(f).map(s => s.id)));
  const search = async (test: (s: Sheet) => Promise<boolean>) => { setBusy(b => b + 1); try { const ok = new Set<string>(); for (const s of sheets) if (await test(s).catch(() => false)) ok.add(s.id); setPicked(ok); if (!ok.size) toast(t.noneLike); } finally { setBusy(b => b - 1); } };
  const setPaper = (p: Paper) => { setPaperNow(p); change(d => ({ ...d, sheets: d.sheets.map(s => { const src = sources.current.get(s.source ?? ''); return src?.kind === 'photo' ? { ...s, ...photoSize(src.sizes[0], p) } : s; }) })); };
  const leave = () => { forget(sources.current.values()); sources.current = new Map(); reset(EMPTY); setPicked(new Set()); setName(''); setAim({ as: 'pdf', weight: 'original', lock: false }); setOnly(null); };
  useShortcuts(at ? {} : { 'mod+z': undo, 'shift+mod+z': redo, 'mod+a': () => choose(() => true), delete: drop, backspace: drop, r: () => edit(s => ({ ...s, turn: turned(s.turn + 90) })), escape: () => setPicked(new Set()) });
  const wanted = parsePageRange(range, sheets.length), photos = sheets.some(s => sources.current.get(s.source ?? '')?.kind === 'photo'), GOALS: [Goal, React.ReactNode, string][] = [['merge', <Files />, t.goalMerge], ['sign', <SignIcon />, t.goalSign], ['squeeze', <FileMinus2 />, t.goalSqueeze], ['split', <Scissors />, t.goalSplit], ['pictures', <FileImage />, t.goalPictures], ['words', <FileText />, t.goalWords], ['fill', <PenLine />, t.goalFill], ['lock', <Lock />, t.goalLock]];
  return (
    <div className={cx('rounded-ui-xl transition-shadow duration-200', over && 'shadow-[0_0_0_4px_var(--ui-accent)]')}>
      <Toaster closeLabel={t.ui.close} /><input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={e => { void add([...(e.target.files ?? [])]); e.target.value = ''; }} />
      {shut[0] && <Card className="mb-5 p-5"><form onSubmit={e => void unlock(e)} className="flex flex-wrap items-center gap-3"><Lock className="w-5 h-5 text-acc-text" aria-hidden="true" /><p className="min-w-0 flex-1 basis-52"><span className="block font-semibold truncate">{shut[0].file.name}</span><span role="status" className={cx('text-sm', shut[0].wrong ? 'text-ui-danger' : 'text-ui-muted')}>{shut[0].wrong ? t.wrongPassword : t.isLocked}</span></p><TextInput type="password" autoFocus autoComplete="off" value={key} aria-label={t.password} placeholder={t.password} onChange={e => setKey(e.target.value)} className="flex-1 basis-40 max-w-64" /><Button type="submit" variant="primary" disabled={!key}>{t.unlock}</Button><Button size="icon" variant="ghost" icon={<X />} aria-label={t.ui.close} onClick={() => { setShut(q => q.slice(1)); setKey(''); }} /></form></Card>}
      {!sheets.length ? (
        <div className="flex flex-col items-center text-center">
          <button type="button" disabled={busy > 0} onClick={() => void addPick()} className="ui-focus group flex flex-col items-center cursor-pointer rounded-ui-xl px-6 pt-2 pb-4"><Fan open={over} busy={busy > 0} /><span className="mt-8 inline-flex items-center justify-center h-14 px-9 rounded-full bg-acc text-acc-ink text-lg font-semibold transition-transform group-active:scale-[.98]">{busy ? t.ui.working : over ? t.ui.dropNow : t.choosePdf}</span></button>
          <p className="mt-2 text-ui-muted">{t.orDrop}</p>
          <ul aria-label={t.goals} className="flex flex-wrap justify-center gap-2 mt-9 max-w-2xl">{GOALS.map(([g, icon, label]) => <li key={g}><button type="button" onClick={() => void addPick(g)} className="ui-focus flex items-center gap-2 h-11 px-4 rounded-full bg-ui-fill hover:bg-ui-fill-strong text-[15px] font-medium cursor-pointer transition-colors [&_svg]:w-[18px] [&_svg]:h-[18px] [&_svg]:text-acc-text">{icon}{label}</button></li>)}<li><button type="button" onClick={() => camera.current?.click()} className="ui-focus pointer-coarse:flex hidden items-center gap-2 h-11 px-4 rounded-full bg-ui-fill text-[15px] font-medium cursor-pointer [&_svg]:w-[18px] [&_svg]:h-[18px] [&_svg]:text-acc-text"><Camera />{t.takePhoto}</button></li></ul>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_21rem] gap-6 lg:gap-9 items-start">
          <section aria-label={t.pages} className="min-w-0">
            <div className="flex flex-wrap items-center gap-1 mb-6">
              <div className="flex items-center gap-1.5 me-auto min-w-0 basis-full sm:basis-auto sm:flex-1 sm:max-w-72"><TextInput value={name} aria-label={t.fileName} placeholder={t.defaultName} onChange={e => setName(e.target.value.replace(/[\\/:*?"<>|]/g, ''))} /><span className="text-ui-muted">.pdf</span></div>
              <Button size="icon" variant="ghost" icon={<Undo2 />} aria-label={t.ui.undo} disabled={!canUndo} onClick={undo} /><Button size="icon" variant="ghost" icon={<Redo2 />} aria-label={t.ui.redo} disabled={!canRedo} onClick={redo} />
              <span className="hidden sm:block w-24 mx-2"><Slider label={t.pageSize} value={size} min={90} max={300} onChange={setSize} /></span>
              <Popover label={t.choosePages} align="end" trigger={p => <Button variant="ghost" icon={<ListChecks />} {...p}>{t.choosePages}</Button>}>{close => <div className="w-64 grid gap-3">
                <div className="flex flex-wrap gap-1.5"><Button size="sm" onClick={() => { choose(() => true); close(); }}>{t.pickAll}</Button><Button size="sm" onClick={() => { choose((_, i) => i % 2 === 0); close(); }}>{t.pickOdd}</Button><Button size="sm" onClick={() => { choose((_, i) => i % 2 === 1); close(); }}>{t.pickEven}</Button><Button size="sm" onClick={() => { close(); void search(async s => !s.marks.length && (!s.source || isBlank(sources.current.get(s.source)!, s.page))); }}>{t.pickBlank}</Button></div>
                <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (wanted.invalid || !wanted.pages.length) return; const on = new Set(wanted.pages); choose((_, i) => on.has(i)); close(); }}><TextInput value={range} aria-label={t.pickRange} aria-invalid={wanted.invalid} placeholder="1-3, 8" onChange={e => setRange(e.target.value)} /><Button type="submit" size="sm" className="h-11" disabled={wanted.invalid || !wanted.pages.length}>{t.pick}</Button></form>
                <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (!word.trim()) return; close(); void search(s => pageHas(sources.current.get(s.source ?? '')!, s.page, word.trim())); }}><TextInput value={word} aria-label={t.pickWord} placeholder={t.pickWord} onChange={e => setWord(e.target.value)} /><Button type="submit" size="sm" className="h-11" disabled={!word.trim()}>{t.pick}</Button></form></div>}</Popover>
              <Menu align="end" trigger={p => <Button icon={<Plus />} {...p}>{t.add}</Button>}><MenuItem onClick={() => void addPick()}>{t.addFiles}</MenuItem><MenuItem onClick={() => camera.current?.click()}>{t.takePhoto}</MenuItem><MenuItem onClick={blank}>{t.addBlank}</MenuItem><MenuItem onClick={leave}>{t.startOver}</MenuItem></Menu>
            </div>
            <Table t={t} deck={deck} change={change} sources={sources.current} picked={picked} setPicked={setPicked} open={id => setAt({ id })} size={size} />
            <p role="status" className="mt-6 text-sm text-ui-muted text-center">{busy ? t.ui.working : t.tableHint}</p>
          </section>
          <aside className="lg:sticky lg:top-18"><Save key={`${aim.as}${aim.weight}${aim.lock}`} lang={lang} t={t} deck={deck} change={change} sources={sources.current} name={name} aim={aim} photos={photos} paper={paper} setPaper={setPaper} only={only} /></aside>
          {chosen.length > 0 && !at && <div role="toolbar" aria-label={t.choosePages} className="fixed z-40 bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 flex items-center gap-0.5 max-w-[calc(100vw-1rem)] overflow-x-auto rounded-full bg-ui-raised shadow-ui-pop p-1.5 ps-4 [scrollbar-width:none]">
            <span className="text-sm font-semibold tabular-nums whitespace-nowrap me-2">{t.nPicked.replace('{n}', String(chosen.length))}</span><Button size="icon" variant="ghost" icon={<RotateCw />} title={t.rotate} aria-label={t.rotate} onClick={() => edit(s => ({ ...s, turn: turned(s.turn + 90) }))} /><Button size="icon" variant="ghost" icon={<Copy />} title={t.duplicate} aria-label={t.duplicate} onClick={twin} /><Button size="icon" variant="ghost" icon={<Scissors />} title={t.cut} aria-label={t.cut} onClick={() => edit(s => ({ ...s, cut: !chosen.every(c => c.cut) }))} />
            {chosen.some(s => sources.current.get(s.source ?? '')?.kind === 'photo') && <Button size="icon" variant="ghost" icon={<ScanLine />} title={t.likeScan} aria-label={t.likeScan} disabled={busy > 0} onClick={() => void clean()} />}
            <Button size="icon" variant="ghost" icon={<FileOutput />} title={t.saveThese} aria-label={t.saveThese} onClick={() => setOnly(o => ({ sheets: chosen, n: (o?.n ?? 0) + 1 }))} /><Button size="icon" variant="ghost" icon={<Trash2 />} title={t.ui.remove} aria-label={t.ui.remove} onClick={drop} /><Button size="icon" variant="ghost" icon={<X />} title={t.unpick} aria-label={t.unpick} onClick={() => setPicked(new Set())} /></div>}
          {at && <Desk key={at.begin ?? 'open'} t={t} deck={deck} change={change} sources={sources.current} at={at.id} begin={at.begin} go={id => setAt(a => ({ ...a, id }))} close={() => setAt(null)} undo={undo} redo={redo} canUndo={canUndo} canRedo={canRedo} />}
        </div>
      )}
    </div>
  );
}
