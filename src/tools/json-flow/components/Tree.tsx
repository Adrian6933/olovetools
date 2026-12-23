import React, { useMemo, useState } from 'react';
import { ArrowUpRight, ChevronRight, ChevronsDownUp, ChevronsUpDown, Pencil } from 'lucide-react';
import { Button, CopyButton, Rows, TextInput, copyText, cx, toast, useDebounced } from '../../../components/ui';
import type { JsonNode } from '../types';
import { hint, toValue } from '../lib/open';
import { runQuery } from '../lib/query';
import { buildMatchIndex, buildRows, type TreeRow } from '../lib/tree';
import { printJson } from '../lib/serialize';

const TONE: Record<string, string> = { string: 'text-[var(--tok-str)]', number: 'text-[var(--tok-num)]', boolean: 'text-[var(--tok-num)]', null: 'text-ui-subtle' };
const shown = (n: JsonNode) => (n.kind === 'string' ? JSON.stringify(n.value) : n.kind === 'number' ? n.raw ?? String(n.value) : String(n.value));
export function Tree({ root, lang, t, onEdit }: { root: JsonNode; lang: string; t: any; /** Writes new source for a value; missing when the text is not plain JSON. */ onEdit?: (n: JsonNode, source: string) => void }) {
  const [find, setFind] = useState(''), [depth, setDepth] = useState(2), [open, setOpen] = useState(new Set<string>()), [at, setAt] = useState('$'), [draft, setDraft] = useState<string | null>(null);
  const q = useDebounced(find.trim(), 180), path = q.startsWith('$'), match = useMemo(() => (q && !path ? buildMatchIndex(root, q) : null), [root, q, path]), answer = useMemo(() => (path ? runQuery(toValue(root), q) : null), [root, q, path]);
  const rows = useMemo(() => buildRows(root, { expanded: open, match, autoDepth: depth }), [root, open, match, depth]), now = rows.find(r => r.path === at) ?? rows[0];
  const flip = (r: TreeRow) => setOpen(o => { const n = new Set(o); if (r.expanded) { n.delete(r.path); n.add(`!${r.path}`); } else { n.delete(`!${r.path}`); n.add(r.path); } return n; });
  const all = (d: number) => { setDepth(d); setOpen(new Set()); };
  const keys = (e: React.KeyboardEvent) => { const i = rows.indexOf(now); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const r = rows[Math.max(0, Math.min(rows.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]; if (r) setAt(r.path); } else if ((e.key === 'ArrowRight' && now?.foldable && !now.expanded) || (e.key === 'ArrowLeft' && now?.expanded)) { e.preventDefault(); flip(now); } };
  const save = () => { if (!now || draft === null) return; const s = draft.trim(); let source = s; try { JSON.parse(s); } catch { source = JSON.stringify(draft); } onEdit?.(now.node, source); setDraft(null); };
  return (
    <div className="h-full flex flex-col" onKeyDown={keys}>
      <div className="flex items-center gap-1.5 p-2.5 border-b border-ui-border"><TextInput type="search" aria-label={t.find} placeholder={t.find} value={find} onChange={e => setFind(e.target.value)} className="flex-1 min-w-0" /><Button size="icon" variant="ghost" aria-label={t.openAll} title={t.openAll} icon={<ChevronsUpDown />} onClick={() => all(99)} /><Button size="icon" variant="ghost" aria-label={t.closeAll} title={t.closeAll} icon={<ChevronsDownUp />} onClick={() => all(1)} /></div>
      {q && <p role="status" className="px-5 py-2 text-[13px] text-ui-muted border-b border-ui-border">{answer && !answer.ok ? t.badPath : t.found.replace('{n}', (answer ? answer.matches.length : match?.total ?? 0).toLocaleString(lang))}</p>}
      <div className="flex-1 min-h-0">
        {answer ? <Rows count={answer.matches.length} height={30} className="py-2" label={t.tree}>{i => { const m = answer.matches[i], s = JSON.stringify(m.value) ?? ''; return <button type="button" title={t.copyValue} onClick={async () => { if (await copyText(typeof m.value === 'string' ? m.value : JSON.stringify(m.value, null, 2))) toast.success(t.ui.copied); }} className="ui-focus flex gap-4 w-full h-[30px] items-center px-5 font-mono text-[13px] text-start hover:bg-ui-fill"><span className="text-ui-muted shrink-0 max-w-[50%] truncate">{m.path}</span><span className="truncate text-[var(--tok-str)]">{s.slice(0, 300)}</span></button>; }}</Rows>
          : <Rows count={rows.length} height={28} role="tree" label={t.tree} className="py-2">{i => <Item row={rows[i]} on={rows[i] === now} lang={lang} onPick={() => { setAt(rows[i].path); setDraft(null); if (rows[i].foldable) flip(rows[i]); }} t={t} />}</Rows>}
      </div>
      {now && !answer && <div className="flex flex-wrap items-center gap-2 border-t border-ui-border p-2.5 ps-5">
        {draft === null ? <><code className="flex-1 min-w-32 truncate text-[13px] text-ui-muted" dir="ltr">{now.path}</code>{onEdit && !now.node.children && <Button size="sm" variant="ghost" icon={<Pencil />} onClick={() => setDraft(now.node.kind === 'string' ? String(now.node.value) : shown(now.node))}>{t.edit}</Button>}<CopyButton size="sm" variant="ghost" text={now.path} label={t.copyPath} /><CopyButton size="sm" variant="secondary" text={() => (now.node.kind === 'string' ? String(now.node.value) : printJson(now.node, { indent: 2 }))} label={t.copyValue} /></>
          : <form className="flex flex-1 gap-2" onSubmit={e => { e.preventDefault(); save(); }}><TextInput autoFocus aria-label={now.path} value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { e.stopPropagation(); if (e.key === 'Escape') setDraft(null); }} className="flex-1 font-mono" /><Button type="submit" size="sm" variant="primary">{t.save}</Button></form>}
      </div>}
    </div>
  );
}
function Item({ row, on, lang, onPick, t }: { row: TreeRow; on: boolean; lang: string; onPick: () => void; t: any }) {
  const n = row.node, h = n.children ? {} : hint(n, lang), name = n.key ?? (row.index !== null ? String(row.index) : ''), size = n.children?.length ?? 0;
  return (
    <div role="treeitem" aria-level={row.depth + 1} aria-expanded={row.foldable ? row.expanded : undefined} aria-selected={on} onClick={onPick} dir="ltr" className={cx('flex items-center gap-2 h-7 pe-4 font-mono text-[13px] cursor-pointer whitespace-nowrap', on ? 'bg-acc/15' : 'hover:bg-ui-fill')} style={{ paddingInlineStart: 14 + row.depth * 18 }}>
      <ChevronRight className={cx('w-3.5 h-3.5 shrink-0 text-ui-subtle transition-transform', row.expanded && 'rotate-90', !row.foldable && 'invisible')} />
      {name !== '' && <span className={cx(n.key === null ? 'text-ui-subtle' : 'text-[var(--tok-key)]', row.hit && 'bg-acc/30 rounded px-1 -mx-1')}>{name}</span>}
      {n.children ? <span className="text-ui-subtle">{n.kind === 'array' ? `[ ${size} ]` : `{ ${size} }`}</span> : <span className={cx('truncate max-w-[32rem]', TONE[n.kind], row.hit && 'bg-acc/20 rounded px-1 -mx-1')}>{shown(n).slice(0, 400)}</span>}
      {h.colour && <span className="w-3.5 h-3.5 rounded border border-ui-line shrink-0" style={{ background: h.colour }} />}{h.date && <span className="font-sans text-xs text-ui-subtle">{h.date}</span>}
      {h.link && <a href={h.link} target="_blank" rel="noopener noreferrer nofollow" aria-label={t.openLink} title={t.openLink} onClick={e => e.stopPropagation()} className="ui-focus text-ui-subtle hover:text-ui-text"><ArrowUpRight className="w-3.5 h-3.5" /></a>}
    </div>
  );
}
