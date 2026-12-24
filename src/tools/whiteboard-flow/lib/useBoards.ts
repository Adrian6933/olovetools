import { useCallback, useEffect, useRef, useState } from 'react';
import { unsquash } from '../../../lib/squash';
import { dropBoard, listBoards, oldBoard, openBoard, saveBoard, saveList, type Card } from './boards';
import type { Desk } from './desk';
import { newId } from './geo';
import { revive } from './io';
import { EMPTY, type Doc, type View } from './types';

/** Which boards there are, which one is open, and keeping it saved. */
export function useBoards(desk: Desk, names: Record<string, string>) {
  const [list, setList] = useState<Card[]>([]), [now, setNow] = useState(''), [ready, setReady] = useState(false), id = useRef(''), kept = useRef<Doc>(EMPTY), first = useRef(names);

  const flush = useCallback(() => {
    if (!id.current || desk.doc === kept.current) return;
    kept.current = desk.doc;
    void saveBoard(id.current, desk.doc, desk.view);
  }, [desk]);
  const change = useCallback((f: (l: Card[]) => Card[]) => setList(l => { const n = f(l); saveList(n); return n; }), []);
  const show = useCallback((which: string, doc: Doc, view?: View) => { id.current = which; kept.current = doc; setNow(which); desk.load(doc, view); }, [desk]);
  const start = useCallback((doc: Doc = EMPTY, name = '') => { flush(); const which = newId(); change(l => [...l, { id: which, name, at: Date.now() }]); show(which, doc); if (doc.items.length) void saveBoard(which, doc, desk.view); return which; }, [flush, change, show, desk]);
  const open = useCallback(async (which: string) => { if (which === id.current) return; flush(); const { doc, view } = await openBoard(which); show(which, doc, view.k ? view : undefined); }, [flush, show]);
  const drop = useCallback((which: string) => { dropBoard(which); const rest = list.filter(b => b.id !== which); change(() => rest); if (which === id.current) { id.current = ''; const last = [...rest].sort((a, b) => b.at - a.at)[0]; if (last) void open(last.id); else start(); } }, [list, change, open, start]);
  const rename = useCallback((name: string) => change(l => l.map(b => (b.id === id.current ? { ...b, name } : b))), [change]);

  useEffect(() => {
    let live = true;
    void (async () => {
      const all = await listBoards(), code = location.hash.match(/^#b=(.+)/)?.[1], shared = code ? revive(await unsquash(code)) : null;
      const old = !all.length && !shared ? await oldBoard({ todo: first.current.tplTodo, inprogress: first.current.tplDoing, done: first.current.tplDone }) : null;
      if (!live) return;
      setList(all);
      if (code) history.replaceState(null, '', location.pathname + location.search);
      const last = [...all].sort((a, b) => b.at - a.at)[0];
      if (shared || old || !last) start(shared ?? old ?? EMPTY); else await open(last.id);
      if (live) setReady(true);
    })();
    return () => { live = false; };
  }, [open, start]);

  useEffect(() => {
    let wait: ReturnType<typeof setTimeout> | undefined;
    const off = desk.subscribe(() => { if (desk.doc === kept.current) return; clearTimeout(wait); wait = setTimeout(() => { flush(); change(l => l.map(b => (b.id === id.current ? { ...b, at: Date.now() } : b))); }, 500); });
    addEventListener('pagehide', flush);
    return () => { off(); clearTimeout(wait); flush(); removeEventListener('pagehide', flush); };
  }, [desk, flush, change]);
  return { list, now, ready, start, open, drop, rename };
}
