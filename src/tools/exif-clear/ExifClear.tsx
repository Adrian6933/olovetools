import React, { useCallback, useRef, useState } from 'react';
import { Aperture, Camera, Clock, FileText, Film, Image as ImageIcon, MapPin, ShieldCheck, User, Wand2, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Disclosure, DropZone, NextSteps, Segmented, Switch, Toaster, cx, copyText, downloadBlob, formatBytes, toast, useFilePicker, usePersisted } from '../../components/ui';
import { useHandoffIntake } from '../../lib/useHandoff';
import { ACCEPT, MIME_BY_FORMAT, cleanedName, loadFile } from './lib/intake';
import { THUMBNAIL_ID, buildSelection, clean, inspect, type PresetId, type Report, type Selection } from './lib/report';
import type { TagCategory, TagRisk } from './lib/tags';
import { OTHER_ACCEPT, cleanFile, kindOf, readFacts, type FileKind, type FileReport } from './lib/files';

interface Done { blob: Blob; name: string; left: number; removed: number }
interface Item { id: number; file: File; kind: 'image' | FileKind; name: string; thumb: string; bytes?: Uint8Array; report?: Report; other?: FileReport; manual?: Selection; converted?: boolean; done?: Done }
interface Line { id: string; name: string; value: string; category: TagCategory; risk: TagRisk }

const ICONS: Record<TagCategory, React.ReactNode> = { location: <MapPin />, identity: <User />, time: <Clock />, device: <Camera />, software: <Wand2 />, capture: <Aperture />, image: <ImageIcon /> };
const LABEL: Record<TagCategory, string> = { location: 'catLocation', identity: 'catIdentity', time: 'catTime', device: 'catDevice', software: 'catSoftware', capture: 'catCapture', image: 'catImage' };
const ORDER: TagCategory[] = ['location', 'identity', 'time', 'device', 'software', 'capture', 'image'];
const PRESETS: PresetId[] = ['full', 'gps', 'identity', 'custom'];
const isPrefs = (v: unknown): v is { preset: PresetId; icc: boolean; rename: boolean } => !!v && PRESETS.includes((v as { preset: PresetId }).preset);
let seq = 0;

const linesOf = (i: Item): Line[] => i.report
  ? [...i.report.tags.map(r => ({ id: r.id, name: r.name, value: r.value, category: r.category, risk: r.risk })), ...i.report.blocks.filter(b => b.removable && b.kind !== 'exif' && b.kind !== 'icc').map(b => ({ id: b.id, name: b.label, value: b.preview || '', category: (b.kind === 'time' ? 'time' : b.kind === 'comment' || b.kind === 'iptc' ? 'identity' : 'software') as TagCategory, risk: 'medium' as TagRisk })), ...(i.report.thumbnailBytes ? [{ id: THUMBNAIL_ID, name: 'Thumbnail', value: '', category: 'image' as TagCategory, risk: 'medium' as TagRisk }] : [])]
  : (i.other?.facts ?? []).map((f, k) => ({ ...f, id: String(k) }));

