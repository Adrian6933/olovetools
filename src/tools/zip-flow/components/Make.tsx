import React, { useMemo, useRef, useState } from 'react';
import { Check, Download, Eye, EyeOff, FilePlus2, FolderPlus, KeyRound, X } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Card, Group, Row, Rows, Segmented, Select, Switch, TextInput, downloadBlob, formatBytes, toast, usePersisted } from '../../../components/ui';
import { sanitizePath, uniquePath } from '../lib/files';
import { make, type Made, type Piece } from '../lib/make';
import { isJunk } from '../lib/presets';
import { FileIcon } from './FileIcon';
import { Zipper } from './Zipper';

const MB = 1024 ** 2, LIMITS = [0, 10, 20, 25, 100, 2000];
export function Make({ lang, t, pieces, setPieces, name, setName, addFiles, addFolder, leave }: ToolProps & { pieces: Piece[]; setPieces: (p: Piece[]) => void; name: string; setName: (n: string) => void; addFiles: () => void; addFolder: () => void; leave: () => void }) {
  const [level, setLevel] = usePersisted<'1' | '6' | '9'>('zip:level', '6'), [clean, setClean] = usePersisted('zip:clean', true), [wrap, setWrap] = usePersisted('zip:wrap', false), [limit, setLimit] = useState(0), [locked, setLocked] = useState(false), [password, setPassword] = useState(''), [shown, setShown] = useState(true), [cipher, setCipher] = useState<'strong' | 'windows'>('strong'), [hideNames, setHideNames] = useState(false), [work, setWork] = useState<{ share: number; name: string } | null>(null), [made, setMade] = useState<Made | null>(null), [naming, setNaming] = useState(''), stop = useRef<AbortController | null>(null);
  const junk = useMemo(() => pieces.filter(p => isJunk(p.path)).length, [pieces]), kept = useMemo(() => (clean ? pieces.filter(p => !isJunk(p.path)) : pieces), [pieces, clean]), total = kept.reduce((s, p) => s + p.size, 0), file = name.trim() || t.defaultName, size = (n: number) => formatBytes(n, lang);
  const change = (next: () => void) => { setMade(null); next(); };
  const run = async () => {
    const c = (stop.current = new AbortController()); setMade(null); setWork({ share: 0, name: '' }); let last = 0;
    try { const out = await make(wrap ? kept.map(p => ({ ...p, path: `${file}/${p.path}` })) : kept, { name: file, level: +level, password: locked ? password : '', cipher, hideNames, limit: limit * MB }, c.signal, (share, n) => { const now = performance.now(); if (now - last > 60) { last = now; setWork({ share, name: n }); } }); setMade(out); if (out.parts.length === 1) downloadBlob(out.parts[0].blob, out.parts[0].name); }
    catch (e) { if (!c.signal.aborted) toast(e instanceof RangeError || /allocation|memory/i.test(String(e)) ? t.tooMuch : t.ui.failed, 'error'); } finally { setWork(null); }
  };
  const rename = (p: Piece, to: string) => { setNaming(''); const path = sanitizePath(to.trim()); if (path && path !== p.path) change(() => setPieces(pieces.map(x => (x.id === p.id ? { ...x, path: uniquePath(path, new Set(pieces.filter(y => y.id !== p.id).map(y => y.path))) } : x)))); };
  const saved = made && made.before > 0 ? Math.round((1 - made.after / made.before) * 100) : 0;
  return (
    <div className="grid grid-cols-1 gap-5">
      <Card className="overflow-clip">
        <Zipper at={work ? 0.03 + work.share * 0.94 : made ? 1 : 0.06} label={work ? t.packing : undefined} className="pt-2" />
        <div role="status" className="px-5 sm:px-8 pb-6 text-center min-h-28 flex flex-col items-center justify-center gap-3">
          {work ? <><p className="text-3xl font-semibold tracking-[-0.03em] tabular-nums">{Math.round(work.share * 100)}%</p><p className="text-sm text-ui-muted truncate max-w-full">{work.name}</p><Button variant="ghost" size="sm" onClick={() => stop.current?.abort()}>{t.stop}</Button></>
            : made ? <><p className="flex items-center gap-2 text-2xl sm:text-3xl font-semibold tracking-[-0.03em]"><Check className="w-7 h-7 text-ui-success" aria-hidden="true" />{made.parts.length > 1 ? t.partsReady.replace('{n}', String(made.parts.length)) : size(made.after)}</p><p className="text-ui-muted">{saved > 0 ? t.smaller.replace('{n}', String(saved)).replace('{size}', size(made.before)) : t.sameSize}</p>
                {made.parts.length > 1 ? <ul className="w-full max-w-md mt-1 divide-y divide-ui-border text-start">{made.parts.map(p => <li key={p.name} className="flex items-center gap-3 py-2"><FileIcon path="x.zip" /><span className="flex-1 min-w-0 truncate">{p.name}</span><span className="text-sm text-ui-muted tabular-nums">{size(p.blob.size)}</span><Button size="icon" variant="ghost" icon={<Download />} aria-label={`${t.ui.download} ${p.name}`} onClick={() => downloadBlob(p.blob, p.name)} /></li>)}</ul> : <Button variant="primary" className="h-12 px-6 text-base" icon={<Download />} onClick={() => downloadBlob(made.parts[0].blob, made.parts[0].name)}>{t.ui.download} {made.parts[0].name}</Button>}
                {made.oversized.length > 0 && <p role="alert" className="text-sm text-ui-warning">{t.oversized}: {made.oversized.slice(0, 3).join(', ')}</p>}</>
              : <><p className="text-2xl sm:text-3xl font-semibold tracking-[-0.03em] tabular-nums">{t.filesReady.replace('{n}', kept.length.toLocaleString(lang)).replace('{size}', size(total))}</p><Button variant="primary" className="h-12 px-6 text-base" disabled={!kept.length || (locked && !password)} onClick={() => void run()}>{t.makeZip}</Button></>}
        </div>
      </Card>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_22rem] gap-5 items-start">
        <Card className="overflow-clip">
          <div className="flex flex-wrap items-center gap-1 p-2.5 ps-5 border-b border-ui-border"><h2 className="me-auto font-semibold">{t.inside}</h2><Button variant="ghost" size="sm" icon={<FilePlus2 />} onClick={addFiles}>{t.addFiles}</Button><Button variant="ghost" size="sm" icon={<FolderPlus />} onClick={addFolder}>{t.addFolder}</Button><Button variant="ghost" size="sm" onClick={leave}>{t.startOver}</Button></div>
          <div style={{ height: Math.min(kept.length * 52, 468) }}><Rows count={kept.length} height={52} label={t.inside} role="list">{i => { const p = kept[i], cut = p.path.lastIndexOf('/'); return (
            <div role="listitem" className="group flex items-center gap-3 h-[52px] ps-5 pe-2 border-b border-ui-border"><FileIcon path={p.path} />
              {naming === p.id ? <TextInput autoFocus defaultValue={p.path} aria-label={t.newName} className="flex-1 h-10" onBlur={e => rename(p, e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.currentTarget.value = p.path; e.currentTarget.blur(); } }} />
                : <button type="button" title={t.rename} onClick={() => setNaming(p.id)} className="ui-focus flex-1 min-w-0 text-start rounded-ui-sm cursor-text"><span className="block truncate text-[15px] text-ui-text">{p.path.slice(cut + 1)}</span>{cut > 0 && <span className="block truncate text-xs text-ui-muted">{p.path.slice(0, cut)}</span>}</button>}
              <span className="text-sm text-ui-muted tabular-nums whitespace-nowrap">{size(p.size)}</span><Button size="icon" variant="ghost" icon={<X />} aria-label={`${t.ui.remove} ${p.path}`} onClick={() => change(() => setPieces(pieces.filter(x => x.id !== p.id)))} /></div>); }}</Rows></div>
        </Card>
        <Group>
          <Row stack label={t.zipName}><div className="flex items-center gap-2"><TextInput value={name} placeholder={t.defaultName} aria-label={t.zipName} onChange={e => change(() => setName(e.target.value.replace(/[\\/:*?"<>|]/g, '')))} /><span className="text-ui-muted">.zip</span></div></Row>
          <Row stack label={t.squeeze}><Segmented fill label={t.squeeze} value={level} onChange={v => change(() => setLevel(v))} options={[{ value: '1', label: t.fast }, { value: '6', label: t.normal }, { value: '9', label: t.small }]} /></Row>
          <Row label={t.password}><Switch label={t.password} checked={locked} onChange={v => change(() => setLocked(v))} /></Row>
          {locked && <div className="px-4 py-3 grid gap-3">
            <div className="flex gap-1"><TextInput value={password} type={shown ? 'text' : 'password'} autoComplete="new-password" spellCheck={false} autoFocus aria-label={t.password} placeholder={t.passwordHint} onChange={e => change(() => setPassword(e.target.value))} /><Button size="icon" variant="ghost" icon={shown ? <EyeOff /> : <Eye />} aria-label={shown ? t.hide : t.show} onClick={() => setShown(!shown)} /><Button size="icon" variant="ghost" icon={<KeyRound />} aria-label={t.suggest} title={t.suggest} onClick={() => { const abc = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = crypto.getRandomValues(new Uint32Array(16)); setShown(true); change(() => setPassword(Array.from(b, n => abc[n % abc.length]).join(''))); }} /></div>
            <Segmented fill label={t.password} value={cipher} onChange={v => change(() => setCipher(v))} options={[{ value: 'strong', label: t.strong }, { value: 'windows', label: t.easy }]} /><p className="text-sm text-ui-muted leading-snug">{cipher === 'strong' ? t.strongText : t.easyText}</p>
            <div className="flex items-center justify-between gap-3"><span className="text-[15px]">{t.hideNames}</span><Switch label={t.hideNames} checked={hideNames} onChange={v => change(() => setHideNames(v))} /></div>
          </div>}
          <Row label={t.limit}><Select label={t.limit} value={String(limit)} onChange={v => change(() => setLimit(+v))} options={LIMITS.map(n => ({ value: String(n), label: n ? `${n >= 1000 ? `${n / 1000} GB` : `${n} MB`}` : t.onePart }))} /></Row>
          <Row label={t.wrap}><Switch label={t.wrap} checked={wrap} onChange={v => change(() => setWrap(v))} /></Row>
          <Row label={t.clean} hint={junk ? t.junkFound.replace('{n}', String(junk)) : t.cleanHint}><Switch label={t.clean} checked={clean} onChange={v => change(() => setClean(v))} /></Row>
        </Group>
      </div>
    </div>
  );
}
