import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bold, Code as CodeIcon, Columns2, Download, Eye, FileCode2, FilePlus2, FolderOpen, Heading, Highlighter, Image as ImageIcon, Italic, LayoutTemplate, Link2, List, ListChecks, ListOrdered, ListTree, Maximize2, Minimize2, Minus, Palette, PenLine, Quote, Redo2, Strikethrough, Table2, Trash2, Undo2, ChevronDown, Copy } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Editor, Menu, MenuItem, Popover, Segmented, copyText, cx, downloadBlob, toast, useFilePicker, usePersisted, useShortcuts, type EditorHandle } from '../../../components/ui';
import { indent, insertBlock, insertLink, linePrefix, newline, pasteOverSelection, wrap, type EditResult, type Selection } from '../lib/editing';
import { buildHtmlFile, copyRich, documentName, printDocument, renderBody } from '../lib/exporters';
import { toMarkdown, worthConverting } from '../lib/fromHtml';
import { OPENS, openFile, shrink } from '../lib/openFile';
import { toPlain } from '../lib/plain';
import { headingsAt, toggleTask } from '../lib/source';
import { cellToText, readTable, tableAt, tableText, textToCell, type Table } from '../lib/table';
import { THEMES } from '../lib/themes';
import { useCompiled } from '../lib/useCompiled';
import { pack, unpack, type Docs } from '../lib/useDocs';
import type { ThemeId } from '../types';
import { Grid, blank } from './Grid';
import { Preview, type PreviewHandle } from './Preview';

type View = 'write' | 'both' | 'read';
type Paper = ThemeId | 'auto';
const isPaper = (v: unknown): v is Paper => v === 'auto' || THEMES.some(x => x.id === v), isView = (v: unknown): v is View => v === 'write' || v === 'both' || v === 'read';

