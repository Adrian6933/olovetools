import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, Copy, Download, Ellipsis, Play, Plus, Redo2, Square, Undo2, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Menu, MenuItem, Progress, Select, Toaster, copyText, cx, downloadBlob, toast, useFilePicker, usePersisted, useShortcuts, useUndo } from '../../components/ui';
import { isSupportedImage } from '../../lib/decodeImage';
import { canEncodeMp4 } from '../../lib/encode';
import { readText } from '../../lib/readText';
import { squash, unsquash } from '../../lib/squash';
import { loadFont as loadText } from '../../lib/studioFonts';
import { useHandoffIntake } from '../../lib/useHandoff';
import { usePlay } from '../../lib/usePlay';
import { blank, step as newStep, type Doc, type MarkKind, type Step, type Style } from './types';
import { linesIn, mark, rewrite, secrets, split, tidy, veil } from './lib/edit';
import { film } from './lib/film';
import { forLink, reviveDoc, reviveStyle } from './lib/keep';
import { CODE_FILES, LANGS, byName, guess, langName } from './lib/langs';
import { dress, frameOf, setCode } from './lib/layout';
import { toFilm, toHtml, toImage, toVector } from './lib/out';
import { loadFont, measured, scaleFor } from './lib/paint';
import { hasLang, loadLang, toLines } from './lib/prism';
import { SAMPLE, STORY } from './lib/samples';
import type { Look } from './lib/themes';
import Panel from './components/Panel';
import Stage from './components/Stage';

const KEEP = 'codecard', LONG = 40;
const isLooks = (v: unknown): v is Look[] => Array.isArray(v) && v.every(x => x && typeof x.id === 'string' && x.paper && Array.isArray(x.paper.colors));