export default function ExifClear({ lang, t }: ToolProps) {
  const ui = t.ui;
  const [items, setItems] = useState<Item[]>([]);
  const [prefs, setPrefs] = usePersisted('exif-clear:prefs', { preset: 'full' as PresetId, icc: false, rename: false }, isPrefs);
  const [busy, setBusy] = useState(false);
  const pick = useFilePicker(`${ACCEPT},${OTHER_ACCEPT}`, true);
  const live = useRef(items); live.current = items;
  const { preset } = prefs;

  const add = useCallback(async (files: File[]) => {
    setBusy(true);
    for (const file of files) {
      try {
        const kind = kindOf(file);
        if (kind) { const other = await readFacts(file, kind); setItems(l => [...l, { id: ++seq, file, kind, name: file.name, thumb: '', other }]); continue; }
        const { value, error } = await loadFile(file);
        const report = value && inspect(value.bytes)?.report;
        if (!value || !report) { toast.error(`${file.name}: ${{ size: t.errSize.replace('{max}', '64 MB'), format: t.errAny, heic: t.errHeic, read: t.errRead }[error ?? 'format']}`); continue; }
        setItems(l => [...l, { id: ++seq, file, kind: 'image', name: value.name, thumb: URL.createObjectURL(new Blob([value.bytes as BlobPart], { type: MIME_BY_FORMAT[value.format] })), bytes: value.bytes, report, converted: value.converted }]);
      } catch { toast.error(`${file.name}: ${t.errRead}`); }
    }
    setBusy(false);
  }, [t]);
  useHandoffIntake((f, _from, more) => void add([f, ...more]));

  const selectionFor = (i: Item) => (preset === 'custom' ? i.manual ?? buildSelection(i.report!, 'custom', { keepOrientation: true, removeIcc: false }) : buildSelection(i.report!, preset, { keepOrientation: true, removeIcc: prefs.icc }));
  const goes = (i: Item, l: Line): boolean => { if (!i.report) return true; const s = selectionFor(i); return s.tags.has(l.id) || s.blocks.has(l.id) || (l.id.includes(':') && i.report.blocks.some(b => b.kind === 'exif' && s.blocks.has(b.id))); };
  const toggle = (i: Item, id: string) => {
    const s = selectionFor(i), tags = new Set(s.tags), blocks = new Set(s.blocks), set = i.report!.blocks.some(b => b.id === id) ? blocks : tags;
    if (preset !== 'custom') { // start from what the preset would do, spelled out tag by tag
      for (const l of linesOf(i)) if (goes(i, l)) (i.report!.blocks.some(b => b.id === l.id) ? blocks : tags).add(l.id);
      i.report!.blocks.filter(b => b.kind === 'exif').forEach(b => blocks.delete(b.id));
    }
    if (set.has(id)) set.delete(id); else set.add(id);
    setItems(l => l.map(x => (x.id === i.id ? { ...x, manual: { tags, blocks, keepOrientation: true }, done: undefined } : x)));
    setPrefs(p => ({ ...p, preset: 'custom' }));
  };
  const process = async (i: Item): Promise<Done> => {
    const ext = i.name.slice(i.name.lastIndexOf('.')), name = prefs.rename ? `${i.kind === 'image' ? 'photo' : 'file'}-${crypto.randomUUID().slice(0, 8)}${ext}` : cleanedName(i.name);
    if (i.kind !== 'image') { const blob = await cleanFile(i.file, i.kind), check = await readFacts(new File([blob], i.name, { type: i.file.type }), i.kind); return { blob, name, left: check.facts.filter(f => f.risk === 'high').length, removed: Math.max(0, i.other!.facts.length - check.facts.length) }; }
    const r = clean(inspect(i.bytes!)!, selectionFor(i));
    return { blob: new Blob([r.bytes as BlobPart], { type: MIME_BY_FORMAT[i.report!.format] }), name, left: r.verification?.tags.filter(x => !(x.ifd === 'ifd0' && x.tag === 0x0112)).length ?? 0, removed: linesOf(i).filter(l => goes(i, l)).length };
  };
  const run = async () => {
    setBusy(true);
    const out: Done[] = [];
    for (const i of live.current) {
      try { const done = await process(i); out.push(done); setItems(l => l.map(x => (x.id === i.id ? { ...x, done } : x))); await new Promise(r => setTimeout(r)); } catch { toast.error(`${i.name}: ${t.errClean}`); }
    }
    if (out.length === 1) downloadBlob(out[0].blob, out[0].name);
    else if (out.length) { const { default: JSZip } = await import('jszip'), z = new JSZip(), used = new Set<string>(); for (const o of out) { let n = o.name; for (let k = 2; used.has(n); k++) n = o.name.replace(/(\.\w+)$/, `-${k}$1`); used.add(n); z.file(n, o.blob); } downloadBlob(await z.generateAsync({ type: 'blob' }), 'clean.zip'); }
    setBusy(false);
  };
  const remove = (i: Item) => { if (i.thumb) URL.revokeObjectURL(i.thumb); setItems(l => l.filter(x => x !== i)); };
  const setPreset = (p: PresetId) => { setPrefs(o => ({ ...o, preset: p })); setItems(l => l.map(x => ({ ...x, done: undefined }))); };

  if (!items.length) return <><Toaster closeLabel={ui.close} /><DropZone accept={`${ACCEPT},${OTHER_ACCEPT}`} multiple acceptPaste onFiles={f => void add(f)} icon={<ShieldCheck />} title={busy ? ui.working : t.dropAny} hint={t.dropAnyHint} buttonLabel={ui.chooseFiles} dropLabel={ui.dropNow} className="min-h-[22rem]" /></>;

  const card = (i: Item) => {
    const lines = linesOf(i), gps = i.report?.gps ?? i.other?.gps, groups = ORDER.map(c => ({ c, rows: lines.filter(l => l.category === c) })).filter(g => g.rows.length && !(gps && g.c === 'location')), risky = lines.some(l => l.risk === 'high');
    return (
      <article key={i.id} className="relative rounded-[1.75rem] bg-ui-surface shadow-ui-card overflow-hidden grid sm:grid-cols-[15rem_minmax(0,1fr)]">
        <div className="relative bg-ui-fill min-h-44 sm:min-h-64 grid place-items-center overflow-hidden">
          {i.thumb ? <img src={i.thumb} alt="" className="absolute inset-0 w-full h-full object-cover" /> : i.kind === 'media' ? <Film className="w-12 h-12 text-ui-subtle" strokeWidth={1.25} /> : <FileText className="w-12 h-12 text-ui-subtle" strokeWidth={1.25} />}
          {i.done && <div className="absolute inset-0 grid place-items-center bg-acc/85 text-acc-ink backdrop-blur-sm"><div className="text-center px-4"><ShieldCheck className="w-11 h-11 mx-auto" strokeWidth={1.5} /><p className="mt-2 font-semibold">{t.cleanNow}</p></div></div>}
        </div>
        <div className="p-5 sm:p-6 min-w-0">
          <div className="flex items-start gap-3"><div className="min-w-0 flex-1"><h2 className="font-semibold truncate" title={i.name}>{i.name}</h2><p className="text-sm text-ui-muted">{formatBytes(i.file.size, lang)}{i.converted && `, ${t.convertedShort}`}</p></div>
            {i.done && <Button size="sm" onClick={() => downloadBlob(i.done!.blob, i.done!.name)}>{ui.download}</Button>}
            <Button size="icon-sm" variant="ghost" aria-label={`${t.removeFile}: ${i.name}`} title={t.removeFile} icon={<X />} onClick={() => remove(i)} /></div>
          {!lines.length ? <p className="mt-6 text-[15px] text-ui-muted">{t.nothingFound}</p> : i.done ? <p className="mt-6 text-[15px] text-ui-muted text-pretty">{t.verified.replace('{n}', String(i.done.removed))} {i.done.left > 0 && t.stays.replace('{n}', String(i.done.left))}</p> : <>
            {gps && <div className="mt-4 rounded-ui-lg bg-ui-warning/12 p-4 flex flex-wrap items-center gap-x-4 gap-y-2"><MapPin className="w-5 h-5 text-ui-warning shrink-0" /><div className="min-w-0 flex-1 max-sm:basis-[70%]"><p className="font-medium text-[15px]">{t.gpsFoundTitle}</p><p className="font-mono text-[13px] text-ui-muted">{gps.latitude.toFixed(5)}, {gps.longitude.toFixed(5)}</p></div><Button size="sm" variant="ghost" onClick={async () => { if (await copyText(`${gps.latitude}, ${gps.longitude}`)) toast.success(ui.copied); }}>{ui.copy}</Button><a className="ui-focus text-sm font-medium text-acc-text rounded" href={`https://www.openstreetmap.org/?mlat=${gps.latitude}&mlon=${gps.longitude}#map=16/${gps.latitude}/${gps.longitude}`} target="_blank" rel="noopener noreferrer nofollow" title={t.mapWarning}>{t.seeMap}</a></div>}
            <ul className="mt-4 divide-y divide-ui-border">
              {groups.map(({ c, rows }) => (
                <li key={c} className="flex gap-3.5 py-2.5"><span className={cx('mt-0.5 [&_svg]:w-[18px] [&_svg]:h-[18px] shrink-0', rows.some(r => r.risk === 'high') ? 'text-ui-warning' : 'text-ui-subtle')}>{ICONS[c]}</span>
                  <span className="min-w-0 text-[15px]"><span className="font-medium">{t[LABEL[c]]}</span><span className="block text-sm text-ui-muted truncate">{[...new Set([...rows].sort((a, b) => 'hml'.indexOf(a.risk[0]) - 'hml'.indexOf(b.risk[0])).map(r => r.value).filter(v => v && v !== '✓'))].slice(0, 3).join(', ') || rows.map(r => r.name).slice(0, 3).join(', ')}</span></span></li>
              ))}
            </ul>
            <Disclosure pad title={t.seeAll.replace('{n}', String(lines.length))} open={preset === 'custom' && !!i.report}>
              <ul className="divide-y divide-ui-border max-h-96 overflow-auto -mx-1 px-1">{lines.map(l => { const out = goes(i, l); return <li key={l.id}><label className={cx('flex items-center gap-3 py-2 text-[13px]', i.report && 'cursor-pointer')}><input type="checkbox" checked={out} disabled={!i.report} onChange={() => toggle(i, l.id)} className="w-4 h-4 accent-acc shrink-0" /><span className="w-36 sm:w-44 shrink-0 truncate font-mono text-xs">{l.name}</span><span className={cx('truncate text-ui-muted', out && 'line-through decoration-ui-subtle')}>{l.value}</span></label></li>; })}</ul>
            </Disclosure>
          </>}
          {risky && !gps && !i.done && <p className="mt-3 text-sm text-ui-warning">{t.namesYou}</p>}
        </div>
      </article>
    );
  };
  const photos = items.some(i => i.report), first = items.find(i => i.done);
  return (
    <DropZone accept={`${ACCEPT},${OTHER_ACCEPT}`} multiple acceptPaste onFiles={f => void add(f)} dropLabel={ui.dropNow} className="border-0! bg-transparent! p-0! rounded-none! cursor-default block! text-start">
      <Toaster closeLabel={ui.close} />
      <div className="sticky top-3 z-30 mb-5 rounded-[1.75rem] bg-ui-raised/85 backdrop-blur-xl shadow-ui-pop p-3 flex flex-wrap items-center gap-3">
        {photos && <Segmented label={t.presetTitle} value={preset} onChange={setPreset} options={PRESETS.map(p => ({ value: p, label: t[`mode_${p}`] }))} />}
        <Button size="sm" variant="ghost" className="ms-auto" onClick={async () => void add(await pick())}>{ui.addMore}</Button>
        <Button variant="primary" disabled={busy} onClick={() => void run()}>{busy ? t.cleaningLabel : t.cleanGet.replace('{n}', String(items.length))}</Button>
      </div>
      {photos && <p className="mb-5 px-2 text-sm text-ui-muted text-pretty">{t[`preset${preset[0].toUpperCase()}${preset.slice(1)}Desc`]}</p>}
      <div className="space-y-5">{items.map(card)}</div>
      <div className="mt-6 flex flex-wrap gap-x-8 gap-y-3 px-2 text-sm">
        <label className="flex items-center gap-3 cursor-pointer"><Switch label={t.randomNames} checked={prefs.rename} onChange={rename => setPrefs(p => ({ ...p, rename }))} />{t.randomNames}</label>
        {photos && <label className="flex items-center gap-3 cursor-pointer" title={t.optRemoveIccHint}><Switch label={t.optRemoveIcc} checked={prefs.icc} onChange={icc => setPrefs(p => ({ ...p, icc }))} />{t.optRemoveIcc}</label>}
      </div>
      {first && first.kind === 'image' && <div className="mt-6"><NextSteps t={t} lang={lang} from="exif-clear" steps={[['compresssnap', 'nextCompress'], ['cropsnap', 'nextCrop'], ['watermark-snap', 'nextWatermark']]} getResult={async () => ({ blob: first.done!.blob, name: first.done!.name })} /></div>}
    </DropZone>
  );
}
