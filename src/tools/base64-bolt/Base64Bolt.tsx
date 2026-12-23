import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, FileUp, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Chip, Code, CopyButton, Disclosure, NextSteps, Pane, Progress, Segmented, Select, TextPane, Toaster, cx, downloadBlob, formatBytes, toast, useDebounced, useFilePicker, usePersisted, type CodeLang } from '../../components/ui';
import { useHandoffIntake } from '../../lib/useHandoff';
import { DEFAULT_ENCODE, bytesToText, decodeBase64, encodeBytes, textToBytes, type EncodeOptions, type Issue, type SourceCharset } from './lib/base64';
import { NO_EXTRAS, measure, type Extras } from './lib/measure';
import { isPreviewableMime, localizeFormatLabel, sniff, type Format } from './lib/sniff';
import { availableSnippets, renderSnippet, type SnippetId } from './lib/snippets';
import { useCodecEngine } from './lib/useCodecEngine';

type Source = { side: 'text' | 'b64'; value: string } | { side: 'file'; file: File; base64: string; head: Uint8Array; format: Format; progress: number };
const SHOW = 40_000;
const MAX_FILE = 250 * 1024 * 1024;
const LANG: Record<string, CodeLang> = { css: 'css', html: 'markup', json: 'json', markdown: 'markdown', curl: 'bash' };

const fill = (s: string, ...v: Array<string | number>) => v.reduce<string>((o, x, i) => o.replace(`{${i}}`, String(x)), s);
/** Text that somebody pasted on the wrong side: valid Base64 whose bytes read as text. */
function looksEncoded(v: string): boolean {
  const s = v.trim();
  if (s.length < 12 || !/^(data:[^,]+,)?[A-Za-z0-9+/_\-\s]+={0,2}$/.test(s) || /\s[a-z]+\s/i.test(s)) return false;
  if (s.startsWith('data:')) return true;
  const d = decodeBase64(s);
  return !d.error && d.value.issues.length === 0 && (!bytesToText(d.value.bytes, 'utf-8').error || sniff(d.value.bytes).ext !== 'bin');
}

function Hex({ bytes }: { bytes: Uint8Array }) {
  const rows = Array.from({ length: Math.ceil(Math.min(bytes.length, 256) / 16) }, (_, r) => bytes.subarray(r * 16, r * 16 + 16));
  return (
    <pre dir="ltr" className="overflow-x-auto font-mono text-[13px] leading-6 text-ui-muted">
      {rows.map((r, i) => <div key={i}><span className="text-ui-subtle">{(i * 16).toString(16).padStart(6, '0')}</span>{'  '}<span className="text-ui-text">{Array.from(r, b => b.toString(16).padStart(2, '0')).join(' ').padEnd(47)}</span>{'  '}{Array.from(r, b => (b > 31 && b < 127 ? String.fromCharCode(b) : '·')).join('')}</div>)}
    </pre>
  );
}

