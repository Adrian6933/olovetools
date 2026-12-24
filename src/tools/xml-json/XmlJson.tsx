import React, { useCallback, useDeferredValue, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, ClipboardPaste, Download, FolderOpen, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, CopyButton, Editor, Group, Lines, NextSteps, Pane, Row, Segmented, Switch, TextInput, Toaster, downloadBlob, toast, useDebounced, useFilePicker, usePersisted, type EditorHandle } from '../../components/ui';
import { useHandoffIntake, useTextIntake } from '../../lib/useHandoff';
import { SAMPLE_JSON, SAMPLE_XML } from './lib/samples';
import { CHOICES, readText, speak, translate, type Choices } from './lib/translate';
import { runXPath } from './lib/xpath';

const ACCEPT = '.xml,.json,.rss,.atom,.svg,.xsd,.xsl,.xslt,.wsdl,.kml,.gpx,.plist,.resx,.config,.csproj,.xhtml,.jsonc,.geojson,text/xml,application/json', NAME = { xml: 'XML', json: 'JSON' } as const, other = { xml: 'json', json: 'xml' } as const;

export default function XmlJson({ lang, t }: ToolProps) {
  const ui = t.ui, [text, setText] = useState(''), [to, setTo] = useState<'other' | 'same'>('other'), [set, setSet] = usePersisted<Choices>('xmljson:choices', CHOICES, v => typeof v === 'object' && !!v && Object.keys(CHOICES).every(k => k in v)), [file, setFile] = useState(''), [q, setQ] = useState('');
  const editor = useRef<EditorHandle>(null), pick = useFilePicker(ACCEPT, true), change = <K extends keyof Choices>(k: K, v: Choices[K]) => setSet(s => ({ ...s, [k]: v }));
  const source = useDeferredValue(useDebounced(text, text.length > 150_000 ? 350 : 60)), from = speak(source), r = useMemo(() => (source.trim() ? translate(source, to, set) : null), [source, to, set]), error = r && !r.ok ? r.issues.find(i => i.level === 'error') ?? r.issues[0] : null, warn = r?.ok ? r.issues.find(i => i.code !== 'json-root') : undefined, out = to === 'same' ? from : other[from];
  const query = useDebounced(q.trim(), 200), found = useMemo(() => (query && from === 'xml' && !error ? runXPath(source, query) : null), [query, source, from, error]);

  const take = useCallback(async (files: File[]) => {
    if (!files.length) return; if (files.length === 1) { setFile(files[0].name.replace(/\.[^.]+$/, '')); setText(await readText(files[0])); return; }
    const { default: JSZip } = await import('jszip'), z = new JSZip(); let bad = 0;
    for (const f of files) { const a = translate(await readText(f), 'other', set); if (a.ok) z.file(`${f.name.replace(/\.[^.]+$/, '')}.${other[a.from]}`, a.text); else bad++; }
    if (bad < files.length) downloadBlob(await z.generateAsync({ type: 'blob', compression: 'DEFLATE' }), 'xml-json.zip'); if (bad) toast.error(t.someBad.replace('{n}', String(bad))); else toast.success(t.manyDone.replace('{n}', String(files.length)));
  }, [set, t]);
  useHandoffIntake((f, _f, more) => void take([f, ...more]));
  useTextIntake('xml-json', setText);
  const paste = async () => { try { setText(await navigator.clipboard.readText()); } catch { editor.current?.focus(); toast.info('Ctrl + V'); } };
  const note = error ?? warn, says = note && `${t[`issue_${note.code}`]}${note.detail ? ` (${note.detail})` : ''}. ${t.where.replace('{0}', String(note.pos.line)).replace('{1}', String(note.pos.col))}`;

  return (
    <>
      <Toaster closeLabel={ui.close} />
      <div className="relative grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-5 lg:h-[max(30rem,calc(100svh-16rem))]">
        <Pane title={source.trim() ? NAME[from] : t.yours} className="h-[44svh] lg:h-auto" actions={<>{!text && <><Button size="sm" variant="ghost" onClick={() => setText(SAMPLE_XML)}>{t.sampleOf.replace('{0}', 'XML')}</Button><Button size="sm" variant="ghost" className="max-sm:hidden" onClick={() => setText(SAMPLE_JSON)}>{t.sampleOf.replace('{0}', 'JSON')}</Button></>}<Button size="icon-sm" variant="ghost" aria-label={ui.paste} title={ui.paste} icon={<ClipboardPaste />} onClick={() => void paste()} /><Button size="icon-sm" variant="ghost" aria-label={ui.chooseFiles} title={ui.chooseFiles} icon={<FolderOpen />} onClick={async () => void take(await pick())} />{text && <Button size="icon-sm" variant="ghost" aria-label={ui.clear} title={ui.clear} icon={<X />} onClick={() => editor.current?.replace('')} />}</>}
          footer={note && <div role="status" className="flex items-center gap-3 min-h-8"><span className={error ? 'flex-1 text-ui-danger' : 'flex-1 text-ui-warning'}>{says}</span><Button size="sm" onClick={() => editor.current?.go(note.pos.offset, note.pos.offset + Math.max(1, note.length))}>{t.show}</Button></div>}>
          <Editor ref={editor} value={text} onChange={setText} lang={from === 'xml' ? 'markup' : 'json'} label={t.yours} placeholder={t.placeholder} bad={error ? [error.pos.line] : undefined} onFile={f => void take([f])} />
        </Pane>
        <Button size="icon" variant="primary" aria-label={t.swap} title={t.swap} icon={<ArrowLeftRight className="max-lg:rotate-90" />} disabled={!r?.text || to === 'same'} onClick={() => editor.current?.replace(r!.text)} className="justify-self-center lg:absolute lg:top-1/2 lg:left-1/2 lg:-translate-1/2 z-2 shadow-ui-card" />
        <Pane className="h-[52svh] lg:h-auto" title={<Segmented label={t.result} value={to} onChange={setTo} options={[{ value: 'other', label: NAME[other[from]] }, { value: 'same', label: t.tidy.replace('{0}', NAME[from]) }]} />} actions={r?.text && <><CopyButton size="sm" text={r.text} label={ui.copy} /><Button size="icon-sm" variant="ghost" aria-label={ui.download} title={ui.download} icon={<Download />} onClick={() => downloadBlob(new Blob([r.text], { type: out === 'xml' ? 'application/xml' : 'application/json' }), `${file || 'data'}.${out}`)} /></>}>
          {r?.text ? (set.minify ? <div className="h-full overflow-auto p-5 font-mono text-[13px] break-all">{r.text.slice(0, 120_000)}</div> : <Lines text={r.text} lang={out === 'xml' ? 'markup' : 'json'} />) : <div className="h-full grid place-items-center p-8 text-center text-ui-muted"><p className="max-w-xs text-balance">{error ? t.fixFirst : t.empty}</p></div>}
        </Pane>
      </div>
      <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <Group title={t.options}>
          {to === 'other' && from === 'xml' && <><Row label={t.attrs} hint={t.attrsHint}><Segmented label={t.attrs} value={set.attrs} onChange={v => change('attrs', v)} options={[{ value: '@', label: '@id' }, { value: '@_', label: '@_id' }, { value: '', label: 'id' }]} /></Row><Row label={t.numbers} hint={t.numbersHint}><Switch label={t.numbers} checked={set.numbers} onChange={v => change('numbers', v)} /></Row><Row label={t.lists} hint={t.listsHint}><Switch label={t.lists} checked={set.lists} onChange={v => change('lists', v)} /></Row><Row label={t.bare} hint="soap:Body, Body"><Switch label={t.bare} checked={set.bare} onChange={v => change('bare', v)} /></Row><Row label={t.notes}><Switch label={t.notes} checked={set.notes} onChange={v => change('notes', v)} /></Row></>}
          {to === 'other' && from === 'json' && <><Row label={t.root}><TextInput aria-label={t.root} value={set.root} onChange={e => change('root', e.target.value)} className="w-36 font-mono" /></Row><Row label={t.item}><TextInput aria-label={t.item} value={set.item} onChange={e => change('item', e.target.value)} className="w-36 font-mono" /></Row><Row label={t.declaration} hint={'<?xml version="1.0"?>'}><Switch label={t.declaration} checked={set.declaration} onChange={v => change('declaration', v)} /></Row></>}
          <Row label={t.oneLine}><Switch label={t.oneLine} checked={set.minify} onChange={v => change('minify', v)} /></Row>
        </Group>
        <div className="space-y-5">
          {from === 'xml' && r?.ok && <Group title={t.searchIn}><div className="p-3 space-y-3"><TextInput type="search" aria-label={t.searchIn} placeholder="//book[price > 10]/title" value={q} onChange={e => setQ(e.target.value)} className="font-mono w-full" />
            {found && (!found.ok ? <p className="px-1 text-sm text-ui-muted" role="status">{t.badQuery}</p> : found.scalar !== null ? <p className="px-1 font-mono" role="status">{found.scalar}</p> : <><p className="px-1 text-sm text-ui-muted" role="status">{t.found.replace('{n}', found.total.toLocaleString(lang))}</p><ul className="max-h-60 overflow-auto">{found.matches.slice(0, 200).map((m, i) => <li key={i} className="px-1 py-1.5 border-t border-ui-border text-[13px] font-mono flex gap-4" dir="ltr"><span className="truncate flex-1 text-[var(--tok-str)]">{m.value || '""'}</span><span className="truncate max-w-[45%] text-ui-subtle">{m.path}</span></li>)}</ul></>)}
            {!q && <div className="flex flex-wrap gap-1.5">{['//*[@*]', '//text()', 'count(//*)'].map(x => <Button key={x} size="sm" className="font-mono" onClick={() => setQ(x)}>{x}</Button>)}</div>}</div></Group>}
          {r?.text && <NextSteps t={t} lang={lang} from="xml-json" steps={out === 'json' ? [['json-flow', 'nextJsonFlow'], ['diffsnap', 'nextDiff']] : [['diffsnap', 'nextDiff']]} getResult={async () => ({ blob: new Blob([r.text], { type: out === 'xml' ? 'application/xml' : 'application/json' }), name: `${file || 'data'}.${out}` })} />}
        </div>
      </div>
    </>
  );
}
