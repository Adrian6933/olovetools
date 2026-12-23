import React, { useEffect, useRef, useState } from 'react';
import { Check, Download, Eye, EyeOff, Scissors } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Card, Disclosure, Group, Menu, MenuItem, NumberInput, Progress, Row, Segmented, Select, Slider, Switch, TextInput, downloadBlob, formatBytes, toast, usePersisted, cx } from '../../../components/ui';
import type { Deck, Finish, Place, Sheet, Source } from '../types';
import { innerPhotos, makePdfs, pagesToPictures, piecesOf, type Output } from '../lib/finish';
import type { Paper } from '../lib/sources';

export type As = 'pdf' | 'pictures' | 'words';
export interface Aim { as: As; weight: Finish['weight']; lock: boolean }
interface Props { lang: string; t: ToolProps['t']; deck: Deck; change: (f: (d: Deck) => Deck) => void; sources: Map<string, Source>; name: string; aim: Aim; photos: boolean; paper: Paper; setPaper: (p: Paper) => void; /** Saves only these pages when set. */ only: { sheets: Sheet[]; n: number } | null }
interface Done { files: Output[]; size: number; before: number }
const PLACES: Place[] = ['tl', 'tc', 'tr', 'bl', 'bc', 'br'], STAMPS = ['#8e8e93', '#d11a2a', '#1b3fae'];