export default function Base64Bolt({ lang, t }: ToolProps) {
  const ui = t.ui;
  const [src, setSrc] = useState<Source>({ side: 'text', value: '' });
  const [opts, setOpts] = usePersisted<EncodeOptions>('b64:opts', DEFAULT_ENCODE, v => typeof (v as EncodeOptions).padding === 'boolean');
  const [charset, setCharset] = usePersisted<SourceCharset>('b64:charset', 'utf-8');
  const [snippet, setSnippet] = useState<SnippetId>('dataurl');
  const [extras, setExtras] = useState<Extras>(NO_EXTRAS);
  const [over, setOver] = useState(false);
  const { encodeFile } = useCodecEngine();
  const pick = useFilePicker('*/*');
  const job = useDebounced(src, src.side !== 'file' && src.value.length > 50_000 ? 250 : 0);

  const r = useMemo(() => {
    if (job.side === 'file') return { text: '', b64: job.base64, bytes: null, format: job.format, issues: [] as Issue[], error: '', binary: true, declared: '' };
    if (job.side === 'text') {
      const { bytes, lostChars } = textToBytes(job.value, charset);
      return { text: job.value, b64: job.value ? encodeBytes(bytes, opts) : '', bytes, format: null, issues: lostChars ? [{ kind: 'lost_surrogate', detail: String(lostChars) } as unknown as Issue] : [], error: '', binary: false, declared: '' };
    }
    if (!job.value.trim()) return { text: '', b64: '', bytes: null, format: null, issues: [], error: '', binary: false, declared: '' };
    const { value: d, error } = decodeBase64(job.value);
    const text = error ? { value: '', error: '' } : bytesToText(d.bytes, charset);
    const format = error ? null : sniff(d.bytes);
    const known = !!format && format.ext !== 'bin' && format.ext !== 'txt';
    return { text: text.value, b64: job.value, bytes: error ? null : d.bytes, format, issues: d?.issues ?? [], error, binary: !error && (!!text.error || (known && isPreviewableMime(format!.mime))), declared: d?.declaredMime ?? '' };
  }, [job, opts, charset]);

  const bytes = r.bytes;
  useEffect(() => {
    let live = true;
    setExtras(NO_EXTRAS);
    if (bytes?.length && bytes.length < 8e6) void measure(bytes, true).then(x => { if (live) setExtras(x); });
    return () => { live = false; };
  }, [bytes]);

  const isFile = src.side === 'file';
  const mime = isFile ? src.file.type || src.format.mime : r.declared || r.format?.mime || 'text/plain';
  const canShow = isPreviewableMime(mime);
  const blobUrl = useMemo(() => (isFile ? (canShow ? URL.createObjectURL(src.file) : '') : r.binary && bytes ? URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime })) : ''), [isFile ? src.file : bytes, r.binary, canShow, mime]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (blobUrl) URL.revokeObjectURL(blobUrl); }, [blobUrl]);

  const load = async (file?: File) => {
    if (!file) return;
    if (file.size > MAX_FILE) { toast.error(fill(t.errorTooBig, formatBytes(file.size), formatBytes(MAX_FILE))); return; }
    // A saved .b64 file goes to the Base64 side; anything else is encoded as it is.
    if (/\.(b64|base64)$/i.test(file.name)) { setSrc({ side: 'b64', value: await file.text() }); return; }
    const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
    const base = { side: 'file' as const, file, base64: '', head, format: sniff(head), progress: 0 };
    setSrc(base);
    const mine = (s: Source) => s.side === 'file' && s.file === file;
    try {
      const done = await encodeFile(crypto.randomUUID(), file, opts, file.size < 3e7, (a, b) => setSrc(s => (mine(s) ? { ...base, progress: (a / b) * 100 } : s)));
      if (done) { setSrc(s => (mine(s) ? { ...base, base64: done.base64, format: done.format, progress: 100 } : s)); setExtras(done.extras); setSnippet(isPreviewableMime(file.type || done.format.mime) ? 'dataurl' : 'raw'); }
    } catch { toast.error(t.error_crashed); setSrc({ side: 'text', value: '' }); }
  };
  useHandoffIntake(f => void load(f));
  // New options apply to the staged file straight away.
  useEffect(() => { if (src.side === 'file') void load(src.file); }, [opts]); // eslint-disable-line react-hooks/exhaustive-deps

  const patch = (p: Partial<EncodeOptions>) => setOpts(o => ({ ...o, ...p }));
  const clip = (s: string) => (s.length > SHOW ? s.slice(0, SHOW) : s);
  const b64Shown = src.side === 'b64' ? src.value : clip(r.b64);
  const textShown = src.side === 'text' ? src.value : clip(r.text);
  const suggest = src.side === 'text' && looksEncoded(src.value);
  const stem = isFile ? src.file.name : r.binary ? `decoded.${r.format?.ext ?? 'bin'}` : 'text.txt';
  const snippets = availableSnippets(!!mime);
  const code = r.b64 && !r.error ? renderSnippet(snippet, { base64: r.b64.replace(/^data:[^,]*,/, '').trim(), mime, name: stem, previewable: canShow }) : '';
  const facts: Array<[string, string]> = r.b64 && !r.error ? [
    ...(r.format ? [[t.statFormat, localizeFormatLabel(r.format.label, t)] as [string, string]] : []),
    [t.statBytes, formatBytes(isFile ? src.file.size : bytes?.length ?? 0)],
    [t.statChars, `${r.b64.length.toLocaleString(lang)} ${t.chars}`],
    ...(extras.gzipBytes > 0 ? [[t.statGzip, formatBytes(extras.gzipBytes)] as [string, string]] : []),
    ...(extras.sha256 ? [['SHA-256', extras.sha256] as [string, string]] : []),
  ] : [];

  return (
    <div className="space-y-5" onDragOver={e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }} onDropCapture={e => { const f = e.dataTransfer.files[0]; setOver(false); if (f) { e.preventDefault(); e.stopPropagation(); void load(f); } }}>
      <Toaster closeLabel={ui.close} />
      <div className={cx('relative grid gap-3 lg:gap-4 lg:grid-cols-2 rounded-ui-xl', over && 'ring-2 ring-acc-text ring-offset-4 ring-offset-ui-bg')}>
        {isFile || r.binary ? (
          <Pane title={isFile ? src.file.name : localizeFormatLabel(r.format?.label ?? '', t)} meta={formatBytes(isFile ? src.file.size : bytes?.length ?? 0)} bodyClass="min-h-72 lg:h-[46vh] grid place-items-center p-5 overflow-hidden" actions={<>
            {!isFile && bytes && <Button size="sm" variant="ghost" onClick={() => downloadBlob(new Blob([bytes as BlobPart], { type: mime }), stem)}>{t.downloadFile}</Button>}
            <Button size="icon-sm" variant="ghost" aria-label={ui.clear} title={ui.clear} icon={<X />} onClick={() => setSrc({ side: 'text', value: '' })} />
          </>}>
            {isFile && !src.base64 ? <Progress label={ui.working} value={src.progress} className="w-48" />
              : canShow ? <img src={blobUrl} alt={stem} className="max-w-full max-h-full object-contain rounded-ui-md ui-checker" />
                : mime.startsWith('audio/') && blobUrl ? <audio controls src={blobUrl} /> : mime.startsWith('video/') && blobUrl ? <video controls src={blobUrl} className="max-h-full" /> : mime === 'application/pdf' && blobUrl ? <iframe src={blobUrl} title="PDF" className="w-full h-full rounded-ui-md" />
                  : <div className="w-full overflow-auto self-start"><Hex bytes={isFile ? src.head : bytes ?? new Uint8Array()} /></div>}
          </Pane>
        ) : (
          <TextPane title={t.label_input} ui={ui} code={false} accept={false} value={textShown} readOnly={src.side === 'b64' && r.text.length > SHOW} onChange={value => setSrc({ side: 'text', value })} placeholder={t.placeholderSmart} areaClass="min-h-52 lg:h-[46vh]! text-[17px]!"
            actions={<><Button size="sm" variant="ghost" icon={<FileUp />} onClick={async () => void load((await pick())[0])}>{t.openAny}</Button>{r.text && <CopyButton text={r.text} size="sm" variant="ghost" label={ui.copy} copiedLabel={ui.copied} />}</>}
            footer={suggest && <button type="button" className="ui-focus text-acc-text font-medium cursor-pointer" onClick={() => setSrc({ side: 'b64', value: (src as { value: string }).value })}>{t.looksB64}</button>} />
        )}
        <button type="button" aria-label={t.button_swap} title={t.button_swap} disabled={isFile || (!r.text && !r.b64)} onClick={() => setSrc(src.side === 'text' ? { side: 'text', value: r.b64 } : { side: 'text', value: r.text })} className="ui-focus max-lg:hidden absolute z-10 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 grid place-items-center w-11 h-11 rounded-full bg-acc text-acc-ink cursor-pointer disabled:opacity-0 transition-[opacity,transform] active:scale-90"><ArrowLeftRight className="w-4 h-4" /></button>
        <TextPane title="Base64" ui={ui} accept={false} value={b64Shown} readOnly={src.side !== 'b64' && r.b64.length > SHOW} onChange={value => setSrc({ side: 'b64', value })} placeholder={t.placeholder_decode_file} areaClass="min-h-52 lg:h-[46vh]! break-all"
          actions={r.b64 && <CopyButton text={r.b64} size="sm" variant="ghost" label={ui.copy} copiedLabel={ui.copied} />}
          footer={r.error ? <span role="alert" className="text-ui-danger">{t[`error_${r.error}`] ?? t.error_undecodable}</span> : r.b64.length > SHOW && src.side !== 'b64' ? fill(t.previewTruncated, SHOW.toLocaleString(lang)) : null} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Segmented label={t.statAlphabet} value={opts.alphabet} onChange={alphabet => patch({ alphabet })} options={[{ value: 'base64', label: '+ /' }, { value: 'base64url', label: t.urlSafe }]} />
        <Chip active={!opts.padding} title={t.paddingHint} onClick={() => patch({ padding: !opts.padding })}>{t.noPadding}</Chip>
        <Select label={t.wrap} value={String(opts.wrap)} onChange={v => patch({ wrap: Number(v), crlf: v === '76' })} options={[{ value: '0', label: t.oneLine }, { value: '64', label: fill(t.linesOf, 64) }, { value: '76', label: fill(t.linesOf, 76) }]} />
        <Select label={t.charset} value={charset} onChange={setCharset} options={[{ value: 'utf-8', label: 'UTF-8' }, { value: 'latin1', label: 'Latin-1' }]} />
      </div>

      {r.issues.length > 0 && <ul className="space-y-1 text-[13px] text-ui-warning">{r.issues.map((x, i) => <li key={i}>{fill(t[`issue_${x.kind}`] ?? x.kind, x.kind === 'invalid-char' ? x.detail ?? '' : x.detail ?? '', x.at ?? '')}</li>)}</ul>}

      {facts.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] items-start">
          <Pane title={<Segmented label={t.label_snippet} value={snippet} onChange={setSnippet} options={snippets.map(s => ({ value: s.id, label: s.label }))} />} actions={<><CopyButton text={code} size="sm" variant="ghost" label={ui.copy} copiedLabel={ui.copied} /><Button size="sm" variant="ghost" onClick={() => downloadBlob(new Blob([code], { type: 'text/plain' }), `${stem}.${snippet === 'raw' ? 'b64' : snippet === 'pem' ? 'pem' : 'txt'}`)}>{ui.download}</Button></>} bodyClass="max-h-56 overflow-auto">
            <Code code={code.length > 3000 ? `${code.slice(0, 3000)}…` : code} lang={LANG[snippet] ?? 'markup'} className="px-5 py-4 break-all" />
          </Pane>
          <dl className="rounded-ui-xl bg-ui-surface shadow-ui-card px-5 py-2 divide-y divide-ui-border">
            {facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5 text-sm"><dt className="text-ui-muted shrink-0">{k}</dt><dd className={cx('text-end tabular-nums', k === 'SHA-256' && 'font-mono text-xs break-all self-center')}>{v}</dd></div>)}
          </dl>
        </div>
      )}
      {(bytes?.length || isFile) && !(!isFile && r.binary && !canShow) && <Disclosure title={t.hexTitle}><div className="px-4 pb-4"><Hex bytes={isFile ? src.head : bytes ?? new Uint8Array()} /></div></Disclosure>}
      {r.b64 && !r.error && <NextSteps t={t} lang={lang} from="base64-bolt" steps={r.binary && canShow && !isFile ? [['compresssnap', 'nextCompress'], ['cropsnap', 'nextCrop'], ['favicon-bolt', 'nextFavicon']] : [['hash-bolt', 'nextHash'], ['json-flow', 'nextJson'], ['url-bolt', 'nextUrl']]} getResult={async () => (src.side === 'b64' && bytes ? { blob: new Blob([bytes as BlobPart], { type: mime }), name: stem } : { blob: new Blob([r.b64], { type: 'text/plain' }), name: `${stem}.txt` })} />}
    </div>
  );
}