export default function Codecard({ t }: ToolProps) {
  const hist = useUndo<Doc>(SAMPLE), d = hist.value, [cur, setCur] = useState(0), [fresh, setFresh] = useState(true), [ready, setReady] = useState(false), [loads, setLoads] = useState(0), [photo, setPhoto] = useState<ImageBitmap | null>(null), [scale, setScale] = usePersisted('codecard-scale', 2), [own, setOwn] = usePersisted<Look[]>('codecard-looks', [], isLooks), [made, setMade] = useState<number | null>(null), [busy, setBusy] = useState(false), [quiet, setQuiet] = useState('');
  const { at, play, stop } = usePlay(), pickFile = useFilePicker(CODE_FILES), pickPhoto = useFilePicker('image/*'), pointer = useRef<[number, number]>([0, 0]), abort = useRef<AbortController>(undefined), i = Math.min(cur, d.steps.length - 1), st = d.steps[i], s = d.style;

  useEffect(() => { let gone = false; void (async () => {
    const shared = location.hash.startsWith('#c=') ? reviveDoc(await unsquash(location.hash.slice(3))) : null; let saved: Doc | null = null; try { saved = reviveDoc(JSON.parse(localStorage.getItem(KEEP) ?? 'null')); } catch { /* starts afresh */ } if (gone) return; if (shared) history.replaceState(null, '', location.pathname);
    const first = shared ?? saved ?? (innerWidth < 640 ? { ...SAMPLE, style: { ...SAMPLE.style, pad: 28 } } : null); if (first) hist.reset(first); if (shared ?? saved) setFresh(false); await Promise.all([loadFont((first ?? SAMPLE).style.font), loadLang((first ?? SAMPLE).lang || guess((first ?? SAMPLE).steps[0].code)).catch(() => undefined)]); if (!gone) setReady(true);
  })(); return () => { gone = true; }; /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  useEffect(() => { if (!ready || fresh) return; const id = setTimeout(() => { try { localStorage.setItem(KEEP, JSON.stringify(d)); } catch { /* no room: it stays on the page */ } }, 500); return () => clearTimeout(id); }, [d, ready, fresh]);

  // The whole series is in one language, which the name, or else the longest step, gives away.
  const found = useMemo(() => byName(d.name) || guess(d.steps.reduce((a, b) => b.code.length > a.length ? b.code : a, '')), [d.name, d.steps]), lang = d.lang || found;
  useEffect(() => { let gone = false; const all: Promise<unknown>[] = [loadFont(s.font)]; if (lang && !hasLang(lang)) all.push(loadLang(lang).catch(() => { if (!gone) toast(t.noColors, 'error'); })); if (d.title || d.by) all.push(loadText('Inter', 700), loadText('Inter', 500)); void Promise.all(all).then(() => { if (!gone) setLoads(n => n + 1); }); return () => { gone = true; }; }, [lang, s.font, !!(d.title || d.by), t]); // eslint-disable-line react-hooks/exhaustive-deps
  const measure = ready ? measured : undefined, colored = ready && hasLang(lang), lines = useMemo(() => d.steps.map(x => toLines(x.code, colored ? lang : '')), [d.steps, lang, colored]), blocks = useMemo(() => d.steps.map((x, n) => setCode(x, lines[n], { style: s, wrap: d.wrap, first: d.first, measure })), [d.steps, lines, s, d.wrap, d.first, measure, loads]); // eslint-disable-line react-hooks/exhaustive-deps
  const fit = useMemo(() => d.steps.length > 1 ? frameOf(d, blocks, measure) : undefined, [d, blocks, measure]), movie = useMemo(() => film(d, blocks), [d, blocks]), block = at !== null ? movie.at(at * movie.total) : blocks[i], scene = useMemo(() => dress(d, block, { measure, fit }), [d, block, measure, fit]);

  const roll = useRef(false); useEffect(() => { if (roll.current) { roll.current = false; play(movie.total); } }, [movie, play]);

  const set = useCallback((f: (d: Doc) => Doc) => { setFresh(false); hist.set(f); }, [hist.set]), part = (p: Partial<Doc>) => set(x => ({ ...x, ...p })), style = (p: Partial<Style>) => hist.set(x => ({ ...x, style: { ...x.style, ...p } })), onStep = (n: Step) => set(x => ({ ...x, steps: x.steps.map((q, j) => j === i ? n : q) }));
  const load = (code: string, name = '') => { stop(); if (name) setQuiet(''); const id = byName(name) || guess(code), clean = tidy(code, id === 'json' && code.length < 200_000).slice(0, 200_000); set(x => ({ ...x, lang: name || x.steps.length === 1 ? '' : x.lang, name: name || (x.steps.length > 1 ? x.name : ''), first: 1, wrap: clean.split('\n').some(l => l.length > 110) ? 90 : 0, steps: name || x.steps.length === 1 ? [newStep(clean)] : x.steps.map((q, j) => j === i ? newStep(clean) : q) })); if (name) setCur(0); };
  const open = async (f: File) => { if (isSupportedImage(f)) { try { setPhoto(await createImageBitmap(f)); style({ paper: { kind: 'photo', colors: [] } }); } catch { toast(t.ui.fileBad, 'error'); } return; } if (f.size > 2e6) { toast(t.tooBig, 'error'); return; } try { load(await readText(f), f.name); } catch { toast(t.ui.fileBad, 'error'); } };
  const latest = useRef({ open, load }); latest.current = { open, load }; useHandoffIntake(f => void latest.current.open(f));
  useEffect(() => {
    const paste = (e: ClipboardEvent) => { if ((e.target as Element).closest?.('input,textarea,[contenteditable]')) return; const f = e.clipboardData?.files[0], x = e.clipboardData?.getData('text/plain') ?? ''; if (f) { e.preventDefault(); void latest.current.open(f); } else if (x.trim()) { e.preventDefault(); latest.current.load(x); } };
    const over = (e: DragEvent) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); }, drop = (e: DragEvent) => { const f = e.dataTransfer?.files[0]; if (f) { e.preventDefault(); void latest.current.open(f); } }; addEventListener('paste', paste); addEventListener('dragover', over); addEventListener('drop', drop); return () => { removeEventListener('paste', paste); removeEventListener('dragover', over); removeEventListener('drop', drop); };
  }, []);
  const undo = () => { stop(); hist.undo(); }, redo = () => { stop(); hist.redo(); }; useShortcuts({ 'mod+z': undo, 'shift+mod+z': redo, 'mod+y': redo }, ['mod+z', 'shift+mod+z', 'mod+y']);

  const onSelect = useCallback((a: number, b: number) => { pointer.current = [a, b]; }, []), clampSel = (): [number, number] => { const n = st.code.length; return [Math.min(n, pointer.current[0]), Math.min(n, pointer.current[1])]; }, addMark = (k: MarkKind, l = linesIn(st.code, ...clampSel())) => onStep(mark(st, l, k)), addVeil = (a: number, b: number) => { if (a < b) onStep(veil(st, a, b)); else toast(t.pickFirst); };
  const leaks = useMemo(() => d.steps.map(secrets), [d.steps]), leak = leaks.flat().length, count = st.code.split('\n').length, note = leak && quiet !== 'keys' ? 'keys' : count > LONG && d.steps.length === 1 && quiet !== 'long' ? 'long' : '', cuts = note === 'long' ? split(st, 24) : [];
  const addStep = () => { stop(); if (d.steps.length >= 20) return; set(x => ({ ...x, steps: [...x.steps.slice(0, i + 1), { ...x.steps[i], marks: {} }, ...x.steps.slice(i + 1)] })); setCur(i + 1); }, dropStep = (n: number) => { stop(); set(x => ({ ...x, steps: x.steps.filter((_, j) => j !== n) })); setCur(c => Math.max(0, c >= n ? c - 1 : c)); }, back = (n: number) => { set(x => { const q = [...x.steps]; [q[n - 1], q[n]] = [q[n], q[n - 1]]; return { ...x, steps: q }; }); setCur(n - 1); };

  const name = (d.name.replace(/\.\w+$/, '') || d.title || 'codecard').trim().replace(/[\\/:*?"<>|\n]+/g, '').slice(0, 60) || 'codecard', stillOf = (n: number) => dress(d, blocks[n], { measure, fit });
  const save = async (as: 'png' | 'jpg' | 'webp' | 'svg' | 'zip' | 'mp4' | 'gif') => {
    stop(); if (busy || made !== null) return; if (as === 'mp4' || as === 'gif') { const a = abort.current = new AbortController(); setMade(0); try { downloadBlob(await toFilm(d, blocks, movie, as, photo, setMade, a.signal), `${name}.${as}`); } catch { if (!a.signal.aborted) toast(t.ui.failed, 'error'); } finally { setMade(null); } return; }
    setBusy(true); try { if (as === 'svg') downloadBlob(await toVector(stillOf(i), name, photo), `${name}.svg`); else if (as === 'zip') { const zip = new (await import('jszip')).default(); for (let n = 0; n < d.steps.length; n++) zip.file(`${name}-${n + 1}.png`, await toImage(stillOf(n), scale, 'image/png', photo)); downloadBlob(await zip.generateAsync({ type: 'blob' }), `${name}.zip`); } else downloadBlob(await toImage(stillOf(i), scale, as === 'png' ? 'image/png' : as === 'jpg' ? 'image/jpeg' : 'image/webp', photo), `${name}.${as}`); } catch { toast(t.ui.failed, 'error'); } finally { setBusy(false); }
  };
  const copy = async (rich = false) => { stop(); try { if (rich) { const x = toHtml(d, i, lines[i]); await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([x.html], { type: 'text/html' }), 'text/plain': new Blob([x.text], { type: 'text/plain' }) })]); } else await navigator.clipboard.write([new ClipboardItem({ 'image/png': toImage(stillOf(i), scale, 'image/png', photo) })]); toast(t.ui.copied, 'success'); } catch { toast(t.ui.failed, 'error'); } };
  const share = async () => { const x = await squash(forLink(d)); if (x.length > 12000) { toast(t.linkLong, 'error', 6000); return; } await copyText(`${location.origin}${location.pathname}#c=${x}`); toast(t.ui.linkCopied, 'success'); }, q = scaleFor(scene, scale), toggle = () => at !== null ? stop() : play(movie.total);

  return (
    <div className="space-y-5 pb-4">
      <Toaster closeLabel={t.ui.close} /><style>{'.codecard-box{color:transparent;-webkit-text-fill-color:transparent}.codecard-box::selection{background:var(--pick);color:transparent}'}</style>
      <div className="flex flex-wrap items-center gap-2">
        <Select className="max-w-48" label={t.language} value={d.lang} onChange={v => part({ lang: v })} options={[{ value: '', label: found ? t.autoLang.replace('{x}', langName(found)) : t.ui.auto }, ...LANGS.map(l => ({ value: l.id, label: l.name }))]} />
        <span className="flex gap-1 ms-auto"><Button size="icon" variant="ghost" icon={<Undo2 />} disabled={!hist.canUndo} aria-label={t.ui.undo} title={t.ui.undo} onClick={undo} /><Button size="icon" variant="ghost" icon={<Redo2 />} disabled={!hist.canRedo} aria-label={t.ui.redo} title={t.ui.redo} onClick={redo} />
          <Menu align="end" className="w-72" trigger={p => <Button size="icon" variant="ghost" icon={<Ellipsis />} aria-label={t.more} title={t.more} {...p} />}><MenuItem onClick={() => void pickFile().then(f => { if (f[0]) void open(f[0]); })}>{t.openFile}</MenuItem><MenuItem onClick={() => { setCur(0); set(x => ({ ...blank(), style: x.style })); }}>{t.startOver}</MenuItem><MenuItem onClick={() => { setCur(0); hist.set(x => ({ ...STORY, style: x.style })); setTimeout(() => play(film(STORY, STORY.steps.map((a, n) => setCode(a, toLines(STORY.steps[n].code, ''), { style: s, wrap: 0, first: 1 }))).total), 60); }}>{t.storySample}</MenuItem><MenuItem onClick={() => void copy(true)}>{t.copyRich}</MenuItem><MenuItem onClick={() => void share()}>{t.copyLink}</MenuItem></Menu></span>
      </div>
      <Stage t={t} doc={d} step={st} block={block} scene={scene} photo={photo} ready={ready} still={at !== null} fresh={fresh} onStep={onStep} onName={v => part({ name: v })} onPaste={x => load(x)} onSelect={onSelect} onMark={(l, k) => addMark(k, l)} onVeil={addVeil} />
      {note && <div role="status" className="mx-auto max-w-xl flex flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-ui-lg bg-ui-surface shadow-ui-card py-2.5 ps-5 pe-2.5 text-[15px]"><p className="flex-1 min-w-48">{note === 'keys' ? t.leak : t.longCode.replace('{n}', String(count))}</p><Button size="sm" variant="primary" onClick={() => { if (note === 'keys') set(x => ({ ...x, steps: x.steps.map((a, n) => leaks[n].reduce((z, [p, r]) => veil(z, p, r), a)) })); else set(x => ({ ...x, steps: cuts })); }}>{note === 'keys' ? t.hideIt : t.cutIn.replace('{n}', String(cuts.length))}</Button><Button size="icon" variant="ghost" icon={<X />} aria-label={t.ui.close} title={t.ui.close} onClick={() => setQuiet(note)} /></div>}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {d.steps.length > 1 && d.steps.map((_, n) => <span key={n} className={cx('group inline-flex items-center rounded-full h-9 transition-colors', n === i && at === null ? 'bg-acc text-acc-ink' : 'bg-ui-fill text-ui-text')}><button type="button" aria-pressed={n === i} onClick={() => { stop(); setCur(n); }} className="ui-focus h-9 min-w-9 px-3.5 rounded-full text-[14px] font-medium tabular-nums cursor-pointer" aria-label={t.stepN.replace('{n}', String(n + 1))}>{n + 1}</button>{n === i && at === null && <>{n > 0 && <button type="button" aria-label={t.earlier} title={t.earlier} onClick={() => back(n)} className="ui-focus grid place-items-center w-7 h-9 cursor-pointer opacity-75 hover:opacity-100"><ChevronLeft className="w-4 h-4" /></button>}<button type="button" aria-label={t.dropStep} title={t.dropStep} onClick={() => dropStep(n)} className="ui-focus grid place-items-center w-8 h-9 pe-1.5 cursor-pointer opacity-75 hover:opacity-100"><X className="w-4 h-4" /></button></>}</span>)}
        <Button size="sm" variant="ghost" icon={<Plus />} onClick={addStep}>{t.addStep}</Button><Button size="sm" variant="ghost" icon={at !== null ? <Square /> : <Play />} onClick={toggle}>{at !== null ? t.stop : t.play}</Button>
      </div>
      <div className="sticky bottom-3 z-30">
        {made !== null ? <div className="flex items-center gap-3 rounded-ui-xl bg-ui-surface shadow-ui-pop ring-1 ring-ui-border p-4"><Progress className="flex-1" value={made} label={t.ui.working} /><Button size="icon" variant="ghost" icon={<X />} aria-label={t.cancel} title={t.cancel} onClick={() => abort.current?.abort()} /></div>
          : <Panel t={t} doc={d} px={`${Math.round(scene.w * q)} × ${Math.round(scene.h * q)}`} own={own} photo={!!photo} playing={at !== null} onDoc={part} onStyle={style} scale={scale} onScale={setScale} onPlay={toggle} onPhoto={() => { if (photo && s.paper.kind !== 'photo') style({ paper: { kind: 'photo', colors: [] } }); else void pickPhoto().then(f => { if (f[0]) void open(f[0]); }); }} onOwn={l => style(reviveStyle({ ...s, ...l }))} onKeep={l => setOwn(l ? own.filter(x => x.id !== l.id) : [...own, { ...s, id: `own-${Date.now()}`, name: '' }].slice(-12))} onMark={k => addMark(k)} onVeil={() => addVeil(...clampSel())} onClear={() => onStep({ ...st, marks: {}, veils: [] })} actions={<>
            <Button variant="secondary" icon={<Copy />} onClick={() => void copy()}>{t.copyPicture}</Button>
            <Menu align="end" side="top" className="w-72" trigger={p => <Button variant="primary" icon={<Download />} disabled={busy} {...p}>{t.ui.download}</Button>}><MenuItem hint="PNG" onClick={() => void save('png')}>{t.asPicture}</MenuItem><MenuItem hint="JPG" onClick={() => void save('jpg')}>{t.asLight}</MenuItem><MenuItem hint="SVG" onClick={() => void save('svg')}>{t.asVector}</MenuItem>{d.steps.length > 1 && <MenuItem hint="ZIP" onClick={() => void save('zip')}>{t.asAll}</MenuItem>}{canEncodeMp4() && <MenuItem hint="MP4" onClick={() => void save('mp4')}>{t.asVideo}</MenuItem>}<MenuItem hint="GIF" onClick={() => void save('gif')}>{t.asGif}</MenuItem></Menu></>} />}
      </div>
    </div>
  );
}
