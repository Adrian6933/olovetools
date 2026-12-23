import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Download, FolderDown, Lock, Search, X } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Card, Menu, MenuItem, Rows, Select, TextInput, cx, downloadBlob, formatBytes, toast } from '../../../components/ui';
import { pickDirectory, sanitizePath, supportsDirectoryPicker, writeInto } from '../lib/files';
import { make, type Piece } from '../lib/make';
import type { Box, Item } from '../lib/open';
import { FileIcon } from './FileIcon';
import { Look } from './Look';
import { Zipper } from './Zipper';

const ALPHABETS = ['utf-8', 'shift_jis', 'gbk', 'big5', 'euc-kr', 'ibm866', 'windows-1251', 'windows-1252'];
interface Line { path: string; name: string; folder: boolean; size: number; count: number; item?: Item }
/** What is in a folder: its subfolders first, each with all it holds. */
function lines(items: Item[], at: string, find: string): Line[] {
  if (find) { const q = find.toLocaleLowerCase(); return items.filter(i => i.path.toLocaleLowerCase().includes(q)).map(item => ({ path: item.path, name: item.path, folder: false, size: item.size, count: 1, item })); }
  const folders = new Map<string, Line>(), files: Line[] = [];
  for (const item of items) { if (!item.path.startsWith(at)) continue; const rest = item.path.slice(at.length), cut = rest.indexOf('/'); if (cut < 0) { files.push({ path: item.path, name: rest, folder: false, size: item.size, count: 1, item }); continue; } const name = rest.slice(0, cut), f = folders.get(name) ?? { path: `${at}${name}/`, name, folder: true, size: 0, count: 0 }; f.size += item.size; f.count++; folders.set(name, f); }
  const order = (a: Line, b: Line) => a.name.localeCompare(b.name, undefined, { numeric: true }); return [...[...folders.values()].sort(order), ...files.sort(order)];
}
export function Open({ lang, t, box, file, leave, onInner, onEdit }: ToolProps & { box: Box; file: File; leave: () => void; onInner: (f: File) => void; onEdit: (p: Piece[]) => void }) {
  const [items, setItems] = useState(box.items), [at, setAt] = useState(''), [find, setFind] = useState(''), [look, setLook] = useState<Item | null>(null), [picked, setPicked] = useState<Set<string>>(new Set()), [password, setPassword] = useState(''), [key, setKey] = useState(''), [wrong, setWrong] = useState(false), [alphabet, setAlphabet] = useState(''), [work, setWork] = useState<{ share: number; name: string } | null>(null), stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), []);
  const shown = useMemo(() => lines(items, at, find.trim()), [items, at, find]), sealed = box.locked && !key, size = (n: number) => formatBytes(n, lang), total = items.reduce((s, i) => s + i.size, 0), base = file.name.replace(/\.(tar\.)?\w+$/, ''), crumbs = at.split('/').filter(Boolean);
  const read = useCallback((path: string, onProgress: (n: number) => void) => box.read(path, { password: key, onProgress }), [box, key]);
  const unlock = async () => { const ok = await box.unlock(password); setWrong(!ok); if (ok) setKey(password); };
  const chosen = useMemo(() => (picked.size ? items.filter(i => picked.has(i.path)) : items), [items, picked]), bytes = chosen.reduce((s, i) => s + i.size, 0), under = (l: Line) => (l.folder ? items.filter(i => i.path.startsWith(l.path)).map(i => i.path) : [l.path]);
  const toggle = (l: Line) => setPicked(old => { const next = new Set(old), all = under(l), on = all.every(p => next.has(p)); for (const p of all) if (on) next.delete(p); else next.add(p); return next; });
  const job = async (f: (signal: AbortSignal, tell: (done: number, name: string) => void) => Promise<void>) => { const c = (stop.current = new AbortController()); let last = 0; setWork({ share: 0, name: '' }); try { await f(c.signal, (done, name) => { const now = performance.now(); if (now - last > 60) { last = now; setWork({ share: done / Math.max(1, bytes), name }); } }); toast(t.saved.replace('{n}', chosen.length.toLocaleString(lang)), 'success'); } catch (e) { if (!c.signal.aborted) toast(t[`trouble_${(e as { why?: string }).why ?? 'unknown'}`] ?? t.trouble_unknown, 'error'); } finally { setWork(null); } };
  const paths = () => new Set(chosen.map(i => i.path));
  const toFolder = async () => { const dir = await pickDirectory(); if (!dir) return; await job(async (signal, tell) => { let now = ''; await box.each(paths(), async (path, blob) => { now = path; await writeInto(dir, picked.size || new Set(items.map(i => i.path.split('/')[0])).size === 1 ? path : `${base}/${path}`, blob); }, { password: key, signal, onProgress: n => tell(n, now) }); }); };
  const oneByOne = () => job(async (signal, tell) => { let now = ''; await box.each(paths(), async (path, blob) => { now = path; downloadBlob(blob, sanitizePath(path).split('/').pop() ?? 'file'); await new Promise(r => setTimeout(r, 350)); }, { password: key, signal, onProgress: n => tell(n, now) }); });
  const pieces = (): Piece[] => chosen.map((i, n) => ({ id: `z${n}-${i.path}`, path: sanitizePath(i.path), size: i.size, date: i.date, blob: async () => { await box.prepare?.(); return box.read(i.path, { password: key }); } }));
  const toZip = () => job(async (signal, tell) => { const got = new Map<string, Blob>(); await box.each(paths(), async (p, b) => { got.set(p, b); }, { password: key, signal, onProgress: n => tell(n / 2, '') }); const out = await make(chosen.map((i, n) => ({ id: String(n), path: sanitizePath(i.path), size: i.size, date: i.date, blob: async () => got.get(i.path) ?? new Blob() })), { name: picked.size ? `${base}-${picked.size}` : base, level: 6, password: '', cipher: 'strong', hideNames: false, limit: 0 }, signal, (s, n) => tell(bytes / 2 + (s * bytes) / 2, n)); downloadBlob(out.parts[0].blob, out.parts[0].name); });
  const folder = supportsDirectoryPicker();
  return (
    <div className="grid grid-cols-1 gap-5">
      <Card>
        <Zipper at={work ? 0.96 - work.share * 0.92 : sealed ? 1 : 0.04} label={work ? t.unpacking : undefined} className="pt-2" />
        <div className="px-5 sm:px-7 pb-5 flex flex-wrap items-center gap-x-5 gap-y-3">
          <div className="min-w-0 me-auto"><h2 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] truncate max-w-[70vw] sm:max-w-md">{file.name}</h2><p className="text-ui-muted tabular-nums" role="status">{work ? `${Math.round(work.share * 100)}%  ${work.name.split('/').pop()}` : picked.size ? t.pickedCount.replace('{n}', picked.size.toLocaleString(lang)).replace('{size}', size(bytes)) : t.filesReady.replace('{n}', items.length.toLocaleString(lang)).replace('{size}', size(total))}</p></div>
          {work ? <Button variant="secondary" onClick={() => stop.current?.abort()}>{t.stop}</Button> : <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" icon={folder ? <FolderDown /> : <Download />} disabled={sealed || !items.length} onClick={() => void (folder ? toFolder() : chosen.length === 1 ? oneByOne() : toZip())}>{folder ? (picked.size ? t.savePicked : t.saveAll) : t.ui.download}</Button>
            <Menu trigger={p => <Button {...p} variant="secondary" disabled={sealed}>{t.otherWays}</Button>}><MenuItem onClick={() => void toZip()}>{t.asZip}</MenuItem><MenuItem onClick={() => void oneByOne()}>{t.oneByOne}</MenuItem><MenuItem onClick={() => onEdit(pieces())}>{t.edit}</MenuItem></Menu>
            <Button variant="ghost" onClick={leave}>{t.startOver}</Button></div>}
        </div>
        {sealed && <form className="flex flex-wrap items-center gap-3 px-5 sm:px-7 py-4 border-t border-ui-border" onSubmit={e => { e.preventDefault(); void unlock(); }}><Lock className="w-5 h-5 text-acc-text" aria-hidden="true" /><p className="me-auto">{t.isLocked}</p><div className="flex gap-2 max-sm:w-full"><TextInput type="password" autoFocus value={password} aria-label={t.password} aria-invalid={wrong} placeholder={t.password} onChange={e => { setPassword(e.target.value); setWrong(false); }} /><Button type="submit" variant="primary" disabled={!password}>{t.unlock}</Button></div>{wrong && <p role="alert" className="w-full text-sm text-ui-danger">{t.trouble_password}</p>}</form>}
        {box.oddNames && box.rename && <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-7 py-3 border-t border-ui-border"><p className="text-ui-muted">{t.oddNames}</p><Select label={t.oddNames} value={alphabet} onChange={v => { setAlphabet(v); setItems(box.rename!(v)); setPicked(new Set()); setLook(null); setAt(''); }} options={[{ value: '', label: 'MS-DOS' }, ...ALPHABETS.map(a => ({ value: a, label: a.toUpperCase().replace('_', ' ') }))]} /></div>}
      </Card>
      <div className={cx('grid grid-cols-1 gap-5', look && 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]')}>
        <Card className={cx('overflow-clip flex flex-col', look && 'max-lg:hidden')}>
          <div className="flex items-center gap-2 p-2.5 ps-4 border-b border-ui-border">
            <nav aria-label={t.folder} className="flex-1 min-w-0 flex items-center overflow-x-auto [scrollbar-width:none] text-[15px]"><button type="button" onClick={() => { setAt(''); setFind(''); }} className={cx('ui-focus shrink-0 px-1 h-9 rounded-ui-sm cursor-pointer', crumbs.length ? 'text-ui-muted hover:text-ui-text' : 'font-medium')}>{t.everything}</button>{crumbs.map((c, i) => <React.Fragment key={i}><ChevronRight className="w-4 h-4 shrink-0 text-ui-subtle rtl:rotate-180" aria-hidden="true" /><button type="button" onClick={() => setAt(`${crumbs.slice(0, i + 1).join('/')}/`)} className={cx('ui-focus shrink-0 px-1 h-9 rounded-ui-sm cursor-pointer', i < crumbs.length - 1 ? 'text-ui-muted hover:text-ui-text' : 'font-medium')}>{c}</button></React.Fragment>)}</nav>
            {picked.size > 0 && <Button variant="ghost" size="sm" icon={<X />} onClick={() => setPicked(new Set())}>{picked.size}</Button>}
            <span className="relative w-36 sm:w-52 shrink-0"><Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ui-muted pointer-events-none" aria-hidden="true" /><TextInput type="search" value={find} onChange={e => setFind(e.target.value)} aria-label={t.search} placeholder={t.search} className="ps-9" /></span>
          </div>
          {shown.length ? <div style={{ height: Math.min(shown.length * 48, 528) }}><Rows count={shown.length} height={48} label={t.inside} role="list">{i => { const l = shown[i], all = under(l), on = all.length > 0 && all.every(p => picked.has(p)); return (
            <div role="listitem" className={cx('flex items-center gap-3 h-12 ps-4 pe-4 border-b border-ui-border', look?.path === l.path && 'bg-ui-fill')}><input type="checkbox" checked={on} onChange={() => toggle(l)} aria-label={`${t.pick} ${l.name}`} className="w-[18px] h-[18px] accent-[var(--ui-accent)] cursor-pointer" />
              <button type="button" onClick={() => (l.folder ? setAt(l.path) : sealed ? toast(t.trouble_needsPassword) : setLook(l.item!))} className="ui-focus flex-1 min-w-0 h-full flex items-center gap-3 text-start cursor-pointer rounded-ui-sm"><FileIcon path={l.path} folder={l.folder} /><span className="flex-1 truncate text-[15px]">{l.name}</span>{l.item?.locked && <Lock className="w-3.5 h-3.5 text-ui-subtle" aria-hidden="true" />}{l.folder && <span className="text-xs text-ui-subtle tabular-nums">{l.count.toLocaleString(lang)}</span>}<span className="text-sm text-ui-muted tabular-nums whitespace-nowrap">{size(l.size)}</span></button></div>); }}</Rows></div> : <p className="p-10 text-center text-ui-muted">{find ? t.nothing : t.isEmpty}</p>}
        </Card>
        {look && <Card className="overflow-clip lg:sticky lg:top-18 lg:h-[36.5rem]"><Look lang={lang} t={t} item={look} read={read} onBack={() => setLook(null)} onOpen={onInner} /></Card>}
      </div>
    </div>
  );
}