export function Write({ lang, t, docs }: ToolProps & { docs: Docs }) {
  const { doc } = docs, text = doc.text, full = pack(doc), { html, toc, stats, frontMatter } = useCompiled(full), [view, setView] = usePersisted<View>('markdown:view', 'both', isView), [paper, setPaper] = usePersisted<Paper>('markdown:paper', 'auto', isPaper), [light, setLight] = useState(false), [alone, setAlone] = useState(false), [table, setTable] = useState<{ value: Table; from: number; to: number } | null>(null);
  const editor = useRef<EditorHandle>(null), preview = useRef<PreviewHandle>(null), dialog = useRef<HTMLDialogElement>(null), lead = useRef<'editor' | 'preview'>('editor'), pick = useFilePicker(OPENS, false), pickImage = useFilePicker('image/*', true);
  useEffect(() => { const read = () => setLight(document.documentElement.dataset.theme === 'light'); read(); const o = new MutationObserver(read); o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); return () => o.disconnect(); }, []);
  useEffect(() => { if (table) dialog.current?.showModal(); }, [!table]);
  const theme: ThemeId = paper === 'auto' ? (light ? 'github' : 'slate') : paper, page: ThemeId = paper === 'auto' ? 'github' : paper, name = documentName(text, t.untitled);
  const edit = (f: (text: string, s: Selection) => EditResult | null) => { const e = editor.current; if (!e) return; if (view === 'read') setView('both'); const r = f(text, e.selection()); if (r) e.put(r.text, r.start, r.end); };
  const act = {
    bold: () => edit((s, at) => wrap(s, at, '**', t.sample_bold)), italic: () => edit((s, at) => wrap(s, at, '*', t.sample_italic)), strike: () => edit((s, at) => wrap(s, at, '~~', t.sample_strike)), mark: () => edit((s, at) => wrap(s, at, '==', t.sample_mark)), code: () => edit((s, at) => wrap(s, at, '`', t.sample_code)),
    link: () => edit((s, at) => insertLink(s, at, 'https://', t.sample_link)), head: (n: number) => edit((s, at) => linePrefix(s, at, 'heading', () => `${'#'.repeat(n)} `)), ul: () => edit((s, at) => linePrefix(s, at, 'ul', () => '- ')), ol: () => edit((s, at) => linePrefix(s, at, 'ol', i => `${i + 1}. `)), task: () => edit((s, at) => linePrefix(s, at, 'task', () => '- [ ] ')), quote: () => edit((s, at) => linePrefix(s, at, 'quote', () => '> ')),
    block: () => edit((s, at) => { const body = s.slice(at.start, at.end) || t.sample_codeblock; return insertBlock(s, at, `\`\`\`js\n${body}\n\`\`\``); }), hr: () => edit((s, at) => insertBlock(s, at, '---')),
    table: () => { const at = editor.current?.selection() ?? { start: text.length, end: text.length }, x = tableAt(text, at.start); setTable(x ? { value: { rows: x.rows.map(r => r.map(cellToText)), align: x.align }, from: x.from, to: x.to } : { value: blank(), from: at.start, to: at.end }); },
  };
  const saveTable = () => { if (!table) return; const md = tableText({ rows: table.value.rows.map(r => r.map(textToCell)), align: table.value.align }), there = !!tableAt(text, table.from + 1) && text.slice(table.from, table.to).includes('|'); const r = there ? { text: text.slice(0, table.from) + md + text.slice(table.to), start: table.from, end: table.from + md.length } : insertBlock(text, { start: table.from, end: table.to }, md); editor.current?.put(r.text, r.end, r.end); setTable(null); };
  const addImages = async (files: File[]) => { for (const f of files) try { const id = docs.addImage(await shrink(f)), alt = f.name.replace(/\.\w+$/, '').replace(/[[\]]/g, ''), e = editor.current!, at = e.selection(), now = (document.activeElement as HTMLTextAreaElement | null)?.value ?? text, base = now.includes(text.slice(0, 20)) ? now : text, s = `![${/^image$/i.test(alt) ? '' : alt}][${id}]`; e.put(base.slice(0, at.start) + s + base.slice(at.end), at.start + s.length, at.start + s.length); } catch { toast(t.ui.fileBad, 'error'); } };
  const open = async (f?: File) => { if (!f) return; if (f.type.startsWith('image/')) return void addImages([f]); try { docs.create(await openFile(f)); } catch { toast(t.ui.fileBad, 'error'); } };
  const paste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const d = e.clipboardData, rich = d.getData('text/html'), plain = d.getData('text/plain'), images = Array.from(d.files).filter(f => f.type.startsWith('image/')), area = e.currentTarget, at = { start: area.selectionStart, end: area.selectionEnd };
    if (images.length && !plain) { e.preventDefault(); void addImages(images); return; }
    const linked = pasteOverSelection(text, at, plain); if (linked) { e.preventDefault(); editor.current!.put(linked.text, linked.start, linked.end); return; }
    // Something already written in Markdown is left as it comes.
    let md = ''; if (rich && worthConverting(rich) && !/^\s*(#{1,6} |```|[-*] \[[ x]\])/m.test(plain)) md = toMarkdown(rich); else if (plain.includes('\t') && plain.trim().includes('\n')) { const x = readTable(plain); if (x && x.align.length > 1) md = tableText({ rows: x.rows.map(r => r.map(textToCell)), align: x.align }); }
    if (!md.trim()) return; e.preventDefault(); let { text: body, images: pics } = unpack(md); for (const [old, src] of Object.entries(pics)) body = body.replaceAll(`[${old}]`, `[${docs.addImage(src)}]`);
    body = body.trim(); if (at.start && text[at.start - 1] !== '\n' && /^(#{1,6} |[-*] |1\. |\||> |```)/.test(body)) body = `\n\n${body}`; editor.current!.put(text.slice(0, at.start) + body + text.slice(at.end), at.start + body.length, at.start + body.length); toast(t.converted);
  };
  const keys = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const a = e.currentTarget, at = { start: a.selectionStart, end: a.selectionEnd }, apply = (r: EditResult | null) => { if (r) { e.preventDefault(); editor.current!.put(r.text, r.start, r.end); } };
    if (e.nativeEvent.isComposing) return; if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) apply(newline(text, at));
    else if (e.key === 'Tab' && !e.ctrlKey) { const line = text.slice(text.lastIndexOf('\n', at.start - 1) + 1, at.end); if (/^\s*([-*+]|\d+[.)])\s/.test(line) || line.includes('\n')) apply(indent(text, at, e.shiftKey)); }
  };
  const mod = ['mod+b', 'mod+i', 'mod+k', 'mod+e', 'mod+s', 'escape'];
  useShortcuts({ 'mod+b': act.bold, 'mod+i': act.italic, 'mod+k': act.link, 'mod+e': act.code, 'mod+s': () => save('md'), escape: () => setAlone(false) }, mod);

  const spots = useRef<{ for: string; a: number[]; b: number[] } | null>(null); useEffect(() => { spots.current = null; }, [html, view, alone, theme]);
  const follow = useCallback((from: 'editor' | 'preview') => { if (lead.current !== from) return; const e = editor.current?.scroller(), p = preview.current?.scroller(); if (!e || !p || !p.clientHeight || !e.clientHeight) return;
    const s = (spots.current ??= (() => { const at = headingsAt(text), b = preview.current!.tops(), same = at.length === b.length; return { for: text, a: [0, ...(same ? editor.current!.tops(at) : []), e.scrollHeight - e.clientHeight].map((v, i, all) => Math.max(v, all[i - 1] ?? 0)), b: [0, ...(same ? b : []), p.scrollHeight - p.clientHeight] }; })());
    const [x, y, one, two] = from === 'editor' ? [s.a, s.b, e, p] : [s.b, s.a, p, e]; let i = 1; while (i < x.length - 1 && x[i] <= one.scrollTop) i++; const k = x[i] > x[i - 1] ? (one.scrollTop - x[i - 1]) / (x[i] - x[i - 1]) : 0; two.scrollTop = y[i - 1] + (y[i] - y[i - 1]) * Math.min(1, k); }, [text]);
  const leads = (who: 'editor' | 'preview') => ({ onPointerEnter: () => { lead.current = who; }, onTouchStart: () => { lead.current = who; }, onWheel: () => { lead.current = who; }, onFocusCapture: () => { lead.current = who; } });

  const save = async (as: 'md' | 'html' | 'docx' | 'pdf') => { try {
    if (as === 'md') downloadBlob(new Blob([full], { type: 'text/markdown;charset=utf-8' }), `${name}.md`); else if (as === 'pdf') printDocument(full, page); else if (as === 'docx') downloadBlob(await (await import('../lib/toDocx')).toDocx(full, name), `${name}.docx`);
    else { await (await import('../lib/highlight')).loadPrism(); downloadBlob(new Blob([buildHtmlFile(full, page, lang)], { type: 'text/html;charset=utf-8' }), `${name}.html`); } } catch { toast(t.ui.failed, 'error'); } };
  const copy = async (as: 'rich' | 'chat' | 'plain' | 'html' | 'md') => { const ok = as === 'rich' ? await copyRich(full, 'github') : await copyText(as === 'html' ? renderBody(full, { bare: true }) : as === 'md' ? full : toPlain(text, as === 'chat')); toast(ok ? t.ui.copied : t.ui.failed, ok ? undefined : 'error'); };
  const saveAll = async () => { const { default: JSZip } = await import('jszip'), zip = new JSZip(), used = new Set<string>(); for (const d of docs.docs) { const base = documentName(d.text, t.untitled); let n = base, i = 2; while (used.has(n)) n = `${base} ${i++}`; used.add(n); zip.file(`${n}.md`, pack(d)); } downloadBlob(await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }), 'markdown.zip'); };
  const tool = (Icon: typeof Bold, label: string, onClick: () => void, key = '') => <button key={label} type="button" aria-label={label} title={key ? `${label} (${key})` : label} onMouseDown={e => e.preventDefault()} onClick={onClick} className="ui-focus shrink-0 w-9 h-9 grid place-items-center rounded-ui-sm text-ui-muted hover:text-ui-text hover:bg-ui-fill active:scale-95 cursor-pointer"><Icon className="w-[18px] h-[18px]" /></button>;
  const gap = <i className="shrink-0 w-px h-5 mx-1 bg-ui-border" aria-hidden="true" />, templates = (t.templates ?? []) as { name: string; body: string }[], jump = (n: number) => { lead.current = 'preview'; preview.current?.heading(n); const at = headingsAt(text)[n]; if (at !== undefined && view !== 'read') { lead.current = 'preview'; editor.current?.go(at); } };

  return (
    <div className={cx('flex flex-col min-h-[30rem]', alone ? 'fixed inset-0 z-50 bg-ui-bg p-2 sm:p-4' : 'h-[calc(100dvh-8.5rem)]')}>
      <div className="flex items-center gap-1.5 pb-2.5">
        <div className="min-w-0 [&>div]:max-w-full"><Menu align="start" className="min-w-72 max-w-[calc(100vw-2rem)]" trigger={p => <button type="button" {...p} aria-label={`${t.documents}: ${name}`} className="ui-focus min-w-0 flex items-center gap-1.5 h-10 px-3 -ms-1 rounded-ui text-start font-display text-xl sm:text-2xl tracking-[-0.015em] text-ui-text hover:bg-ui-fill cursor-pointer"><span className="truncate">{name}</span><ChevronDown className="w-4 h-4 shrink-0 text-ui-muted" /></button>}>
          {docs.docs.map(d => <MenuItem key={d.id} active={d.id === doc.id} hint={d.at ? new Date(d.at).toLocaleDateString(lang, { day: 'numeric', month: 'short' }) : ''} onClick={() => docs.open(d.id)}>{documentName(d.text, t.untitled)}</MenuItem>)}
          <i className="block h-px my-1.5 bg-ui-border" aria-hidden="true" /><MenuItem onClick={() => docs.create('')}>{t.newDoc}</MenuItem>{docs.docs.length > 1 && <MenuItem onClick={() => void saveAll()}>{t.saveAll}</MenuItem>}<MenuItem onClick={() => { const gone = full; docs.remove(doc.id); toast(<>{t.deleted} <button type="button" className="underline underline-offset-2 cursor-pointer" onClick={() => docs.create(gone)}>{t.ui.undo}</button></>, 'info', 8000); }}>{t.deleteDoc}</MenuItem>
        </Menu></div>
        <Button size="icon" variant="ghost" className="max-sm:hidden" icon={<FilePlus2 />} aria-label={t.newDoc} title={t.newDoc} onClick={() => docs.create('')} /><Button size="icon" variant="ghost" icon={<FolderOpen />} aria-label={t.openFile} title={t.openFile} onClick={async () => void open((await pick())[0])} />
        <span className="flex-1" />
        <Segmented className="max-lg:hidden" label={t.view} value={view} onChange={setView} options={[{ value: 'write', label: <PenLine className="w-4 h-4" />, ariaLabel: t.view_write }, { value: 'both', label: <Columns2 className="w-4 h-4" />, ariaLabel: t.view_both }, { value: 'read', label: <Eye className="w-4 h-4" />, ariaLabel: t.view_read }]} />
        <Button size="icon" variant="ghost" className="max-sm:hidden" icon={alone ? <Minimize2 /> : <Maximize2 />} aria-label={alone ? t.exitFull : t.full} title={alone ? t.exitFull : t.full} onClick={() => setAlone(a => !a)} />
        <Menu trigger={p => <Button {...p} variant="secondary" className="max-sm:px-3" icon={<Copy />} aria-label={t.ui.copy}><span className="max-sm:hidden">{t.ui.copy}</span></Button>}><MenuItem onClick={() => void copy('rich')} hint="Word, Docs, Gmail">{t.copyRich}</MenuItem><MenuItem onClick={() => void copy('chat')} hint="WhatsApp, Slack">{t.copyChat}</MenuItem><MenuItem onClick={() => void copy('plain')}>{t.copyPlain}</MenuItem><MenuItem onClick={() => void copy('html')}>HTML</MenuItem><MenuItem onClick={() => void copy('md')}>Markdown</MenuItem></Menu>
        <Menu trigger={p => <Button {...p} variant="primary" className="max-sm:px-3" icon={<Download />} aria-label={t.ui.download}><span className="max-sm:hidden">{t.ui.download}</span></Button>}><MenuItem onClick={() => void save('docx')} hint=".docx">Word</MenuItem><MenuItem onClick={() => void save('pdf')} hint=".pdf">PDF</MenuItem><MenuItem onClick={() => void save('html')} hint=".html">{t.webPage}</MenuItem><MenuItem onClick={() => void save('md')} hint=".md">Markdown</MenuItem></Menu>
      </div>
      <div className="flex-1 min-h-0 flex flex-col rounded-ui-xl bg-ui-surface shadow-ui-card overflow-clip">
        <div className="relative z-10 flex items-center border-b border-ui-border">
          <Menu align="start" trigger={p => <Button {...p} size="icon" variant="ghost" className="ms-1.5 shrink-0" icon={<Heading />} aria-label={t.heading} title={t.heading} />}>{[1, 2, 3, 4].map(n => <MenuItem key={n} hint={'#'.repeat(n)} onClick={() => act.head(n)}>{t.heading} {n}</MenuItem>)}</Menu>
          <div role="toolbar" aria-label={t.format} className="flex-1 flex items-center overflow-x-auto py-1.5 pe-1 [scrollbar-width:none]">
            {tool(Bold, t.tooltip_bold, act.bold, 'Ctrl+B')}{tool(Italic, t.tooltip_italic, act.italic, 'Ctrl+I')}{tool(Strikethrough, t.tooltip_strike, act.strike)}{tool(Highlighter, t.tooltip_mark, act.mark)}{gap}{tool(List, t.tooltip_ul, act.ul)}{tool(ListOrdered, t.tooltip_ol, act.ol)}{tool(ListChecks, t.tooltip_task, act.task)}{tool(Quote, t.tooltip_quote, act.quote)}{gap}{tool(Link2, t.tooltip_link, act.link, 'Ctrl+K')}{tool(ImageIcon, t.tooltip_image, async () => void addImages(await pickImage()))}{tool(Table2, t.tooltip_table, act.table)}{tool(CodeIcon, t.tooltip_code, act.code, 'Ctrl+E')}{tool(FileCode2, t.tooltip_codeblock, act.block)}{tool(Minus, t.tooltip_hr, act.hr)}{gap}{tool(Undo2, t.ui.undo, () => { editor.current?.focus(); document.execCommand('undo'); }, 'Ctrl+Z')}{tool(Redo2, t.ui.redo, () => { editor.current?.focus(); document.execCommand('redo'); })}
          </div>
          {templates.length > 0 && <Menu trigger={p => <Button {...p} variant="ghost" size="sm" className="me-1.5 shrink-0" icon={<LayoutTemplate />} aria-label={t.templatesTitle}><span className="max-md:hidden">{t.templatesTitle}</span></Button>}>{templates.map(x => <MenuItem key={x.name} onClick={() => docs.create(x.body)}>{x.name}</MenuItem>)}</Menu>}
        </div>
        <div className={cx('flex-1 min-h-0 grid grid-cols-1', view === 'both' && 'lg:grid-cols-2')}>
          <div {...leads('editor')} className={cx('min-w-0 min-h-0', view === 'read' && 'hidden')}><Editor key={doc.id} ref={editor} value={text} onChange={docs.setText} lang="markdown" wrap numbers={false} label={t.source} placeholder={t.placeholder} onFile={f => void open(f)} onPaste={paste} onKeyDown={keys} onScroll={() => follow('editor')} className="[&_:is(pre,textarea)]:text-[16px] sm:[&_:is(pre,textarea)]:text-[15px] [&_:is(pre,textarea)]:leading-[1.75] [&_:is(pre,textarea)]:px-5 sm:[&_:is(pre,textarea)]:px-8 [&_:is(pre,textarea)]:py-6" /></div>
          <div {...leads('preview')} className={cx('min-w-0 min-h-0 lg:border-s border-ui-border', view === 'write' && 'hidden', view === 'both' && 'max-lg:hidden')}><Preview ref={preview} html={html} theme={theme} label={t.preview} empty={t.previewEmpty} onTask={(n, all) => { const next = toggleTask(text, n, all); if (next !== null) docs.setText(next); }} onScroll={() => follow('preview')} /></div>
        </div>
        <div className="flex items-center gap-1 min-h-11 px-2 border-t border-ui-border text-sm text-ui-muted">
          <Segmented className="lg:hidden" label={t.view} value={view === 'read' ? 'read' : 'write'} onChange={setView} options={[{ value: 'write', label: t.view_write }, { value: 'read', label: t.view_read }]} />
          <p className="px-2 tabular-nums truncate max-sm:hidden">{stats && <>{stats.words.toLocaleString(lang)} {t.words}<span className="ms-4">{stats.readingMinutes} {t.minRead}</span>{stats.tasks.total > 0 && <span className="ms-4">{stats.tasks.done}/{stats.tasks.total} {t.tasksDone}</span>}</>}{frontMatter && <span className="ms-4 max-md:hidden">{t.frontMatter}</span>}</p>{!docs.saved && <p role="alert" className="text-ui-warning truncate">{t.notSaved}</p>}<span className="flex-1" />
          <Popover side="top" label={t.outline} trigger={p => <Button {...p} variant="ghost" size="sm" icon={<ListTree />} aria-label={t.outline} disabled={!toc.length}><span className="max-sm:hidden">{t.outline}</span></Button>}>{close => <ul>{toc.map((h, i) => <li key={i}><button type="button" onClick={() => { jump(i); close(); }} style={{ paddingInlineStart: `${(h.depth - 1) * 0.9 + 0.5}rem` }} className={cx('ui-focus w-full text-start truncate pe-2 py-1.5 rounded-ui-sm hover:bg-ui-fill cursor-pointer', h.depth === 1 ? 'text-ui-text font-medium' : 'text-ui-muted')}>{h.text}</button></li>)}</ul>}</Popover>
          <Popover side="top" label={t.paper} className="w-64" trigger={p => <Button {...p} variant="ghost" size="sm" icon={<Palette />} aria-label={t.paper}><span className="max-sm:hidden">{t.paper}</span></Button>}><ul className="grid gap-1">{(['auto', ...THEMES.map(x => x.id)] as Paper[]).map(id => { const c = THEMES.find(x => x.id === id)?.swatch ?? ['linear-gradient(115deg,#fff 50%,#1c1c1e 50%)', '#888', '']; return <li key={id}><button type="button" aria-pressed={paper === id} onClick={() => setPaper(id)} className={cx('ui-focus w-full flex items-center gap-3 p-2 rounded-ui-sm text-start text-[15px] text-ui-text cursor-pointer', paper === id ? 'bg-ui-fill' : 'hover:bg-ui-fill/60')}><span aria-hidden="true" className="w-9 h-11 rounded-[5px] shadow-[0_0_0_1px_var(--color-ui-border)] grid place-items-center text-sm font-semibold" style={{ background: c[0], color: c[1] }}>{id === 'auto' ? '' : 'Aa'}</span>{t[`paper_${id}`]}</button></li>; })}</ul></Popover>
        </div>
      </div>
      <dialog ref={dialog} onClose={() => setTable(null)} aria-label={t.tooltip_table} className="m-auto w-[min(56rem,calc(100vw-1.5rem))] max-h-[85dvh] rounded-ui-xl bg-ui-raised text-ui-text p-5 sm:p-6 shadow-ui-pop backdrop:bg-black/50">{table && <><h2 className="font-display text-2xl tracking-[-0.015em]">{t.tooltip_table}</h2><p className="mt-1 mb-4 text-ui-muted">{t.gridHint}</p><Grid t={t} value={table.value} onChange={value => setTable({ ...table, value })} /><div className="flex justify-end gap-2 mt-5"><Button variant="ghost" onClick={() => dialog.current?.close()}>{t.cancel}</Button><Button variant="primary" onClick={() => { dialog.current?.close(); saveTable(); }}>{t.useTable}</Button></div></>}</dialog>
    </div>
  );
}
