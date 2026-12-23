import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, FolderPlus } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Card, Toaster, cx, toast, useFilePicker, useHashMode } from '../../components/ui';
import { useHandoffIntake } from '../../lib/useHandoff';
import { Make } from './components/Make';
import { Open } from './components/Open';
import { Zipper } from './components/Zipper';
import { filesFromDrop, pathOfInputFile, sanitizePath, uniquePath, type DroppedFile } from './lib/files';
import type { Piece } from './lib/make';
import { openBox, type Box } from './lib/open';
import { opensAlone } from './lib/presets';

export default function ZipFlow({ lang, t }: ToolProps) {
  const [mode] = useHashMode(['zip', 'open'] as const, 'zip'), [pieces, setPieces] = useState<Piece[]>([]), [name, setName] = useState(''), [boxes, setBoxes] = useState<{ box: Box; file: File }[]>([]), [over, setOver] = useState(false), [busy, setBusy] = useState(false), folder = useRef<HTMLInputElement>(null), depth = useRef(0), pick = useFilePicker('*/*', true), pickBox = useFilePicker('.zip,.rar,.7z,.tar,.gz,.tgz,.bz2,.xz,.cab,.iso,.cbz,.cbr,.jar,.apk,.epub', false);
  const open = async (file: File) => { setBusy(true); try { const box = await openBox(file); setBoxes(b => [...b, { box, file }]); } catch (e) { toast(t[`trouble_${(e as { why?: string }).why ?? 'unknown'}`] ?? t.trouble_unknown, 'error'); } finally { setBusy(false); } };
  const add = (list: DroppedFile[]) => {
    if (!list.length) return; if (!pieces.length && list.length === 1 && opensAlone(list[0].file.name)) { void open(list[0].file); return; }
    const top = new Set(list.map(f => f.path.split('/')[0])); if (!name && !pieces.length && top.size === 1) setName([...top][0].replace(/\.\w{1,5}$/, ''));
    setPieces(old => { const taken = new Set(old.map(p => p.path)); return [...old, ...list.map(({ file, path }) => { const p = uniquePath(sanitizePath(path) || 'file', taken); taken.add(p); return { id: Math.random().toString(36).slice(2), path: p, size: file.size, date: file.lastModified, blob: async () => file }; })]; });
  };
  const addFiles = async () => add((await pick()).map(file => ({ file, path: file.name }))), take = useRef(add); take.current = add;
  useHandoffIntake((f, _from, more) => add([f, ...more].map(file => ({ file, path: file.name }))));
  useEffect(() => {
    const files = (e: DragEvent) => e.dataTransfer?.types.includes('Files'), enter = (e: DragEvent) => { if (files(e)) { depth.current++; setOver(true); } }, leave = () => { depth.current = Math.max(0, depth.current - 1); if (!depth.current) setOver(false); }, move = (e: DragEvent) => { if (files(e)) e.preventDefault(); };
    const drop = (e: DragEvent) => { if (!files(e)) return; e.preventDefault(); depth.current = 0; setOver(false); void filesFromDrop(e.dataTransfer!).then(f => take.current(f)); }, paste = (e: ClipboardEvent) => { if (!(e.target as HTMLElement).closest('input, textarea') && e.clipboardData?.files.length) take.current(Array.from(e.clipboardData.files, file => ({ file, path: file.name }))); };
    addEventListener('dragenter', enter); addEventListener('dragleave', leave); addEventListener('dragover', move); addEventListener('drop', drop); addEventListener('paste', paste); return () => { removeEventListener('dragenter', enter); removeEventListener('dragleave', leave); removeEventListener('dragover', move); removeEventListener('drop', drop); removeEventListener('paste', paste); };
  }, []);
  const now = boxes.at(-1), reset = () => { boxes.forEach(b => b.box.close()); setPieces([]); setName(''); setBoxes([]); }, back = () => { now?.box.close(); setBoxes(b => b.slice(0, -1)); };
  return (
    <div>
      <Toaster closeLabel={t.ui.close} /><input ref={el => { (folder as React.MutableRefObject<HTMLInputElement | null>).current = el; el?.setAttribute('webkitdirectory', ''); }} type="file" multiple hidden onChange={e => { add(Array.from(e.target.files ?? [], file => ({ file, path: pathOfInputFile(file) }))); e.target.value = ''; }} />
      {now ? <>{boxes.length > 1 && <Button variant="ghost" size="sm" className="mb-3" icon={<ArrowLeft />} onClick={back}>{boxes[boxes.length - 2].file.name}</Button>}<Open key={boxes.length + now.file.name} lang={lang} t={t} box={now.box} file={now.file} leave={reset} onInner={f => void open(f)} onEdit={p => { setName(now.file.name.replace(/\.(tar\.)?\w+$/, '')); setPieces(p); setBoxes([]); }} /></>
        : pieces.length ? <Make lang={lang} t={t} pieces={pieces} setPieces={setPieces} name={name} setName={setName} addFiles={() => void addFiles()} addFolder={() => folder.current?.click()} leave={reset} />
          : <Card className={cx('overflow-clip transition-shadow duration-200', over && 'shadow-[0_0_0_3px_var(--ui-accent)]')}>
              <Zipper at={busy ? 0.5 : over ? 0.02 : mode === 'zip' ? 0.42 : 0.12} className="pt-3" />
              <div className="flex flex-col items-center text-center px-6 pt-8 pb-14 sm:pt-12 sm:pb-20"><p className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-balance">{over ? t.ui.dropNow : mode === 'zip' ? t.dropZip : t.dropOpen}</p><p className="mt-3 max-w-md text-ui-muted text-pretty">{mode === 'zip' ? t.dropZipHint : t.dropOpenHint}</p>
                <div className="flex flex-wrap justify-center gap-2 mt-7">{mode === 'zip' ? <><Button variant="primary" className="h-12 px-6 text-base" onClick={() => void addFiles()}>{t.ui.chooseFiles}</Button><Button variant="secondary" className="h-12 px-6 text-base" icon={<FolderPlus />} onClick={() => folder.current?.click()}>{t.chooseFolder}</Button></> : <Button variant="primary" className="h-12 px-6 text-base" disabled={busy} onClick={async () => { const f = (await pickBox())[0]; if (f) void open(f); }}>{t.chooseArchive}</Button>}</div></div>
            </Card>}
    </div>
  );
}
