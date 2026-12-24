import React, { useCallback, useDeferredValue, useMemo, useRef, useState } from 'react';
import { ClipboardPaste, Download, FolderOpen, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Chip, Code, CopyButton, Editor, Lines, Pane, Segmented, Switch, Toaster, cx, downloadBlob, formatBytes, toast, useDebounced, useFilePicker, usePersisted, type EditorHandle } from '../../components/ui';
import { useHandoffIntake, useTextIntake } from '../../lib/useHandoff';
import { Grid } from './components/Grid';
import { Tree } from './components/Tree';
import { TARGETS, type Target } from './lib/code';
import { diffJson, preview } from './lib/diff';
import { open, toValue, weigh } from './lib/open';
import { SAMPLES } from './lib/samples';
import { printJson } from './lib/serialize';
import { buildTable, toDelimited } from './lib/table';
import type { IssueCode } from './types';

const VIEWS = ['pretty', 'tree', 'table', 'convert', 'compare'] as const; type View = (typeof VIEWS)[number]; type Shape = '2' | '4' | 'tab' | 'min';
const isView = (v: unknown): v is View => VIEWS.includes(v as View), isShape = (v: unknown) => ['2', '4', 'tab', 'min'].includes(v as string), isTarget = (v: unknown) => TARGETS.some(x => x.id === v);
const WHY: Record<IssueCode, string> = { syntax: 'issueSyntax', 'duplicate-key': 'issueDuplicateKey', precision: 'issuePrecision', depth: 'issueDepth', 'trailing-comma': 'issueTrailingComma', comment: 'issueComment', 'single-quote': 'issueSingleQuote', 'unquoted-key': 'issueUnquotedKey', 'python-literal': 'issuePythonLiteral', 'non-finite': 'issueNonFinite', bom: 'issueBom', empty: 'issueEmpty' };
const ACCEPT = '.json,.jsonl,.ndjson,.geojson,.har,.csv,.tsv,.txt,.log,application/json,text/*';