export function Save({ lang, t, deck, change, sources, name, aim, photos, paper, setPaper, only }: Props) {
  const [as, setAs] = useState<As>(aim.as), [weight, setWeight] = useState(aim.weight), [locked, setLocked] = useState(aim.lock), [password, setPassword] = useState(''), [shown, setShown] = useState(true), [work, setWork] = useState<number | null>(null), [done, setDone] = useState<Done | null>(null), stop = useRef<AbortController | null>(null);
  const [numbers, setNumbers] = useState(false), [place, setPlace] = usePersisted<Place>('pdf:place', 'bc'), [from, setFrom] = useState(1), [total, setTotal] = usePersisted('pdf:total', false), [skipFirst, setSkipFirst] = useState(false), [stamped, setStamped] = useState(false), [stamp, setStamp] = useState(''), [tone, setTone] = useState(STAMPS[0]), [strength, setStrength] = useState(25), [tiled, setTiled] = useState(false), [per, setPer] = useState('1');
  const [picture, setPicture] = usePersisted<'image/jpeg' | 'image/png'>('pdf:picture', 'image/jpeg'), [dpi, setDpi] = usePersisted('pdf:dpi', '170'), [inner, setInner] = useState(false), [kind, setKind] = usePersisted<'docx' | 'txt' | 'md'>('pdf:words', 'docx');
  const pieces = piecesOf(deck.sheets), size = (n: number) => formatBytes(n, lang), file = name.trim() || t.defaultName;
  useEffect(() => setDone(null), [deck, as, weight, locked, password, numbers, place, from, total, skipFirst, stamped, stamp, tone, strength, tiled, per, picture, dpi, inner, kind, name]); useEffect(() => () => stop.current?.abort(), []);
  const run = async (sheets: Sheet[], single = false) => {
    const abort = new AbortController(); stop.current = abort; setWork(0); setDone(null);
    try {
      const own = as === 'pdf' && !single, parts = own ? piecesOf(sheets) : [sheets.map(s => ({ ...s, cut: false }))], finish: Finish = { weight: as === 'pdf' ? weight : 'original', password: as === 'pdf' && locked ? password : '', numbers: numbers ? { place, from, total, skipFirst } : null, stamp: stamped && stamp.trim() ? { text: stamp, color: tone, strength: strength / 100, tiled } : null, perSheet: as === 'pdf' ? (+per as 1 | 2 | 4) : 1, title: file };
      const share = as === 'pdf' ? 1 : 0.4, pdfs = await makePdfs(deck, parts, sources, finish, abort.signal, v => setWork(v * share)), pad = (i: number, n: number) => String(i + 1).padStart(String(n).length, '0'); let files: Output[];
      if (as === 'pdf') files = pdfs.map((b, i) => ({ name: `${file}${pdfs.length > 1 ? `-${pad(i, pdfs.length)}` : ''}.pdf`, blob: new Blob([b as BlobPart], { type: 'application/pdf' }) }));
      else if (as === 'pictures') { const blobs = inner ? await innerPhotos(pdfs[0], abort.signal) : await pagesToPictures(pdfs[0], picture, +dpi, abort.signal, v => setWork(share + v * (1 - share))); if (!blobs.length) { toast(t.noPhotos, 'error'); return; } files = blobs.map((blob, i) => ({ name: `${file}${blobs.length > 1 ? `-${pad(i, blobs.length)}` : ''}.${blob.type === 'image/png' ? 'png' : 'jpg'}`, blob })); }
      else {
        const [{ openDocument }, { toMarkdown, toPlain }] = await Promise.all([import('../../../lib/pdfjs'), import('../lib/words')]), doc = await openDocument(pdfs[0]), md = await toMarkdown(doc).finally(() => doc.loadingTask.destroy()); if (!md) { toast(t.noWords, 'error', 7000); return; }
        const blob = kind === 'docx' ? await (await import('../../markdown-live/lib/toDocx')).toDocx(md, file) : new Blob([kind === 'md' ? md : toPlain(md)], { type: 'text/plain;charset=utf-8' }); files = [{ name: `${file}.${kind}`, blob }];
      }
      abort.signal.throwIfAborted(); const used = new Set(sheets.map(s => s.source)), before = [...sources.values()].filter(s => used.has(s.id)).reduce((n, s) => n + s.bytes.byteLength, 0), sum = files.reduce((n, f) => n + f.blob.size, 0); let ready = files;
      if (files.length > 1) { const { default: JSZip } = await import('jszip'), zip = new JSZip(); files.forEach(f => zip.file(f.name, f.blob)); ready = [{ name: `${file}.zip`, blob: await zip.generateAsync({ type: 'blob' }) }]; }
      downloadBlob(ready[0].blob, ready[0].name); if (!single) setDone({ files: ready, size: sum, before });
    } catch (e) { if (!abort.signal.aborted) { console.error(e); toast(t.failedPdf, 'error', 7000); } } finally { if (stop.current === abort) setWork(null); }
  };
  const seen = useRef(only?.n); useEffect(() => { if (only && only.n !== seen.current) { seen.current = only.n; void run(only.sheets, true); } });
  const cuts = (every: number) => change(d => ({ ...d, sheets: d.sheets.map((s, i) => ({ ...s, cut: every > 0 && (i + 1) % every === 0 && i < d.sheets.length - 1 })) })), less = done && as === 'pdf' && weight !== 'original' ? Math.round((1 - done.size / done.before) * 100) : 0;
  const label = as === 'pdf' ? (pieces.length > 1 ? t.saveMany.replace('{n}', String(pieces.length)) : t.savePdf) : as === 'pictures' ? t.savePictures : t.saveWords;
  return (
    <div className="grid gap-4">
      <Segmented fill label={t.saveAs} value={as} onChange={setAs} options={[{ value: 'pdf', label: 'PDF' }, { value: 'pictures', label: t.asPictures }, { value: 'words', label: 'Word' }]} />
      {as === 'pdf' ? <Group>
        <Row label={t.fileCount} hint={pieces.length > 1 ? t.nPdfs.replace('{n}', String(pieces.length)) : t.onePdf}><Menu align="end" trigger={p => <Button size="sm" icon={<Scissors />} disabled={deck.sheets.length < 2} {...p}>{t.split}</Button>}><MenuItem onClick={() => cuts(1)}>{t.cutEach}</MenuItem>{[2, 5, 10].filter(n => n < deck.sheets.length).map(n => <MenuItem key={n} onClick={() => cuts(n)}>{t.cutEvery.replace('{n}', String(n))}</MenuItem>)}{pieces.length > 1 && <MenuItem onClick={() => cuts(0)}>{t.cutNone}</MenuItem>}</Menu></Row>
        <Row stack label={t.weight}><Segmented fill label={t.weight} value={weight} onChange={setWeight} options={[{ value: 'original', label: t.weightSame }, { value: 'light', label: t.weightLight }, { value: 'tiny', label: t.weightTiny }]} />{weight !== 'original' && <p className="mt-2 text-sm text-ui-muted leading-snug">{weight === 'light' ? t.lightNote : t.tinyNote}</p>}</Row>
        <Row label={t.password}><Switch label={t.password} checked={locked} onChange={setLocked} /></Row>
        {locked && <div className="px-4 py-3 flex gap-1"><TextInput value={password} type={shown ? 'text' : 'password'} autoComplete="new-password" spellCheck={false} aria-label={t.password} placeholder={t.passwordHint} onChange={e => setPassword(e.target.value)} /><Button size="icon" variant="ghost" icon={shown ? <EyeOff /> : <Eye />} aria-label={shown ? t.hide : t.show} onClick={() => setShown(!shown)} /></div>}
        {photos && <Row label={t.photoPages}><Select label={t.photoPages} value={paper} onChange={v => setPaper(v as Paper)} options={[{ value: 'photo', label: t.paperPhoto }, { value: 'a4', label: 'A4' }, { value: 'letter', label: t.paperLetter }]} /></Row>}
      </Group> : as === 'pictures' ? <Group>
        <Row stack label={t.saveAs}><Segmented fill label={t.saveAs} value={inner ? 'inner' : 'pages'} onChange={v => setInner(v === 'inner')} options={[{ value: 'pages', label: t.wholePages }, { value: 'inner', label: t.innerPhotos }]} /></Row>
        {!inner && <><Row label={t.ui.format}><Segmented label={t.ui.format} value={picture} onChange={setPicture} options={[{ value: 'image/jpeg', label: 'JPG' }, { value: 'image/png', label: 'PNG' }]} /></Row><Row stack label={t.quality}><Segmented fill label={t.quality} value={dpi} onChange={setDpi} options={[{ value: '100', label: t.forScreen }, { value: '170', label: t.good }, { value: '300', label: t.forPrint }]} /></Row></>}
      </Group> : <Group><Row stack label={t.ui.format}><Segmented fill label={t.ui.format} value={kind} onChange={setKind} options={[{ value: 'docx', label: 'Word' }, { value: 'txt', label: t.plainText }, { value: 'md', label: 'Markdown' }]} /></Row><p className="px-4 py-3 text-sm text-ui-muted leading-snug">{t.wordsNote}</p></Group>}
      <Card className="p-4 grid gap-3" role="status">
        {work !== null ? <><p className="text-center font-semibold tabular-nums">{Math.round(work * 100)}%</p><Progress value={work * 100} label={t.ui.working} /><Button variant="ghost" size="sm" onClick={() => stop.current?.abort()}>{t.stop}</Button></>
          : <>{done && <p className="flex items-center justify-center gap-2 text-lg font-semibold tracking-[-0.02em]"><Check className="w-5 h-5 text-ui-success" aria-hidden="true" />{size(done.size)}{less > 0 && <span className="text-sm font-normal text-ui-muted">{t.lessWeight.replace('{n}', String(less))}</span>}</p>}{done && as === 'pdf' && weight !== 'original' && less <= 2 && <p className="text-sm text-ui-muted text-center">{t.alreadyLight}</p>}
              <Button variant="primary" className="h-12 text-base" icon={<Download />} disabled={!deck.sheets.length || (as === 'pdf' && locked && !password)} onClick={() => (done ? downloadBlob(done.files[0].blob, done.files[0].name) : void run(deck.sheets))}>{done ? t.ui.download : label}</Button></>}
      </Card>
      {as !== 'words' && !(as === 'pictures' && inner) && <Disclosure title={t.moreOptions}>
        <Row label={t.numbers}><Switch label={t.numbers} checked={numbers} onChange={setNumbers} /></Row>
        {numbers && <div className="px-4 py-3 grid gap-3">
          <div className="flex items-start gap-4"><div role="radiogroup" aria-label={t.where} className="grid grid-cols-3 gap-x-1 gap-y-6 p-1.5 w-28 rounded-ui bg-white ring-1 ring-black/15 shrink-0">{PLACES.map(p => <button key={p} type="button" role="radio" aria-checked={place === p} aria-label={`${t.where} ${PLACES.indexOf(p) + 1}`} onClick={() => setPlace(p)} className={cx('ui-focus h-7 rounded-[5px] text-xs font-medium cursor-pointer tabular-nums', place === p ? 'bg-acc text-acc-ink' : 'text-black/35 hover:bg-black/5')}>{from}</button>)}</div>
            <div className="grid gap-3 flex-1 min-w-0"><label className="flex items-center justify-between gap-2 text-sm">{t.startAt}<span className="w-20"><NumberInput label={t.startAt} value={from} min={0} max={9999} onChange={setFrom} /></span></label><div className="flex items-center justify-between gap-2 text-sm">{t.withTotal}<Switch label={t.withTotal} checked={total} onChange={setTotal} /></div><div className="flex items-center justify-between gap-2 text-sm">{t.skipFirst}<Switch label={t.skipFirst} checked={skipFirst} onChange={setSkipFirst} /></div></div></div></div>}
        <Row label={t.stamp}><Switch label={t.stamp} checked={stamped} onChange={setStamped} /></Row>
        {stamped && <div className="px-4 py-3 grid gap-3"><TextInput value={stamp} autoFocus maxLength={60} aria-label={t.stamp} placeholder={t.stampHint} onChange={e => setStamp(e.target.value)} /><div className="flex items-center gap-2">{STAMPS.map((c, i) => <button key={c} type="button" aria-label={`${t.ui.color} ${i + 1}`} aria-pressed={tone === c} onClick={() => setTone(c)} className={cx('ui-focus w-7 h-7 rounded-full cursor-pointer', tone === c && 'outline-3 outline-(--ui-accent) outline-offset-2')} style={{ background: c }} />)}<span className="flex-1 ms-2"><Slider label={t.strength} value={strength} min={8} max={80} onChange={setStrength} /></span></div><div className="flex items-center justify-between gap-2 text-sm">{t.tiled}<Switch label={t.tiled} checked={tiled} onChange={setTiled} /></div></div>}
        {as === 'pdf' && <Row label={t.perSheet}><Select label={t.perSheet} value={per} onChange={setPer} options={['1', '2', '4'].map(v => ({ value: v, label: v }))} /></Row>}
      </Disclosure>}
    </div>
  );
}
