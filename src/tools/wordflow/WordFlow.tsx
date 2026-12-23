import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardPaste, Download, Ear, FolderOpen, Maximize2, Minimize2, Redo2, Square, Trash2, Undo2 } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, CopyButton, Menu, MenuItem, Toaster, cx, downloadBlob, toast, useFilePicker, useHashMode, usePersisted, useShortcuts, useUndo } from '../../components/ui';
import { TEXT_FILES, readText } from '../../lib/readText';
import { Change } from './components/Change';
import { Count, type Goal } from './components/Count';
import { Improve, TONE } from './components/Improve';
import { Sheet, type Mark, type SheetHandle } from './components/Sheet';
import { Words } from './components/Words';
import { buildFinder, findMatches, type Range } from './lib/transforms';
import { useAnalysis } from './lib/useAnalysis';
import type { Analysis, IssueKind, LangId } from './types';

export interface Find { q: string; strict: boolean; whole: boolean }
export interface PanelProps extends ToolProps { text: string; a: Analysis; put: (v: string) => void; go: (r: Range) => void; sheet: React.RefObject<SheetHandle | null>; goal: Goal; setGoal: (g: Goal) => void; hidden: IssueKind[]; setHidden: (k: IssueKind[]) => void; forced: LangId | null; setForced: (l: LangId | null) => void; find: Find; setFind: (f: Find) => void }
const PANELS = { count: Count, improve: Improve, change: Change, words: Words }, KEY = 'olove:word:text';
export default function WordFlow({ lang, t }: ToolProps) {
  const [mode] = useHashMode(['count', 'improve', 'change', 'words'] as const, 'count'), doc = useUndo(''), text = doc.value, [forced, setForced] = useState<LangId | null>(null), { a, fresh } = useAnalysis(text, forced), [goal, setGoal] = usePersisted<Goal>('word:goal', { n: 500, unit: 'words', kind: 'min' }), [hidden, setHidden] = usePersisted<IssueKind[]>('word:hidden', [], Array.isArray), [find, setFind] = useState<Find>({ q: '', strict: false, whole: false }), [alone, setAlone] = useState(false), [speaking, setSpeaking] = useState(false), sheet = useRef<SheetHandle>(null), ready = useRef(false), pick = useFilePicker(TEXT_FILES, false), Panel = PANELS[mode];
  useEffect(() => { try { const s = localStorage.getItem(KEY); if (s) doc.reset(s); } catch { /* blocked storage: start empty */ } ready.current = true; return () => speechSynthesis?.cancel(); }, []);
  useEffect(() => { if (!ready.current) return; const id = window.setTimeout(() => { try { if (text) localStorage.setItem(KEY, text); else localStorage.removeItem(KEY); } catch { /* too big or blocked */ } }, 400); return () => clearTimeout(id); }, [text]);
  useEffect(() => { if (mode !== 'change' && mode !== 'words') setFind({ q: '', strict: false, whole: false }); }, [mode]);
  useShortcuts({ 'mod+z': doc.undo, 'shift+mod+z': doc.redo, 'mod+y': doc.redo, escape: () => setAlone(false) }, ['mod+z', 'shift+mod+z', 'mod+y', 'escape']);
  const open = async (f?: File) => { if (!f) return; try { doc.set(await readText(f)); } catch { toast(t.ui.fileBad, 'error'); } };
  const marks = useMemo<Mark[]>(() => { if (find.q) return findMatches(text, buildFinder(find.q, { regex: false, caseSensitive: find.strict, wholeWord: find.whole })).map(r => ({ ...r, color: 'var(--ui-accent)', strong: true })); return mode === 'improve' && fresh && text.length < 150_000 ? a.issues.filter(i => !hidden.includes(i.kind)).map(i => ({ start: i.start, end: i.end, color: TONE[i.kind] })) : []; }, [text, find, mode, a, fresh, hidden]);
  const speak = () => { if (speaking) { speechSynthesis.cancel(); setSpeaking(false); return; } const s = sheet.current?.selection(), u = new SpeechSynthesisUtterance(s && s.end > s.start ? text.slice(s.start, s.end) : text); u.lang = a.lang === 'other' ? lang : a.lang; u.onend = u.onerror = () => setSpeaking(false); setSpeaking(true); speechSynthesis.speak(u); };
  const used = goal.unit === 'words' ? a.counts.words : a.counts.chars, over = goal.kind === 'max' && used > goal.n, met = goal.kind === 'min' && used >= goal.n, file = (blob: Blob, ext: string) => downloadBlob(blob, `${(text.trim().split('\n')[0] || 'text').slice(0, 40).replace(/[\\/:*?"<>|]/g, '').trim() || 'text'}.${ext}`);
  return (
    <div className={cx(alone ? 'fixed inset-0 z-50 overflow-auto bg-ui-bg px-3 sm:px-6 pb-20' : 'grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_21rem] gap-5 items-start')}>
      <Toaster closeLabel={t.ui.close} />
      <div className={cx('min-w-0', alone && 'max-w-3xl mx-auto')}>
        <div className={cx('sticky z-20 bg-ui-bg/85 backdrop-blur-xl pb-2 pt-3', alone ? 'top-0' : 'top-14')}>
          <div className="flex items-center gap-1"><p className="me-auto flex items-baseline gap-2 whitespace-nowrap" aria-live="off"><b className="text-[clamp(1.75rem,5vw,2.5rem)] leading-none font-semibold tracking-[-0.04em] tabular-nums font-sans">{a.counts.words.toLocaleString(lang)}</b><span className="text-ui-muted">{t.words}</span></p>
            <Button size="icon" variant="ghost" icon={<Undo2 />} aria-label={t.ui.undo} disabled={!doc.canUndo} onClick={doc.undo} /><Button size="icon" variant="ghost" icon={<Redo2 />} aria-label={t.ui.redo} disabled={!doc.canRedo} onClick={doc.redo} className="max-sm:hidden" /><Button size="icon" variant="ghost" icon={speaking ? <Square /> : <Ear />} aria-label={speaking ? t.stopVoice : t.listen} disabled={!text} onClick={speak} /><Button size="icon" variant="ghost" icon={alone ? <Minimize2 /> : <Maximize2 />} aria-label={alone ? t.leaveFocus : t.focus} onClick={() => setAlone(!alone)} />
            <Menu align="end" trigger={p => <Button {...p} size="icon" variant="ghost" icon={<Download />} aria-label={t.ui.download} disabled={!text} />}><MenuItem onClick={() => file(new Blob([text], { type: 'text/plain;charset=utf-8' }), 'txt')}>{t.asText}</MenuItem><MenuItem onClick={() => void import('./lib/docx').then(m => m.docx(text)).then(b => file(b, 'docx'))}>{t.asWord}</MenuItem></Menu><CopyButton text={text} disabled={!text} label={t.ui.copy} /></div>
          {goal.n > 0 && text && <div className="mt-2 h-1 rounded-full bg-ui-fill overflow-hidden" role="progressbar" aria-label={t.goal} aria-valuenow={used} aria-valuemax={goal.n}><i className={cx('block h-full rounded-full transition-[width]', over ? 'bg-ui-danger' : met ? 'bg-ui-success' : 'bg-acc')} style={{ width: `${Math.min(100, (used / goal.n) * 100)}%` }} /></div>}
        </div>
        <Sheet ref={sheet} value={text} onChange={doc.set} onFile={f => void open(f)} marks={marks} label={t.yourText} placeholder={t.placeholder} />
        <div className="flex flex-wrap gap-1 mt-2"><Button variant="ghost" size="sm" icon={<ClipboardPaste />} onClick={async () => { try { doc.set(await navigator.clipboard.readText()); } catch { toast(t.ui.failed, 'error'); } }}>{t.ui.paste}</Button><Button variant="ghost" size="sm" icon={<FolderOpen />} onClick={async () => void open((await pick())[0])}>{t.openFile}</Button>{text && <Button variant="ghost" size="sm" icon={<Trash2 />} className="ms-auto" onClick={() => doc.set('')}>{t.ui.clear}</Button>}</div>
      </div>
      {!alone && <aside className="lg:sticky lg:top-18 lg:max-h-[calc(100dvh-5.5rem)] lg:overflow-auto lg:pb-4 lg:-mx-2 lg:px-2" aria-label={t[{ count: 'navCount', improve: 'navImprove', change: 'navChange', words: 'navWords' }[mode]]}><Panel lang={lang} t={t} text={text} a={a} put={doc.set} go={r => sheet.current?.select(r)} sheet={sheet} goal={goal} setGoal={setGoal} hidden={hidden} setHidden={setHidden} forced={forced} setForced={setForced} find={find} setFind={setFind} /></aside>}
    </div>
  );
}