export default function JsonFlow({ lang, t }: ToolProps) {
  const ui = t.ui, [text, setText] = useState(''), [other, setOther] = useState(''), [name, setName] = useState('data'), editor = useRef<EditorHandle>(null), pick = useFilePicker(ACCEPT);
  const [view, setView] = usePersisted<View>('json:view', 'pretty', isView), [shape, setShape] = usePersisted<Shape>('json:shape', '2', isShape), [sort, setSort] = usePersisted('json:sort', false, v => typeof v === 'boolean'), [target, setTarget] = usePersisted<Target>('json:target', 'ts', isTarget);
  const slow = useDebounced(text, text.length > 200_000 ? 350 : 60), source = useDeferredValue(slow), doc = useMemo(() => open(source), [source]), root = doc?.root ?? null, error = doc && !root ? doc.issues.find(i => i.severity === 'error') ?? doc.issues[0] : null, notes = root && doc!.from === 'json' ? doc!.issues.filter(i => i.severity === 'warning') : [];
  const print = useCallback((n: NonNullable<typeof root>) => printJson(n, { indent: shape === '4' ? 4 : shape === 'tab' ? -1 : 2, minify: shape === 'min', sort: sort ? 'asc' : 'none', strictLiterals: true }), [shape, sort]);
  const pretty = useMemo(() => (root && view === 'pretty' ? print(root) : ''), [root, view, print]), table = useMemo(() => (root && view === 'table' ? buildTable(root) : null), [root, view]), kind = TARGETS.find(x => x.id === target)!, code = useMemo(() => { if (!root || view !== 'convert') return ''; try { return kind.make(root); } catch { return ''; } }, [root, view, kind]);
  const second = useMemo(() => (view === 'compare' ? open(other)?.root ?? null : null), [other, view]), diff = useMemo(() => (root && second ? diffJson(toValue(root), toValue(second)) : null), [root, second]), size = useMemo(() => (root ? weigh(root) : null), [root]);

  const load = useCallback(async (f: File | Blob, n = 'data') => { if (f.size > 64 * 1024 * 1024) return toast.error(t.tooBig); setName(n.replace(/\.[^.]+$/, '') || 'data'); setText(await f.text()); }, [t]);
  useHandoffIntake(f => void load(f, f.name));
  useTextIntake('json-flow', setText);
  const paste = async () => { try { setText(await navigator.clipboard.readText()); } catch { editor.current?.focus(); toast.info('Ctrl + V'); } };
  const out = view === 'convert' ? { text: code, ext: kind.ext } : view === 'table' && table ? { text: toDelimited(table), ext: 'csv' } : root ? { text: view === 'pretty' ? pretty : '', ext: 'json' } : { text: '', ext: 'json' };
  const whole = () => out.text || (root ? print(root) : ''), grab = () => (view === 'table' && table ? toDelimited(table, '\t') : whole());
  const save = () => downloadBlob(new Blob([out.ext === 'csv' ? '\ufeff' : '', whole()], { type: 'text/plain;charset=utf-8' }), `${name}.${out.ext}`);
  const said = doc?.from === 'fixed' ? t.wasFixed.replace('{0}', doc.fixed.map(c => t[WHY[c]]).join(', ')) : doc?.from === 'lines' ? t.wasLines : doc?.from === 'table' ? t.wasTable : doc?.from === 'escaped' ? t.wasEscaped : '';
  const DIFF: Record<string, string> = { added: 'text-ui-success', removed: 'text-ui-danger', changed: 'text-ui-warning', type: 'text-ui-warning' };

  return (
    <>
      <Toaster closeLabel={ui.close} />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-4 lg:h-[max(34rem,calc(100svh-11.5rem))]">
        <Pane title={<h2 className="ms-2.5 truncate text-[13px] font-medium text-ui-muted max-sm:hidden">{t.yours}</h2>} className="h-[42svh] lg:h-auto" actions={<>{!text && <Button size="sm" variant="ghost" onClick={() => { setName('products'); setText(SAMPLES.products); }}>{ui.tryExample}</Button>}<Button size={text ? 'icon-sm' : 'sm'} variant="ghost" aria-label={ui.paste} title={ui.paste} icon={<ClipboardPaste />} onClick={() => void paste()}>{text ? undefined : ui.paste}</Button><Button size="icon-sm" variant="ghost" aria-label={ui.chooseFile} title={ui.chooseFile} icon={<FolderOpen />} onClick={async () => { const [f] = await pick(); if (f) void load(f, f.name); }} />{text && <Button size="icon-sm" variant="ghost" aria-label={ui.clear} title={ui.clear} icon={<X />} onClick={() => editor.current?.replace('')} />}</>}
          footer={doc && <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 min-h-8">
            {error ? <><span className="flex-1 text-ui-danger min-w-40">{t[WHY[error.code]]}. {t.where.replace('{0}', String(error.line)).replace('{1}', String(error.column))}</span><Button size="sm" onClick={() => editor.current?.go(error.offset, error.offset + 1)}>{t.show}</Button></>
              : <><span className="flex-1 min-w-40"><strong className="font-medium text-ui-text">{said || t.valid}</strong>{size && !said && <span className="ms-2">{t.sum.replace('{0}', size.values.toLocaleString(lang)).replace('{1}', formatBytes(new Blob([source]).size, lang))}</span>}{notes.length > 0 && <button type="button" onClick={() => editor.current?.go(notes[0].offset, notes[0].offset + 1)} className="ui-focus block text-ui-warning text-start underline underline-offset-4">{t[WHY[notes[0].code]]}, {t.where.replace('{0}', String(notes[0].line)).replace('{1}', String(notes[0].column))}</button>}</span>{said && root && <Button size="sm" onClick={() => editor.current?.replace(print(root))}>{t.keepFix}</Button>}</>}
          </div>}>
          <Editor ref={editor} value={text} onChange={setText} lang="json" label={t.yours} placeholder={t.placeholder} bad={error ? [error.line] : undefined} onFile={f => void load(f, f.name)} />
        </Pane>
        <Pane className="h-[78svh] lg:h-auto" title={<Segmented label={t.viewAs} value={view} onChange={setView} options={VIEWS.map(value => ({ value, label: t[`view_${value}`] }))} />}
          actions={view !== 'compare' && root && <><CopyButton size="sm" text={grab} label={ui.copy} /><Button size="icon-sm" variant="ghost" aria-label={ui.download} title={ui.download} icon={<Download />} onClick={save} /></>}>
          {!root && view !== 'compare' ? <div className="h-full grid place-items-center p-8 text-center text-ui-muted"><p className="max-w-xs text-balance">{error ? t.fixFirst : t.empty}</p></div>
            : view === 'tree' ? <Tree root={root!} lang={lang} t={t} onEdit={doc!.exact ? (n, s) => setText(v => v.slice(0, n.start) + s + v.slice(n.end)) : undefined} />
            : view === 'table' ? <Grid table={table!} lang={lang} t={t} />
            : view === 'compare' ? <div className="h-full flex flex-col"><div className="h-2/5 border-b border-ui-line"><Editor value={other} onChange={setOther} lang="json" label={t.otherOne} placeholder={t.otherOne} onFile={async f => setOther(await f.text())} /></div>
                <div className="flex-1 min-h-0 overflow-auto" role="status">{!diff ? <p className="p-6 text-ui-muted">{t.compareHow}</p> : !diff.entries.length ? <p className="p-6 font-medium">{t.same}</p> : <><p className="px-5 pt-4 pb-2 text-[13px] text-ui-muted">{t.diffSum.replace('{a}', String(diff.added)).replace('{r}', String(diff.removed)).replace('{c}', String(diff.changed))}</p><ul>{diff.entries.slice(0, 500).map((d, i) => <li key={i} className="px-5 py-2.5 border-t border-ui-border text-[13px]"><span className="flex gap-3"><span className={cx('shrink-0 font-medium', DIFF[d.kind])}>{t[`diff_${d.kind}`]}</span><code className="truncate text-ui-muted" dir="ltr">{d.path}</code></span><code className="block mt-1 break-words" dir="ltr">{d.kind !== 'added' && <del className="text-ui-muted me-3">{preview(d.before, 160)}</del>}{d.kind !== 'removed' && preview(d.after, 160)}</code></li>)}</ul></>}</div></div>
            : view === 'convert' ? <div className="h-full flex flex-col"><div className="flex flex-wrap gap-1.5 p-3 border-b border-ui-border">{TARGETS.map(x => <Chip key={x.id} active={x.id === target} onClick={() => setTarget(x.id)}>{x.label}</Chip>)}</div><div className="flex-1 min-h-0"><Lines text={code} lang={kind.lang} /></div></div>
            : <div className="h-full flex flex-col"><div className="flex flex-wrap items-center gap-x-5 gap-y-2 p-2.5 border-b border-ui-border"><Segmented label={t.indent} value={shape} onChange={setShape} options={[{ value: '2', label: '2' , ariaLabel: t.spaces.replace('{n}', '2') }, { value: '4', label: '4', ariaLabel: t.spaces.replace('{n}', '4') }, { value: 'tab', label: 'Tab' }, { value: 'min', label: t.oneLine }]} /><label className="flex items-center gap-2.5 text-[13px] text-ui-muted"><Switch label={t.sortKeys} checked={sort} onChange={setSort} />{t.sortKeys}</label>{shape === 'min' && <span className="text-[13px] text-ui-muted ms-auto pe-2 tabular-nums">{formatBytes(new Blob([pretty]).size, lang)}</span>}</div>
                <div className="flex-1 min-h-0">{shape === 'min' ? <div className="h-full overflow-auto p-5 [&_code]:break-all"><Code lang="json" code={pretty.length > 150_000 ? `${pretty.slice(0, 150_000)}…` : pretty} /></div> : <Lines text={pretty} lang="json" />}</div></div>}
        </Pane>
      </div>
    </>
  );
}
