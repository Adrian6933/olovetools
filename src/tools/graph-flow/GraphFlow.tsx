import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Ellipsis, FolderOpen, Link2, Pause, Play, Redo2, Undo2, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Menu, MenuItem, Progress, Segmented, Select, Slider, Toaster, copyText, downloadBlob, toast, useFilePicker, useShortcuts, useUndo } from '../../components/ui';
import { canEncodeMp4 } from '../../lib/encode';
import { loadFont } from '../../lib/studioFonts';
import { useHandoffIntake } from '../../lib/useHandoff';
import { SHAPES, type At, type Doc, type Grid, type Kind, type Look, type Part, type Shape } from './types';
import { MAX_ROWS, flip, fromText, guessKind, guessUnit, readGrid, toCsv } from './lib/data';
import { examples, lookOf } from './lib/examples';
import { OldExcel, TABLE_FILES, openTable, type Page } from './lib/files';
import { pack, revive, unpack } from './lib/link';
import { lasts, moment, sceneOf, toPng, toVideo, type Job } from './lib/out';
import { toSvg } from './lib/paint';
import { usePlay } from '../../lib/usePlay';
import Kinds from './components/Kinds';
import Options from './components/Options';
import Sheet from './components/Sheet';
import Stage from './components/Stage';

const KEEP = 'graph-flow', RATIO: Record<Shape, string> = { wide: '16:9', classic: '4:3', square: '1:1', portrait: '4:5', story: '9:16' };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function GraphFlow({ lang, t }: ToolProps) {
  const doc = useUndo<Doc | null>(null), d = doc.value, [sample, setSample] = useState<string | null>(null), [pages, setPages] = useState<Page[]>([]), [page, setPage] = useState('0'), [night, setNight] = useState(true), [fonts, setFonts] = useState(0), [made, setMade] = useState<number | null>(null), [when, setWhen] = useState<number | null>(null);
  const { at, play, stop } = usePlay(), texts = useRef<Record<Part, HTMLInputElement | null>>({ title: null, sub: null, note: null }), abort = useRef<AbortController>(undefined), pick = useFilePicker(TABLE_FILES), list = useMemo(() => examples(lang, t), [lang, t]), words = useMemo(() => ({ total: t.total, other: t.other }), [t]);
  const small = () => innerWidth < 640 ? { shape: 'portrait' as const, text: 1.2 } : {}, start = useCallback((id: string) => { const e = list.find(x => x.id === id)!; return { grid: e.grid, look: lookOf(e, { dark: document.documentElement.dataset.theme !== 'light', ...small() }) }; }, [list]);

  // The chart only exists on the page: how wide a text is depends on the typeface of each device.
  useEffect(() => { let gone = false; void (async () => {
    const shared = location.hash.startsWith('#g=') ? await unpack(location.hash.slice(3)) : null; let saved: Doc | null = null; try { saved = revive(JSON.parse(localStorage.getItem(KEEP) ?? 'null')); } catch { /* starts afresh */ } if (gone) return; if (shared) history.replaceState(null, '', location.pathname);
    const first = shared ?? saved; doc.reset(first ?? start('money')); if (!first) setSample('money'); if (!calm()) play(0.9);
  })(); return () => { gone = true; }; /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  useEffect(() => { const see = () => setNight(document.documentElement.dataset.theme !== 'light'); see(); const o = new MutationObserver(see); o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); return () => o.disconnect(); }, []);
  useEffect(() => { if (!d || sample) return; const id = setTimeout(() => { try { const s = JSON.stringify([d.grid, d.look]); if (s.length < 1.5e6) localStorage.setItem(KEEP, s); } catch { /* no room: it only stays in the page */ } }, 500); return () => clearTimeout(id); }, [d, sample]);
  const font = d?.look.font; useEffect(() => { if (font) void Promise.all([400, 600, 700].map(w => loadFont(font, w))).then(() => setFonts(n => n + 1)); }, [font]);

  const set = (f: (d: Doc) => Doc) => { setSample(null); doc.set(x => x && f(x)); }, look = useCallback((l: Partial<Look>) => { doc.set(x => x && { ...x, look: { ...x.look, ...l } }); }, [doc.set]), onGrid = (grid: Grid) => set(x => ({ ...x, grid }));
  const job = useMemo<Job | null>(() => d && { table: readGrid(d.grid, d.look, lang), look: d.look, lang, words }, [d, lang, words]), race = d?.look.kind === 'race', steps = Math.max(1, (job?.table.rows.length ?? 1) - 1);
  const scene = useMemo(() => job && sceneOf(job, at !== null ? moment(job, at) : race && when !== null ? { when } : {}), [job, at, when, race, fonts]); // eslint-disable-line react-hooks/exhaustive-deps
  const colorOf = (a: At) => { const i = scene?.items.find(q => q.at && (a.r < 0 ? q.at.c === a.c : q.at.r === a.r) && (q.k === 'dot' || q.k === 'path' && (q.fill || q.stroke))); return !i || i.k === 'text' ? '#888888' : i.k === 'dot' ? i.fill : i.fill ?? i.stroke!; };
  const colors = useMemo(() => new Map(job?.table.cols.filter(() => !['pie', 'donut', 'funnel', 'waterfall', 'treemap', 'heat'].includes(job.look.kind)).map(c => [c.id, colorOf({ c: c.id, r: -1 })])), [job, fonts]); // eslint-disable-line react-hooks/exhaustive-deps
  const front = useRef<HTMLDivElement>(null), show = (j: Job) => { setWhen(null); const y = front.current?.getBoundingClientRect(); if (y && (y.top < 0 || y.top > innerHeight * 0.7)) front.current!.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' }); if (!calm() && j.table.rows.length * j.table.cols.length < 500) play(j.look.kind === 'race' ? lasts(j)[0] : 0.8); };

  const load = (grid: Grid, title = '') => { if (grid.length < 2 || grid[0].length < 2) { toast(t.notTable, 'error'); return; } setSample(null); const base = d?.look ?? lookOf(list[0], small()), table = readGrid(grid, { hide: [], sort: 'none' }, lang); if (grid.length > MAX_ROWS) toast(t.cutRows.replace('{n}', String(MAX_ROWS))); if (!table.cols.length) toast(t.noNumbers, 'error', 6000);
    const next: Doc = { grid, look: { ...base, kind: guessKind(table), title, sub: '', note: '', ...guessUnit(grid), focus: null, ink: {}, hide: [], lines: null, min: null, max: null, goal: null, sort: 'none', stack: 'none', values: null } }; doc.set(next); show({ table, look: next.look, lang, words }); };
  const open = async (f: File) => { try { const p = await openTable(f); if (!p.length) { toast(t.notTable, 'error'); return; } setPages(p); setPage('0'); load(p[0].grid, f.name.replace(/\.\w+$/, '').replace(/[_-]+/g, ' ')); } catch (e) { toast(e instanceof OldExcel ? t.oldExcel : t.notTable, 'error', 7000); } }, opened = useRef(open); opened.current = open;
  useHandoffIntake(f => void open(f)); const loaded = useRef(load); loaded.current = load;
  useEffect(() => {
    const paste = (e: ClipboardEvent) => { if ((e.target as Element).closest?.('input,textarea,[contenteditable]')) return; const f = e.clipboardData?.files[0], s = e.clipboardData?.getData('text/plain') ?? ''; if (f && !/^image/.test(f.type)) { e.preventDefault(); void opened.current(f); } else if (/[\t\n]/.test(s.trim())) { e.preventDefault(); setPages([]); loaded.current(fromText(s)); } };
    const over = (e: DragEvent) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); }, drop = (e: DragEvent) => { const f = e.dataTransfer?.files[0]; if (f) { e.preventDefault(); void opened.current(f); } }; addEventListener('paste', paste); addEventListener('dragover', over); addEventListener('drop', drop); return () => { removeEventListener('paste', paste); removeEventListener('dragover', over); removeEventListener('drop', drop); };
  }, []);
  useShortcuts({ 'mod+z': doc.undo, 'shift+mod+z': doc.redo, 'mod+y': doc.redo });

  const kind = (k: Kind) => { if (!job) return; look({ kind: k, focus: null, values: null }); show({ ...job, look: { ...job.look, kind: k } }); };
  const column = (c: number, to: number | null) => set(x => { const move = (i: number) => to === null ? (i > c ? i - 1 : i) : i === c ? to : i === to ? c : i, l = x.look, keep = (i: number) => to !== null || i !== c, ink = Object.fromEntries(Object.entries(l.ink).flatMap(([k, v]) => k[0] !== 'c' ? [[k, v]] : keep(+k.slice(1)) ? [[`c${move(+k.slice(1))}`, v]] : [])); return { grid: x.grid.map(r => { const q = [...r]; if (to === null) q.splice(c, 1); else [q[c], q[to]] = [q[to], q[c]]; return q; }), look: { ...l, ink, hide: l.hide.filter(keep).map(move), lines: l.lines?.filter(keep).map(move) ?? null, focus: null } }; });
  const name = (d?.look.title || t[`kind_${d?.look.kind ?? 'column'}`]).trim().replace(/[\\/:*?"<>|]+/g, '').slice(0, 60) || 'grafico', still = race && when !== null ? when : undefined;
  const save = async (as: 'png' | 'svg' | 'mp4' | 'gif' | 'csv') => {
    if (!job || !scene || !d) return; if (as === 'csv') { downloadBlob(new Blob(['\ufeff', toCsv(d.grid)], { type: 'text/csv' }), `${name}.csv`); return; } if (as === 'svg') { downloadBlob(new Blob([toSvg(sceneOf(job, { when: still }), { name, size: true })], { type: 'image/svg+xml' }), `${name}.svg`); return; } if (as === 'png') { downloadBlob(await toPng(job, 3, still), `${name}.png`); return; }
    stop(); const a = abort.current = new AbortController(); setMade(0); try { downloadBlob(await toVideo(job, as, setMade, a.signal), `${name}.${as}`); } catch { if (!a.signal.aborted) toast(t.ui.failed, 'error'); } finally { setMade(null); }
  };
  const copy = async () => { if (!job) return; try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': toPng(job, 2, still) })]); toast(t.ui.copied, 'success'); } catch { toast(t.ui.failed, 'error'); } }, share = async () => { if (!d) return; const s = await pack(d); if (s.length > 12000) { toast(t.linkLong, 'error', 6000); return; } await copyText(`${location.origin}${location.pathname}#g=${s}`); toast(t.ui.linkCopied, 'success'); };

  if (!d || !job || !scene) return <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] gap-5" aria-busy="true"><div className="lg:col-span-2 h-24 rounded-ui-lg bg-ui-fill/50" /><div className="hidden lg:block rounded-ui-lg bg-ui-surface shadow-ui-card" /><div className="aspect-[4/5] sm:aspect-video rounded-ui-lg bg-ui-surface shadow-ui-card" /></div>;
  const [w, h] = SHAPES[d.look.shape], moving = at !== null;
  return (
    <div className="space-y-4">
      <Toaster closeLabel={t.ui.close} />
      <Kinds t={t} lang={lang} table={job.table} look={d.look} dark={night} onPick={kind} />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] gap-5 items-start">
        <div className="order-2 lg:order-1 min-w-0 space-y-3 lg:sticky lg:top-18">
          <Sheet t={t} grid={d.grid} look={d.look} colors={colors} onGrid={onGrid} onLook={look} onColumn={column} tools={<>
            <Button variant="primary" className="flex-1" icon={<FolderOpen />} onClick={() => void pick().then(f => { if (f[0]) void open(f[0]); })}>{t.openTable}</Button>
            <Menu align="end" trigger={p => <Button variant="secondary" {...p}>{t.examples}</Button>}>{list.map(e => <MenuItem key={e.id} active={sample === e.id} onClick={() => { const x = start(e.id); doc.set(x); setSample(e.id); setPages([]); show({ table: readGrid(x.grid, x.look, lang), look: x.look, lang, words }); }}>{e.title}</MenuItem>)}</Menu>
            <Menu align="end" trigger={p => <Button size="icon" variant="ghost" icon={<Ellipsis />} aria-label={t.more} title={t.more} {...p} />}><MenuItem onClick={() => set(x => ({ grid: flip(x.grid), look: { ...x.look, ink: {}, hide: [], lines: null, focus: null } }))}>{t.flipTable}</MenuItem><MenuItem onClick={() => { setPages([]); set(x => ({ grid: [['', ''], ['', ''], ['', '']], look: { ...x.look, title: '', sub: '', note: '', ink: {}, hide: [], lines: null, focus: null } })); }}>{t.emptyTable}</MenuItem></Menu></>} />
          {pages.length > 1 && <label className="flex items-center justify-between gap-3 px-1 text-[15px] text-ui-muted">{t.whichPage}<Select className="max-w-52" label={t.whichPage} value={page} onChange={v => { setPage(v); load(pages[+v].grid, pages[+v].name); }} options={pages.map((p, i) => ({ value: `${i}`, label: p.name || `${i + 1}` }))} /></label>}
        </div>
        <div className="order-1 lg:order-2 min-w-0 space-y-4">
          <div ref={front} className="mx-auto scroll-mt-20" style={{ maxWidth: `min(100%, calc(76vh * ${w / h}))` }}>
            <div className="rounded-ui-lg shadow-ui-card [&_svg]:rounded-ui-lg"><Stage t={t} lang={lang} scene={scene} table={job.table} look={d.look} grid={d.grid} colorOf={colorOf} still={moving} onLook={look} onCell={(r, c, v) => onGrid(d.grid.map((x, i) => i === r ? x.map((q, j) => j === c ? v : q) : x))} onPart={p => { const i = texts.current[p]; i?.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); i?.focus({ preventScroll: true }); }} /></div>
          </div>
          {race && <Slider label={t.moment} min={0} max={steps} step={0.01} value={at !== null ? at * steps : when ?? steps} onChange={v => { stop(); setWhen(v); }} />}
          {made !== null ? <div className="flex items-center gap-3 rounded-ui-lg bg-ui-surface shadow-ui-card p-3"><Progress className="flex-1" value={made} label={t.ui.working} /><Button size="icon" variant="ghost" icon={<X />} aria-label={t.cancel} title={t.cancel} onClick={() => abort.current?.abort()} /></div> : <div className="flex flex-wrap items-center gap-2">
            <Segmented label={t.shape} value={d.look.shape} onChange={v => look({ shape: v })} options={(Object.keys(SHAPES) as Shape[]).map(v => ({ value: v, label: RATIO[v] }))} />
            <span className="flex gap-1 me-auto"><Button size="icon" variant="ghost" icon={<Undo2 />} disabled={!doc.canUndo} title={t.ui.undo} aria-label={t.ui.undo} onClick={doc.undo} /><Button size="icon" variant="ghost" icon={<Redo2 />} disabled={!doc.canRedo} title={t.ui.redo} aria-label={t.ui.redo} onClick={doc.redo} /><Button size="icon" variant="ghost" icon={moving ? <Pause /> : <Play />} title={t.playIt} aria-label={t.playIt} onClick={() => { if (moving) { if (race) setWhen(at! * steps); stop(); } else play(lasts(job)[0], race && when !== null && when < steps - 0.01 ? when / steps : 0); }} /><Button size="icon" variant="ghost" icon={<Link2 />} title={t.shareLink} aria-label={t.shareLink} onClick={() => void share()} /></span>
            <Button variant="secondary" onClick={() => void copy()}>{t.copyPicture}</Button>
            <Menu align="end" className="w-72" trigger={p => <Button variant="primary" icon={<Download />} {...p}>{t.ui.download}</Button>}><MenuItem hint="PNG" onClick={() => void save('png')}>{t.savePicture}</MenuItem><MenuItem hint="SVG" onClick={() => void save('svg')}>{t.saveVector}</MenuItem>{canEncodeMp4() && <MenuItem hint="MP4" onClick={() => void save('mp4')}>{t.saveVideo}</MenuItem>}<MenuItem hint="GIF" onClick={() => void save('gif')}>{t.saveGif}</MenuItem><MenuItem hint="CSV" onClick={() => void save('csv')}>{t.saveData}</MenuItem></Menu>
          </div>}
          <Options t={t} look={d.look} table={job.table} onLook={look} texts={texts} />
        </div>
      </div>
    </div>
  );
}
