import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Eye, ImagePlus, Spline, Trash2, TriangleAlert } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Chip, Code, CopyButton, Disclosure, DropZone, Group, Menu, MenuItem, NextSteps, Row, Segmented, Select, Slider, Switch, TextArea, Toaster, ZoomPan, cx, downloadBlob, formatBytes, toast, useDebounced, useFilePicker, usePersisted } from '../../components/ui';
import { useHandoffIntake } from '../../lib/useHandoff';
import { WorkerPool } from '../../lib/workerPool';
import { PLUGINS, settingsForProfile } from './lib/catalog';
import { coloursOf, edit, type Edits } from './lib/edit';
import { FORMATS, toCode, toPng, type Format } from './lib/formats';
import { readSvgFile } from './lib/repair';
import { isSuccess, type OptimizeResult, type OptimizerSettings } from './lib/types';
import type { SvgJob } from './lib/engine.worker';
import { PRESET_SVGS } from './utils/presetSvgs';

type Level = 'safe' | 'balanced' | 'max';
interface Item { id: number; name: string; source: string; result?: OptimizeResult; swap: Record<string, string> }
const isLevel = (v: unknown): v is Level => v === 'safe' || v === 'balanced' || v === 'max', isFormat = (v: unknown): v is Format => FORMATS.some(f => f.id === v);
const ACCEPT = '.svg,.svgz,image/svg+xml', BACKS = { checker: 'ui-checker', light: 'bg-white', dark: 'bg-[#111]' } as const, LEVELS: Level[] = ['safe', 'balanced', 'max'];
const uri = (svg: string, ink: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent((/xmlns=/.test(svg) ? svg : svg.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"')).replace(/currentColor/gi, ink))}`;
/** Drawn in a single colour, so it can follow the text around it without losing shapes. */
const plain = (svg: string) => coloursOf(svg).length <= 1 && !/<(linear|radial)Gradient|<image/i.test(svg);
let seq = 0;

export default function SvgOptimizer({ lang, t }: ToolProps) {
  const ui = t.ui, pct = new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 0 });
  const [items, setItems] = useState<Item[]>([]), [active, setActive] = useState(0), [draft, setDraft] = useState('');
  const [level, setLevel] = usePersisted<Level>('svgopt:level', 'balanced', isLevel), [format, setFormat] = usePersisted<Format>('svgopt:format', 'svg', isFormat);
  const [over, setOver] = useState<Record<string, boolean>>({}), [decimals, setDecimals] = useState<number | null>(null), [pretty, setPretty] = useState(false), [inherit, setInherit] = useState(false), [size, setSize] = useState<'keep' | 'none' | '16' | '24' | '32' | '48'>('keep');
  const [back, setBack] = useState<keyof typeof BACKS>('checker'), [bare, setBare] = useState(false), pool = useRef<WorkerPool<SvgJob, OptimizeResult> | null>(null), run = useRef(0), pick = useFilePicker(ACCEPT, true);
  useEffect(() => () => pool.current?.dispose(), []);

  const settings: OptimizerSettings = useMemo(() => { const s = settingsForProfile(level); return { ...s, enabled: { ...s.enabled, ...over }, floatPrecision: decimals ?? s.floatPrecision, prettify: pretty }; }, [level, over, decimals, pretty]);
  const asked = useDebounced(settings, 160), waiting = items.filter(i => !i.result).length;
  const work = useCallback(async (list: Item[], s: OptimizerSettings, turn: number) => {
    pool.current ??= new WorkerPool(() => new Worker(new URL('./lib/engine.worker.ts', import.meta.url), { type: 'module' }));
    await Promise.all(list.map(async i => { try { const result = await pool.current!.run(async () => (run.current === turn ? { job: { source: i.source, settings: s } } : null)); if (result && run.current === turn) setItems(l => l.map(x => (x.id === i.id ? { ...x, result } : x))); } catch { toast.error(ui.failed); } }));
  }, [ui]);
  const list = useRef(items); list.current = items;
  useEffect(() => { if (list.current.length) void work(list.current, asked, ++run.current); }, [asked, work]);

  const add = useCallback((more: Array<{ name: string; source: string }>) => {
    const made = more.map(m => ({ ...m, id: ++seq, swap: {} })); if (!made.length) return; setItems(l => [...l, ...made]); setActive(made[0].id); void work(made, settings, run.current);
  }, [work, settings]);
  const take = useCallback(async (files: File[]) => { const out: Array<{ name: string; source: string }> = []; let bad = 0; for (const f of files) try { const source = await readSvgFile(f); if (/<svg[\s>]/i.test(source)) out.push({ name: f.name.replace(/\.svgz?$/i, ''), source }); else bad++; } catch { bad++; } if (bad) toast.error(t.notSvg); add(out); }, [add, t]);
  useHandoffIntake((f, _from, more) => void take([f, ...more]));
  useEffect(() => { const on = (e: ClipboardEvent) => { const el = e.target as HTMLElement; if (/^(INPUT|TEXTAREA)$/.test(el.tagName)) return; const s = e.clipboardData?.getData('text') ?? ''; if (/<svg[\s>]/i.test(s)) { e.preventDefault(); add([{ name: 'icon', source: s }]); } }; addEventListener('paste', on); return () => removeEventListener('paste', on); }, [add]);
  const type = (v: string) => { if (/<svg[\s>][\s\S]*(<\/svg>|\/>)/i.test(v)) { setDraft(''); add([{ name: 'icon', source: v }]); } else setDraft(v); };

  const done = (i: Item): string => { if (!isSuccess(i.result ?? null)) return ''; const { output } = i.result as { output: string }, e: Edits = { swap: i.swap, inherit: inherit && plain(output), size: size === 'keep' ? null : size === 'none' ? '' : Number(size) }; return edit(output, e); };
  const ready = useMemo(() => items.map(i => ({ item: i, svg: done(i) })), [items, inherit, size]); // eslint-disable-line react-hooks/exhaustive-deps
  const good = ready.filter(r => r.svg), now = ready.find(r => r.item.id === active) ?? ready[0], item = now?.item, result = item?.result, ok = isSuccess(result ?? null) ? (result as Extract<OptimizeResult, { ok: true }>) : null, fail = result && !ok ? (result as Extract<OptimizeResult, { ok: false }>) : null;
  const sum = good.reduce((s, r) => { const x = r.item.result as Extract<OptimizeResult, { ok: true }>; return { from: s.from + x.inputBytes, to: s.to + new Blob([r.svg]).size, gz: s.gz + x.outputGzip }; }, { from: 0, to: 0, gz: 0 }), saved = sum.from ? 1 - sum.to / sum.from : 0;
  const tints = useMemo(() => (ok ? coloursOf(ok.output).slice(0, 18) : []), [ok]);
  const pieces = good.map(r => ({ name: r.item.name, svg: r.svg })), code = useMemo(() => (now?.svg && item ? toCode({ name: item.name, svg: now.svg }, format, pieces) : ''), [now?.svg, item?.name, format, good.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const kind = FORMATS.find(f => f.id === format)!;

  const zip = async (files: Array<{ name: string; data: string | Blob }>, name: string) => { const { default: JSZip } = await import('jszip'), z = new JSZip(); for (const f of files) { let n = f.name, k = 2; while (z.file(n)) n = f.name.replace(/(\.\w+)$/, `-${k++}$1`); z.file(n, f.data); } downloadBlob(await z.generateAsync({ type: 'blob', compression: 'DEFLATE' }), name); };
  const save = async (as: Format | 'png') => {
    try {
      const f = FORMATS.find(x => x.id === as);
      if (as === 'png') { const made = await Promise.all(pieces.map(async p => ({ name: `${p.name}.png`, data: await toPng(p.svg, 1024) }))); if (made.length === 1) downloadBlob(made[0].data, made[0].name); else await zip(made, 'png.zip'); }
      else if (as === 'sprite') downloadBlob(new Blob([toCode(pieces[0], 'sprite', pieces).split('\n\n')[0]], { type: 'image/svg+xml' }), 'sprite.svg');
      else if (pieces.length === 1) downloadBlob(new Blob([toCode(pieces[0], as)], { type: as === 'svg' ? 'image/svg+xml' : 'text/plain' }), `${pieces[0].name}.${f!.ext}`);
      else await zip(pieces.map(p => ({ name: `${p.name}.${f!.ext}`, data: toCode(p, as) })), `${as}.zip`);
    } catch { toast.error(ui.failed); }
  };
  const ink = back === 'light' ? '#000' : back === 'dark' ? '#fff' : typeof document === 'undefined' ? '#888' : getComputedStyle(document.body).color, canInherit = good.some(r => plain((r.item.result as { output: string }).output)), following = inherit && !!ok && plain(ok.output);
  const swap = (from: string, to: string) => setItems(l => l.map(x => (x.id === item!.id ? { ...x, swap: { ...x.swap, [from]: to } } : x)));

  if (!items.length) return (
    <>
      <Toaster closeLabel={ui.close} />
      <div className="grid lg:grid-cols-2 gap-5">
        <DropZone accept={ACCEPT} multiple onFiles={f => void take(f)} icon={<Spline />} title={t.dropTitle} hint={t.dropHint} buttonLabel={ui.chooseFiles} dropLabel={ui.dropNow} className="min-h-[21rem]" />
        <div className="flex flex-col gap-3"><TextArea aria-label={t.pasteHere} placeholder={`${t.pasteHere}\n\n<svg viewBox="0 0 24 24">…`} value={draft} onChange={e => type(e.target.value)} spellCheck={false} className="flex-1 min-h-[17rem] font-mono text-sm" /><Button fill onClick={() => add(Object.values(PRESET_SVGS).map(p => ({ name: p.fileName.replace('.svg', ''), source: p.code })))}>{ui.tryExample}</Button></div>
      </div>
    </>
  );
  return (
    <DropZone accept={ACCEPT} multiple onFiles={f => void take(f)} dropLabel={ui.dropNow} className="border-0! bg-transparent! p-0! rounded-none! cursor-default block! text-start">
      <Toaster closeLabel={ui.close} />
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] gap-8 items-start space-y-6 lg:space-y-0">
        <div className="space-y-5 min-w-0">
          <div className="relative">
            {now?.svg ? <ZoomPan resetKey={item!.id} labels={{ in: t.zoomIn, out: t.zoomOut, fit: t.zoomFit }} className={cx('h-[44vh] lg:h-[min(58vh,36rem)] rounded-[1.5rem] shadow-ui-card', BACKS[back])}><div className="w-full h-full p-8 sm:p-12"><img src={uri(bare ? item!.source : now.svg, ink)} alt={item!.name} draggable={false} className="w-full h-full object-contain" /></div></ZoomPan>
              : <div className="h-[44vh] rounded-[1.5rem] bg-ui-fill grid place-items-center p-8 text-center">{fail ? <div className="max-w-md space-y-2"><TriangleAlert className="w-7 h-7 mx-auto text-ui-muted" /><p className="font-medium">{t.broken}</p><p className="text-sm text-ui-muted font-mono break-words">{fail.line ? `${t.line} ${fail.line}: ` : ''}{fail.detail}</p></div> : <p className="text-ui-muted">{ui.working}</p>}</div>}
            {now?.svg && <div className="absolute top-3 inset-x-3 flex items-start justify-between pointer-events-none"><div className="pointer-events-auto flex gap-1.5 rounded-full bg-ui-surface/90 p-1.5 shadow-ui-card">{(Object.keys(BACKS) as Array<keyof typeof BACKS>).map(b => <button key={b} type="button" aria-label={t[`back_${b}`]} title={t[`back_${b}`]} aria-pressed={back === b} onClick={() => setBack(b)} className={cx('ui-focus w-6 h-6 rounded-full border border-ui-line aria-pressed:outline-2 aria-pressed:outline-offset-1 aria-pressed:outline-acc', BACKS[b])} />)}</div><Button size="sm" className="pointer-events-auto touch-none" icon={<Eye />} onPointerDown={() => setBare(true)} onPointerUp={() => setBare(false)} onPointerLeave={() => setBare(false)}>{t.holdOriginal}</Button></div>}
          </div>
          {items.length > 1 && <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.25rem,1fr))] gap-2">{ready.map(({ item: i, svg }) => <li key={i.id}><button type="button" aria-pressed={i.id === item!.id} onClick={() => setActive(i.id)} className="ui-focus w-full rounded-2xl p-2 text-center hover:bg-ui-fill aria-pressed:bg-ui-fill aria-pressed:shadow-[inset_0_0_0_2px_var(--ui-accent)]"><span className={cx('block aspect-square rounded-xl p-3', BACKS[back])}>{svg ? <img src={uri(svg, ink)} alt="" className="w-full h-full object-contain" /> : i.result ? <TriangleAlert className="w-5 h-5 m-auto h-full text-ui-muted" /> : null}</span><span className="block mt-1.5 text-xs truncate">{i.name}</span><span className="block text-xs text-ui-muted tabular-nums">{isSuccess(i.result ?? null) ? pct.format(Math.max(0, 1 - new Blob([svg]).size / (i.result as { inputBytes: number }).inputBytes)) : ''}</span></button></li>)}</ul>}
          {now?.svg && <section className="space-y-3"><div className="flex flex-wrap items-center gap-1.5">{FORMATS.map(f => <Chip key={f.id} active={format === f.id} onClick={() => setFormat(f.id)}>{f.label}</Chip>)}<span className="flex-1" /><CopyButton text={code} label={ui.copy} /></div><div className="rounded-2xl bg-ui-surface shadow-ui-card max-h-80 overflow-auto p-4 text-[13px] [&_code]:whitespace-pre-wrap [&_code]:break-all"><Code lang={kind.lang} code={code.length > 20000 ? `${code.slice(0, 20000)}…` : code} /></div></section>}
        </div>
        <aside className="space-y-5 lg:sticky lg:top-24">
          <div>
            <p className="font-display text-[3.25rem] leading-none tracking-tight tabular-nums">{sum.from ? pct.format(Math.max(0, saved)) : '…'}</p>
            <p className="mt-2 text-ui-muted">{waiting ? ui.working : t.fromTo.replace('{0}', formatBytes(sum.from, lang)).replace('{1}', formatBytes(sum.to, lang))}</p>
            {sum.gz > 0 && !waiting && <p className="text-sm text-ui-muted">{t.onServer.replace('{0}', formatBytes(sum.gz, lang))}</p>}
          </div>
          <div className="flex gap-2"><Button fill variant="primary" icon={<Download />} disabled={!good.length} onClick={() => void save('svg')}>{good.length > 1 ? ui.downloadZip : `${ui.download} SVG`}</Button><Menu trigger={p => <Button {...p} aria-label={t.saveAs} title={t.saveAs} disabled={!good.length}>{t.saveAs}</Button>}><MenuItem onClick={() => void save('png')}>PNG</MenuItem>{FORMATS.filter(f => !['svg', 'html'].includes(f.id)).map(f => <MenuItem key={f.id} onClick={() => void save(f.id)}>{f.label}</MenuItem>)}</Menu></div>
          <Group title={t.level}><div className="p-3"><Segmented fill label={t.level} value={level} onChange={v => { setLevel(v); setOver({}); setDecimals(null); }} options={LEVELS.map(value => ({ value, label: t[`level_${value}`] }))} /><p className="px-1 pt-3 text-sm text-ui-muted">{t[`about_${level}`]}</p></div><Row stack label={t.decimals} value={String(settings.floatPrecision)}><Slider label={t.decimals} min={0} max={6} value={settings.floatPrecision} onChange={setDecimals} /></Row></Group>
          {(tints.length > 0 || canInherit) && <Group title={t.colours}>{canInherit && <Row label={t.inherit} hint={t.inheritHint}><Switch label={t.inherit} checked={inherit} onChange={setInherit} /></Row>}{!following && tints.length > 0 && <div className="p-3 grid grid-cols-6 gap-2">{tints.map(c => { const shown = item!.swap[c.hex] ?? c.hex; return <label key={c.hex} title={`${shown}, ${c.uses}×`} className="relative aspect-square rounded-xl border border-ui-line cursor-pointer has-focus-visible:outline-2 outline-acc" style={{ background: shown }}><input type="color" aria-label={`${ui.color} ${c.hex}`} value={shown} onChange={e => swap(c.hex, e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer w-full h-full" /></label>; })}</div>}</Group>}
          <Group title={t.output}><Row label={t.sizeInCode}><Select label={t.sizeInCode} value={size} onChange={setSize} options={[{ value: 'keep', label: t.sizeKeep }, { value: 'none', label: t.sizeNone }, ...(['16', '24', '32', '48'] as const).map(v => ({ value: v, label: `${v} px` }))]} /></Row><Row label={t.pretty}><Switch label={t.pretty} checked={pretty} onChange={setPretty} /></Row><Row label={t.dropTitleTag}><Switch label={t.dropTitleTag} checked={!!settings.enabled.removeTitle} onChange={v => setOver(o => ({ ...o, removeTitle: v }))} /></Row></Group>
          <Disclosure pad title={t.allSteps}><div className="max-h-72 overflow-auto pe-1">{PLUGINS.map(p => <label key={p.id} className="flex items-center gap-3 py-1.5 text-[13px] font-mono cursor-pointer"><input type="checkbox" checked={!!settings.enabled[p.id]} onChange={e => setOver(o => ({ ...o, [p.id]: e.target.checked }))} className="ui-focus w-4 h-4 accent-[var(--ui-accent)]" /><span className="min-w-0 truncate">{p.id}</span></label>)}</div></Disclosure>
          <div className="flex gap-2"><Button size="sm" fill icon={<ImagePlus />} onClick={async () => void take(await pick())}>{ui.addMore}</Button><Button size="sm" fill icon={<Trash2 />} onClick={() => { run.current++; setItems([]); }}>{ui.clear}</Button></div>
          {now?.svg && <NextSteps t={t} lang={lang} from="svg-optimizer" steps={[['favicon-bolt', 'nextFavicon'], ['formatflow', 'nextFormat']]} getResult={async () => ({ blob: new Blob([now.svg], { type: 'image/svg+xml' }), name: `${item!.name}.svg` })} />}
        </aside>
      </div>
    </DropZone>
  );
}
