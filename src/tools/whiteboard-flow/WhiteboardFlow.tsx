import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Maximize, Minimize, Minus, Play, Plus, Redo2, Undo2 } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Toaster, cx, toast, useFilePicker, useShortcuts } from '../../components/ui';
import { useHandoffIntake } from '../../lib/useHandoff';
import { Begin } from './components/Begin';
import { Boards } from './components/Boards';
import { SavePanel } from './components/SavePanel';
import { Slides } from './components/Slides';
import { Stage } from './components/Stage';
import { StyleBar } from './components/StyleBar';
import { ToolBar } from './components/ToolBar';
import { Desk } from './lib/desk';
import { addPicture, takePictures } from './lib/files';
import { center } from './lib/geo';
import { revive, slim, toLines, toText } from './lib/io';
import { build, type Template } from './lib/templates';
import { NOTE, type Item, type Rect, type Spot, type Tool } from './lib/types';
import { useBoards } from './lib/useBoards';

const OURS = 'application/x-whiteboard', KEYS: Record<string, Tool> = { v: 'select', h: 'hand', p: 'pen', m: 'marker', e: 'eraser', n: 'note', r: 'box', o: 'oval', d: 'diamond', a: 'arrow', t: 'text', f: 'frame', k: 'laser' };

export default function WhiteboardFlow({ lang, t }: ToolProps) {
  const [desk] = useState(() => new Desk()), shell = useRef<HTMLDivElement>(null), before = useRef(desk.view);
  useSyncExternalStore(desk.subscribe, desk.snapshot, () => 0);
  const boards = useBoards(desk, t), [night, setNight] = useState(true), [full, setFull] = useState(false), [show, setShow] = useState(false), [slide, setSlide] = useState<Rect | null>(null);
  useEffect(() => { const see = () => setNight(document.documentElement.dataset.theme !== 'light'), o = new MutationObserver(see); see(); o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); return () => o.disconnect(); }, []);

  const pictures = useCallback(async (files: File[], at: Spot = center(desk.seen)) => {
    const made: Item[] = [];
    for (const f of files) {
      try { const { id, w, h } = await addPicture(f), k = Math.min(1, 480 / Math.max(w, h)), x = at.x - (w * k) / 2 + made.length * 40, y = at.y - (h * k) / 2 + made.length * 40; made.push(desk.born('image', { x, y, w: w * k, h: h * k }, { file: id })); }
      catch { toast(t.ui.fileBad.replace('{name}', f.name), 'error'); }
    }
    if (made.length) desk.bring(made);
  }, [desk, t]);
  /** A line becomes a text; several, a note each. */
  const written = useCallback((text: string) => {
    const lines = toLines(text), c = center(desk.seen);
    if (!lines.length) return;
    if (lines.length === 1 || lines.length > 200 || lines.some(l => l.length > 280)) { const i = desk.born('text', { ...c, w: 480, h: 0 }, { text: text.trim(), wide: text.length > 60 }); return desk.bring([{ ...i, x: c.x - i.w / 2, y: c.y - i.h / 2 }]); }
    const cols = Math.ceil(Math.sqrt(lines.length * 1.6)), gap = NOTE + 24, x = c.x - (cols * gap) / 2, y = c.y - (Math.ceil(lines.length / cols) * gap) / 2;
    desk.bring(lines.map((l, k) => desk.born('note', { x: x + (k % cols) * gap, y: y + Math.floor(k / cols) * gap, w: NOTE, h: NOTE }, { text: l, size: 1 })));
    toast(t.pastedNotes.replace('{n}', String(lines.length)));
  }, [desk, t]);
  const boardFile = useCallback(async (f: File) => {
    try { const raw = JSON.parse(await f.text()), doc = revive(raw); if (!doc) throw new Error('shape'); await takePictures(raw.pictures ?? {}); boards.start(doc, typeof raw.name === 'string' ? raw.name.slice(0, 80) : ''); }
    catch { toast(t.ui.fileBad.replace('{name}', f.name), 'error'); }
  }, [boards, t]);
  const intake = useCallback((files: File[], at?: Spot) => { const boardOne = files.find(f => /\.json$/i.test(f.name)); if (boardOne) void boardFile(boardOne); else void pictures(files, at); }, [boardFile, pictures]);
  const pickImage = useFilePicker('image/*,.heic', true), pickFile = useFilePicker('.json,application/json', false);
  useHandoffIntake((f, _, more) => intake([f, ...more]));

  useEffect(() => {
    const busy = (e: Event) => !!(e.target as HTMLElement | null)?.closest?.('input, textarea, [contenteditable=true]');
    const copy = (e: ClipboardEvent) => {
      const list = desk.carried();
      if (busy(e) || !list.length || !e.clipboardData || String(getSelection())) return;
      e.preventDefault();
      e.clipboardData.setData(OURS, JSON.stringify(slim({ items: list, hand: false })));
      e.clipboardData.setData('text/plain', toText(list));
      if (e.type === 'cut') desk.remove(new Set(list.map(i => i.id)));
    };
    const paste = (e: ClipboardEvent) => {
      if (busy(e) || !e.clipboardData) return;
      const files = [...e.clipboardData.files], ours = e.clipboardData.getData(OURS), text = e.clipboardData.getData('text/plain');
      if (!files.length && !ours && !text) return;
      e.preventDefault();
      if (files.length) return intake(files);
      if (!ours) return written(text);
      const doc = revive(JSON.parse(ours));
      if (doc) desk.add(desk.copies(doc.items));
    };
    const list = [['copy', copy], ['cut', copy], ['paste', paste]] as const;
    list.forEach(([n, f]) => document.addEventListener(n, f));
    return () => list.forEach(([n, f]) => document.removeEventListener(n, f));
  }, [desk, intake, written]);

  const some = desk.selected.size > 0, one = desk.chosen.length === 1 ? desk.chosen[0] : null, push = (x: number, y: number) => (e: KeyboardEvent) => desk.nudge(x * (e.shiftKey ? 10 : 1), y * (e.shiftKey ? 10 : 1));
  const arrows = Object.fromEntries(([['arrowleft', -1, 0], ['arrowright', 1, 0], ['arrowup', 0, -1], ['arrowdown', 0, 1]] as const).flatMap(([k, x, y]) => [[k, push(x, y)], [`shift+${k}`, push(x, y)]]));
  useShortcuts(show ? {} : {
    ...Object.fromEntries(Object.entries(KEYS).map(([k, tool]) => [k, () => desk.use(tool)])),
    'mod+z': desk.undo, 'shift+mod+z': desk.redo, 'mod+y': desk.redo, 'mod+a': () => { desk.tool = 'select'; desk.select(desk.items.map(i => i.id)); }, 'mod+0': () => desk.zoom(1), 'mod+=': () => desk.zoom(desk.view.k * 1.25), 'mod+-': () => desk.zoom(desk.view.k / 1.25), 1: desk.fit,
    ...(desk.tool !== 'select' || some || full ? { escape: () => { if (desk.tool !== 'select') desk.use('select'); else if (some) desk.select([]); else setFull(false); } } : {}),
    ...(some && { ...arrows, delete: () => desk.remove(), backspace: () => desk.remove(), 'mod+d': desk.duplicate, ']': () => desk.stack(true), '[': () => desk.stack(false) }),
    ...(one && !['image', 'pen'].includes(one.kind) && { enter: () => desk.write(one.id) }),
    ...(one && !['frame', 'pen', 'arrow'].includes(one.kind) && { tab: () => desk.branch(one, 'right'), 'shift+tab': () => desk.branch(one, 'bottom') }),
  });
  useEffect(() => { document.documentElement.style.overflow = full || show ? 'hidden' : ''; return () => { document.documentElement.style.overflow = ''; }; }, [full, show]);

  const present = () => { desk.use('laser'); before.current = desk.view; setSlide(null); setShow(true); shell.current?.requestFullscreen?.().catch(() => undefined); };
  const finish = useCallback(() => { setShow(false); setSlide(null); desk.view = before.current; desk.use('select'); if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined); }, [desk]);
  useEffect(() => { const out = () => { if (!document.fullscreenElement && show) finish(); }; document.addEventListener('fullscreenchange', out); return () => document.removeEventListener('fullscreenchange', out); }, [show, finish]);
  const template = (which: Template) => { desk.add(desk.copies(build(which, t, lang), 0, 0), false); desk.use('select'); desk.fit(); };
  const name = boards.list.find(b => b.id === boards.now)?.name ?? '';
  return (
    <>
      <div ref={shell} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(); if (e.dataTransfer.files.length) intake([...e.dataTransfer.files], desk.toBoard(e.clientX - r.left, e.clientY - r.top)); }}
        className={cx('overflow-hidden bg-ui-surface', full || show ? 'fixed inset-0 z-[90]' : 'relative h-[calc(100dvh-11rem)] min-h-130 rounded-ui-xl shadow-ui-card')}>
        <Stage t={t} desk={desk} night={night} slide={show ? slide : null} />
        {show ? <Slides t={t} desk={desk} onSlide={setSlide} onClose={finish} /> : <>
          {boards.ready && !desk.items.length && desk.tool === 'select' && <Begin t={t} lang={lang} night={night} onPick={template} />}
          <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2 *:pointer-events-auto">
            <div className="flex items-center rounded-ui-lg border border-ui-border bg-ui-surface/95 p-1 shadow-ui-card backdrop-blur-xl">
              <Boards t={t} lang={lang} desk={desk} list={boards.list} now={boards.now} onOpen={boards.open} onNew={() => boards.start()} onName={boards.rename} onDrop={boards.drop} onFile={() => void pickFile().then(f => f[0] && boardFile(f[0]))} />
              <Button size="icon" variant="ghost" aria-label={t.ui.undo} title={t.ui.undo} icon={<Undo2 />} disabled={!desk.canUndo} onClick={desk.undo} />
              <Button size="icon" variant="ghost" aria-label={t.ui.redo} title={t.ui.redo} icon={<Redo2 />} disabled={!desk.canRedo} onClick={desk.redo} className="max-sm:hidden" />
            </div>
            <div className="flex items-center gap-1 rounded-ui-lg border border-ui-border bg-ui-surface/95 p-1 shadow-ui-card backdrop-blur-xl">
              <Button size="icon" variant="ghost" aria-label={t.present} title={t.present} icon={<Play />} disabled={!desk.items.length} onClick={present} />
              <Button size="icon" variant="ghost" aria-label={full ? t.smaller : t.bigger} title={full ? t.smaller : t.bigger} icon={full ? <Minimize /> : <Maximize />} onClick={() => setFull(!full)} />
              <SavePanel t={t} desk={desk} night={night} name={name} />
            </div>
          </div>
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-col items-center gap-2 *:pointer-events-auto">
            <StyleBar t={t} desk={desk} night={night} />
            <ToolBar t={t} desk={desk} onImage={() => void pickImage().then(f => f.length && pictures(f))} />
          </div>
          <div className="absolute right-3 bottom-3 flex items-center rounded-ui-lg border border-ui-border bg-ui-surface/95 p-1 shadow-ui-card backdrop-blur-xl max-xl:hidden">
            <Button size="icon" variant="ghost" className="size-9" aria-label={t.zoomOut} icon={<Minus />} onClick={() => desk.zoom(desk.view.k / 1.25)} />
            <button type="button" title={t.fitAll} onClick={desk.fit} className="ui-focus w-14 rounded-ui-sm py-1.5 text-[13px] tabular-nums cursor-pointer hover:bg-ui-fill">{Math.round(desk.view.k * 100)} %</button>
            <Button size="icon" variant="ghost" className="size-9" aria-label={t.zoomIn} icon={<Plus />} onClick={() => desk.zoom(desk.view.k * 1.25)} />
          </div>
        </>}
      </div>
      <Toaster top closeLabel={t.ui.close} />
    </>
  );
}
