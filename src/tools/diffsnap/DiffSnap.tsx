import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, ChevronDown, ChevronUp, Download, FolderOpen, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Chip, CopyButton, Editor, Menu, MenuItem, Pane, Segmented, Toaster, cx, downloadBlob, toast, useFilePicker, usePersisted, useShortcuts, type EditorHandle } from '../../components/ui';
import { TEXT_FILES, readText } from '../../lib/readText';
import { Bits, Rowset } from './components/Result';
import { toHtmlReport, toUnifiedPatch } from './lib/patch';
import { SAMPLES } from './lib/samples';
import { useDiff } from './lib/useDiff';
import { blocks, merged, type Pick } from './lib/view';
import { DEFAULT_OPTIONS, type CompareOptions, type Granularity } from './types';

const BATCH = 400, isBool = (v: unknown) => typeof v === 'boolean', isUnit = (v: unknown) => v === 'line' || v === 'word' || v === 'char';
export default function DiffSnap({ lang, t }: ToolProps) {
  const ui = t.ui, [a, setA] = useState(''), [b, setB] = useState(''), [names, setNames] = useState<[string, string]>(['', '']), left = useRef<EditorHandle>(null), right = useRef<EditorHandle>(null), box = useRef<HTMLDivElement>(null);
  const [unit, setUnit] = usePersisted<Granularity>('diff:unit', 'line', isUnit), [split, setSplit] = usePersisted('diff:split', true, isBool), [fold, setFold] = usePersisted('diff:fold', true, isBool), [spaces, setSpaces] = useState(false), [cased, setCased] = useState(false), [blank, setBlank] = useState(false), [narrow, setNarrow] = useState(false);
  const [open, setOpen] = useState<Set<number>>(new Set()), [picks, setPicks] = useState<Record<number, Pick>>({}), [at, setAt] = useState(-1), [limit, setLimit] = useState(BATCH);
  useEffect(() => { const q = matchMedia('(max-width: 700px)'), f = () => setNarrow(q.matches); f(); q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, []);
  const options = useMemo<CompareOptions>(() => ({ ...DEFAULT_OPTIONS, granularity: unit, whitespace: spaces ? 'all' : 'none', ignoreCase: cased, ignoreBlankLines: blank }), [unit, spaces, cased, blank]);
  const ready = !!a && !!b, { result, busy } = useDiff(ready ? a : '', ready ? b : '', options), lines = result?.kind === 'line' ? result : null;
  useEffect(() => { setPicks({}); setAt(-1); setOpen(new Set()); setLimit(BATCH); }, [result]);
  const list = useMemo(() => (lines ? blocks(lines.rows, fold, open) : []), [lines, fold, open]), stats = result?.stats, same = !!stats && stats.similarity === 1 && (!lines || lines.stats.hunks === 0), hunks = lines?.stats.hunks ?? 0;
  const load = async (side: 0 | 1, files: File[]) => { for (const [i, f] of files.slice(0, side ? 1 : 2).entries()) { const s = side || i; try { const text = await readText(f); (s ? right : left).current?.replace(text); setNames(n => (s ? [n[0], f.name] : [f.name, n[1]])); } catch { toast.error(ui.fileBad); } } };
  const choose = useFilePicker(TEXT_FILES, true);
  const sample = (id: 'prose' | 'code') => { setA(SAMPLES[id].a); setB(SAMPLES[id].b); setNames(['', '']); setUnit(id === 'prose' ? 'word' : 'line'); };
  const jump = (d: 1 | -1) => { const total = hunks || (box.current?.querySelectorAll('[data-hunk]').length ?? 0); if (!total) return; const n = (at + d + total) % total; setAt(n); setLimit(l => Math.max(l, list.findIndex(x => x.kind === 'rows' && x.hunk === n) + 40)); requestAnimationFrame(() => box.current?.querySelector(`[data-hunk="${n}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })); };
  useShortcuts({ 'alt+arrowdown': () => jump(1), 'alt+arrowup': () => jump(-1) }, ['alt+arrowdown', 'alt+arrowup']);
  const pick = useCallback((h: number, p: Pick) => setPicks(x => ({ ...x, [h]: p })), []), unfold = useCallback((n: number) => setOpen(o => new Set(o).add(n)), []), words = { fold: t.hiddenLines, keepOld: t.keepOld, keepNew: t.keepNew, change: t.change };
  const [nameA, nameB] = [names[0] || t.before, names[1] || t.after], text = lines ? merged(lines.rows, picks) : b;
  const report = (kind: 'patch' | 'html' | 'txt') => { if (!lines) return; const o = { nameA, nameB, context: 3 }; downloadBlob(kind === 'patch' ? new Blob([toUnifiedPatch(lines.unified, o, a.endsWith('\n'), b.endsWith('\n'))]) : kind === 'html' ? new Blob([toHtmlReport(lines.unified, lines.stats, o, `${nameA} / ${nameB}`)], { type: 'text/html' }) : new Blob([text]), kind === 'patch' ? 'changes.patch' : kind === 'html' ? 'comparison.html' : names[1] || 'merged.txt'); };
  const side = (s: 0 | 1) => { const value = s ? b : a;
    return <Pane className="h-[34svh] min-h-60" title={s ? nameB : nameA} meta={value ? t.lineCount.replace('{n}', value.split('\n').length.toLocaleString(lang)) : undefined} actions={<><Button size="icon-sm" variant="ghost" aria-label={ui.chooseFile} title={ui.chooseFile} icon={<FolderOpen />} onClick={() => void choose().then(f => load(s, f))} />{value && <Button size="icon-sm" variant="ghost" aria-label={ui.clear} title={ui.clear} icon={<X />} onClick={() => { (s ? right : left).current?.replace(''); setNames(n => (s ? [n[0], ''] : ['', n[1]])); }} />}</>}>
    <Editor ref={s ? right : left} value={value} onChange={s ? setB : setA} wrap={unit !== 'line' || !value} label={s ? t.after : t.before} placeholder={s ? t.pasteAfter : t.pasteBefore} onFile={f => void load(s, [f])} /></Pane>; };

  let hunk = -1;
  return (
    <>
      <Toaster closeLabel={ui.close} />
      <div className="relative grid grid-cols-1 md:grid-cols-2 gap-4">{side(0)}{side(1)}<Button size="icon" variant="secondary" className="absolute! start-1/2 top-1/2 -translate-1/2 rtl:translate-x-1/2 z-2 shadow-ui-float bg-ui-raised! max-md:rotate-90" aria-label={t.swap} title={t.swap} icon={<ArrowLeftRight />} onClick={() => { setA(b); setB(a); setNames(n => [n[1], n[0]]); }} /></div>
      {!a && !b && <p className="flex flex-wrap items-center justify-center gap-2 pt-6 text-sm text-ui-muted">{ui.tryExample}<Chip onClick={() => sample('prose')}>{t.sampleText}</Chip><Chip onClick={() => sample('code')}>{t.sampleCode}</Chip></p>}
      {ready && stats && <section ref={box} className="mt-5 rounded-ui-xl bg-ui-surface shadow-ui-card">
        <header className="sticky top-14 z-10 rounded-t-ui-xl bg-ui-surface/90 backdrop-blur-xl border-b border-ui-border">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 pt-4 pb-3">
            <h2 className="text-xl font-semibold tracking-tight me-auto" role="status">{busy ? ui.working : same ? t.same : t.alike.replace('{n}', (Math.min(99.9, stats.similarity * 100)).toLocaleString(lang, { maximumFractionDigits: 1 }))}</h2>
            {!same && <p className="flex gap-4 text-sm font-medium tabular-nums"><span className="text-ui-success">+{(stats.added + stats.modified).toLocaleString(lang)}</span><span className="text-ui-danger">−{(stats.removed + stats.modified).toLocaleString(lang)}</span></p>}
            {!same && <div className="flex items-center gap-1"><Button size="icon-sm" variant="secondary" aria-label={t.previous} title={`${t.previous} (Alt+↑)`} icon={<ChevronUp />} onClick={() => jump(-1)} /><Button size="icon-sm" variant="secondary" aria-label={t.next} title={`${t.next} (Alt+↓)`} icon={<ChevronDown />} onClick={() => jump(1)} />
              {lines && <Menu trigger={p => <><Button {...p} className="max-sm:hidden!" size="sm" variant="secondary" icon={<Download />}>{ui.download}</Button><Button {...p} className="sm:hidden!" size="icon-sm" variant="secondary" aria-label={ui.download} icon={<Download />} /></>}><MenuItem onClick={() => report('html')}>{t.asPage}</MenuItem><MenuItem onClick={() => report('patch')}>{t.asPatch}</MenuItem><MenuItem onClick={() => report('txt')}>{t.asMerged}</MenuItem></Menu>}{lines && <CopyButton size="sm" text={text} label={t.copyMerged} />}</div>}
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-5 pb-3"><Segmented label={t.unit} value={unit} onChange={setUnit} options={(['line', 'word', 'char'] as const).map(value => ({ value, label: t[`unit_${value}`] }))} /><span className="w-2 shrink-0" />{lines && !narrow && <Chip active={split} onClick={() => setSplit(!split)}>{t.sideBySide}</Chip>}{lines && <Chip active={fold} onClick={() => setFold(!fold)}>{t.onlyChanges}</Chip>}<Chip active={spaces} onClick={() => setSpaces(!spaces)}>{t.noSpaces}</Chip><Chip active={cased} onClick={() => setCased(!cased)}>{t.noCase}</Chip>{lines && <Chip active={blank} onClick={() => setBlank(!blank)}>{t.noBlank}</Chip>}</div>
        </header>
        {same ? <p className="px-5 py-14 text-center text-ui-muted">{spaces || cased || blank ? t.sameLoose : t.sameExact}</p>
          : lines ? <div className="py-2 overflow-hidden rounded-b-ui-xl">{list.slice(0, limit).map(x => <Rowset key={`${x.kind}${x.from}`} rows={lines.rows} block={x} split={split && !narrow} pick={x.kind === 'rows' ? picks[x.hunk] : undefined} active={x.kind === 'rows' && x.hunk >= 0 && x.hunk === at} onPick={pick} onOpen={unfold} w={words} />)}{list.length > limit && <div className="p-4 text-center"><Button variant="secondary" onClick={() => setLimit(l => l + BATCH)}>{t.more}</Button></div>}</div>
          : result?.kind === 'prose' && <p dir="auto" className="px-5 sm:px-8 py-7 max-w-[75ch] mx-auto text-[17px] leading-8 whitespace-pre-wrap [overflow-wrap:anywhere]">{result.segments.map((s, i) => { if (s.kind === 'equal') return <React.Fragment key={i}>{s.text}</React.Fragment>; const starts = i === 0 || result.segments[i - 1].kind === 'equal'; if (starts) hunk++; const Tag = s.kind === 'delete' ? 'del' : 'ins'; return <Tag key={i} data-hunk={starts ? hunk : undefined} className={cx('rounded-[4px] px-0.5', s.kind === 'delete' ? 'bg-red-500/20 text-ui-danger decoration-1' : 'bg-green-500/20 no-underline', hunk === at && 'outline-2 outline-acc')}><Bits segs={null} text={s.text} /></Tag>; })}</p>}
        {stats.truncated && <p className="px-5 py-3 border-t border-ui-border text-[13px] text-ui-warning">{t.rough}</p>}
      </section>}
    </>
  );
}
