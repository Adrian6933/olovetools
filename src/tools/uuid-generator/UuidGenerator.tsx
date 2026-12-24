import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Chip, Code, CopyButton, Empty, Field, NextSteps, NumberInput, Pane, Segmented, Select, Switch, TextArea, TextInput, Toaster, copyText, cx, downloadBlob, toast, useHashMode, usePersisted, useShortcuts } from '../../components/ui';
import { useHandoffIntake, useTextIntake } from '../../lib/useHandoff';
import { CONSTANT_KINDS, DEFAULT_FORMAT, EXPORT_MIME, KINDS, MAX_COUNT, NAMED_KINDS, PRESET_NAMESPACES, bytesToHex, extractIdentifiers, formatAll, formatOne, generateBatch, inspect, parseUuidBytes, randomBytes, serialize, setRfcVariant, setV7Timestamp, setVersion, type BatchResult, type ExportFormat, type FormatOptions, type Kind, type Wrap } from './lib/engine';
import { useUuidEngine } from './lib/useUuidEngine';
import { SNIPPETS } from './lib/snippets';

const LABEL: Record<Kind, string> = { v4: 'v4', v7: 'v7', v1: 'v1', v6: 'v6', v3: 'v3', v5: 'v5', nil: 'Nil', max: 'Max', ulid: 'ULID', nanoid: 'NanoID', objectid: 'ObjectId' };
const PREVIEW = 300;
const COUNTS = [1, 10, 100, 1000, 10000];

/** The identifier in display size: the version digit carries the accent, the time part stays bright. */
function Big({ id, kind }: { id: string; kind: Kind }) {
  const at = /^[\da-f]{8}-/i.test(id) ? 14 : -1;
  const time = kind === 'v7' ? 13 : kind === 'ulid' ? 10 : kind === 'objectid' ? 8 : 0;
  return (
    <output aria-live="polite" className={cx('block font-mono font-medium tracking-[-0.045em] leading-[1.15] break-all sm:break-normal sm:whitespace-nowrap', id.length > 30 ? 'text-[clamp(1.6rem,4.35vw,3.35rem)]' : 'text-[clamp(1.7rem,5.6vw,4.2rem)]')}>
      {[...id].map((c, i) => <span key={i} className={i === at ? 'text-acc-text' : c === '-' ? 'text-ui-subtle/60' : time && i >= time ? 'text-ui-muted' : undefined}>{c}</span>)}
    </output>
  );
}

function Inspector({ t, lang, value, onChange }: { t: ToolProps['t']; lang: string; value: string; onChange: (v: string) => void }) {
  const info = useMemo(() => (value.trim() ? inspect(value) : null), [value]);
  const hex = info?.bytes ? bytesToHex(info.bytes) : '';
  const isUuid = info?.detected === 'uuid' && info.bytes;
  const write = (b: Uint8Array) => { const h = bytesToHex(b); onChange(`${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`); };
  const local = (ms: number) => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 23);
  const facts: Array<[string, string]> = info?.ok ? [
    [t.factKind, info.versionLabel ?? ''],
    ...(info.timestampMs !== null ? [[t.field_timestamp, `${new Date(info.timestampMs).toLocaleString(lang, { dateStyle: 'long', timeStyle: 'medium' })} (${new Date(info.timestampMs).toISOString()})`] as [string, string]] : []),
    ...info.fields.map(f => [t[`field_${f.label}`] ?? f.label, f.value] as [string, string]),
    ...(info.variantLabel ? [[t.factVariant, info.variantLabel] as [string, string]] : []),
    ...(isUuid ? [[t.factInteger, BigInt(`0x${hex}`).toString()], ['Base64', btoa(String.fromCharCode(...info.bytes!))], ['C#/COM', `${[3, 2, 1, 0].map(i => hex.slice(i * 2, i * 2 + 2)).join('')}${hex.slice(10, 12)}${hex.slice(8, 10)}${hex.slice(14, 16)}${hex.slice(12, 14)}${hex.slice(16)}`]] as Array<[string, string]> : []),
  ] : [];
  return (
    <div className="space-y-6">
      <div className="flex gap-2">
        <TextInput autoFocus value={value} onChange={e => onChange(e.target.value)} aria-label={t.label_inspect} placeholder={t.placeholder_inspect} invalid={!!info && !info.ok} className="flex-1 font-mono text-base! sm:text-xl! min-h-14! px-5!" />
        <Button className="min-h-14! max-sm:hidden" onClick={() => write(setRfcVariant(setVersion(randomBytes(16), 4)))}>{t.ui.example}</Button>
      </div>
      {info && !info.ok && <p role="alert" className="text-sm text-ui-danger">{t.error_unrecognised}</p>}
      {info?.ok && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] items-start">
          <dl className="rounded-ui-xl bg-ui-surface shadow-ui-card divide-y divide-ui-border">
            {facts.map(([k, v]) => <div key={k} className="grid sm:grid-cols-[9rem_1fr] gap-x-4 px-5 py-3"><dt className="text-sm text-ui-muted">{k}</dt><dd className="text-[15px] break-all">{v}</dd></div>)}
          </dl>
          {info.bytes && (
            <div className="space-y-4">
              <div className="grid grid-cols-8 gap-1.5" aria-hidden="true">
                {Array.from(info.bytes, (b, i) => <span key={i} title={i === 6 ? t.byte_version : i === 8 ? t.byte_variant : `byte ${i}`} className={cx('grid place-items-center aspect-square rounded-lg font-mono text-[13px]', isUuid && (i === 6 || i === 8) ? 'bg-acc text-acc-ink' : 'bg-ui-surface')}>{b.toString(16).padStart(2, '0')}</span>)}
              </div>
              {isUuid && <>
                <Segmented fill label={t.factVersion} value={String(info.version)} onChange={v => write(setRfcVariant(setVersion(info.bytes!, Number(v))))} options={[1, 3, 4, 5, 6, 7].map(v => ({ value: String(v), label: `v${v}` }))} />
                {info.version === 7 && info.timestampMs !== null && <Field label={t.field_timestamp}><TextInput type="datetime-local" step="0.001" value={local(info.timestampMs)} onChange={e => { const ms = new Date(e.target.value).getTime(); if (Number.isFinite(ms)) write(setV7Timestamp(info.bytes!, ms)); }} /></Field>}
                <Button size="sm" icon={<RefreshCw />} onClick={() => { const b = info.bytes!.slice(); b.set(randomBytes(8), 8); write(setRfcVariant(b)); }}>{t.button_reroll}</Button>
              </>}
              <CopyButton text={value.trim()} size="sm" variant="secondary" label={t.button_copy} copiedLabel={t.quickCopied} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function UuidGenerator({ lang, t }: ToolProps) {
  const ui = t.ui;
  const [mode] = useHashMode(['generate', 'inspect', 'code'] as const, 'generate');
  const [kind, setKind] = usePersisted<Kind>('uuid:kind', 'v4', v => KINDS.includes(v as Kind));
  const [fmt, setFmt] = usePersisted<FormatOptions>('uuid:fmt', DEFAULT_FORMAT, v => typeof (v as FormatOptions).hyphens === 'boolean');
  const [out, setOut] = usePersisted<ExportFormat>('uuid:out', 'txt');
  const [count, setCount] = useState(10);
  const [names, setNames] = useState('example.com');
  const [ns, setNs] = useState<string>(PRESET_NAMESPACES.dns);
  const [one, setOne] = useState<BatchResult | null>(null);
  const [batch, setBatch] = useState<BatchResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [probe, setProbe] = useState('');
  const [snip, setSnip] = useState('js');
  const { run } = useUuidEngine();

  const named = NAMED_KINDS.includes(kind), constant = CONSTANT_KINDS.includes(kind);
  const list = useMemo(() => names.split('\n').map(s => s.trim()).filter(Boolean), [names]);
  const nsOk = !named || !!parseUuidBytes(ns);
  const request = useCallback((n: number) => ({ kind, count: constant ? 1 : n, namespace: ns, names: list }), [kind, constant, ns, list]);

  const renew = useCallback(async () => {
    if (!nsOk || (named && !list.length)) return;
    try { setOne(named ? await run({ ...request(1), names: list.slice(0, 1) }) : await generateBatch(request(1))); } catch { toast.error(t.error_generic); }
  }, [nsOk, named, list, run, request, t]);
  useEffect(() => { void renew(); setBatch(null); }, [renew]);

  const generate = async (n = named ? list.length : count) => {
    setBusy(true);
    try { setBatch(await run(request(n))); } catch { toast.error(t.error_generic); } finally { setBusy(false); }
  };
  useShortcuts(mode === 'generate' ? { space: () => void renew(), 'mod+enter': () => void generate() } : {});
  useHandoffIntake(async f => { const found = extractIdentifiers(await f.text()); if (found[0]) { setProbe(found[0]); location.hash = 'inspect'; toast.info(t.imported_summary.replace('{count}', String(found.length)).replace('{from}', f.name)); } });
  useTextIntake('uuid-generator', text => { setProbe(text.trim()); location.hash = 'inspect'; });

  const single = one && one.kind === kind ? formatOne(kind, one.bytes, one.strings, 0, fmt) : '';
  const shown = useMemo(() => (batch ? formatAll(batch, fmt, PREVIEW) : []), [batch, fmt]);
  const text = useMemo(() => (batch ? serialize(batch, fmt, out) : ''), [batch, fmt, out]);
  const preview = batch ? (out === 'txt' ? shown.join('\n') : text.split('\n').slice(0, PREVIEW).join('\n')) : '';
  const patch = (p: Partial<FormatOptions>) => setFmt(f => ({ ...f, ...p }));
  const hexKind = !['ulid', 'nanoid'].includes(kind);
  const s = SNIPPETS.find(x => x.id === snip)!;

  return (
    <div className="space-y-10">
      <Toaster closeLabel={ui.close} />
      {mode === 'inspect' ? <Inspector lang={lang} t={t} value={probe} onChange={setProbe} /> : mode === 'code' ? (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-1.5">{SNIPPETS.map(x => <Chip key={x.id} active={snip === x.id} onClick={() => setSnip(x.id)}>{x.label}</Chip>)}</div>
          <div className="grid gap-4 lg:grid-cols-2">
            {(['v4', 'v7'] as const).map(v => <Pane key={v} title={`UUID ${v}`} meta={v === 'v4' ? t.quickRandom : t.quickSortable} actions={<CopyButton text={s[v]} size="sm" variant="ghost" label={t.button_copy} copiedLabel={t.quickCopied} />}><Code code={s[v]} lang={s.lang} className="p-5" /></Pane>)}
          </div>
        </div>
      ) : (
        <>
          <section className="space-y-6">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t.factKind}>
              {KINDS.map(k => <Chip key={k} active={kind === k} onClick={() => setKind(k)}>{LABEL[k]}</Chip>)}
            </div>
            <button type="button" onClick={async () => { if (single && await copyText(single)) toast.success(t.quickCopied); }} title={t.tooltip_copy} className="ui-focus block w-full text-start min-h-[4.6rem] rounded-ui-lg cursor-copy select-text">{single ? <Big id={single} kind={kind} /> : <span className="block text-3xl text-ui-subtle font-mono">…</span>}</button>
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton text={single} disabled={!single} label={t.quickCopy} copiedLabel={t.quickCopied} />
              <Button icon={<RefreshCw />} onClick={() => void renew()}>{t.quickNew}</Button>
              {hexKind && <Chip active={fmt.uppercase} onClick={() => patch({ uppercase: !fmt.uppercase })}>{t.quickUpper}</Chip>}
              {hexKind && kind !== 'objectid' && <Chip active={!fmt.hyphens} onClick={() => patch({ hyphens: !fmt.hyphens })}>{t.noHyphens}</Chip>}
              <Button variant="ghost" disabled={!single} onClick={() => { setProbe(single); location.hash = 'inspect'; }}>{t.label_inspect_short}</Button>
            </div>
            <p className="max-w-[72ch] text-[15px] leading-relaxed text-ui-muted">{t[`kindHelp_${kind}`]}</p>
            {named && (
              <div className="grid gap-4 md:grid-cols-2 max-w-3xl">
                <Field label={t.label_namespace} error={nsOk ? undefined : t.error_invalid_namespace}>
                  <div className="space-y-2">
                    <Segmented fill label={t.label_namespace} value={Object.entries(PRESET_NAMESPACES).find(([, v]) => v === ns)?.[0] ?? ''} onChange={k => setNs(PRESET_NAMESPACES[k as keyof typeof PRESET_NAMESPACES])} options={Object.keys(PRESET_NAMESPACES).map(k => ({ value: k, label: k.toUpperCase() }))} />
                    <TextInput value={ns} invalid={!nsOk} onChange={e => setNs(e.target.value)} className="font-mono text-[13px]!" aria-label={t.label_namespace} />
                  </div>
                </Field>
                <Field label={t.label_names} hint={t.hint_deterministic}><TextArea code rows={3} value={names} onChange={e => setNames(e.target.value)} className="rounded-ui-sm bg-ui-surface p-3!" /></Field>
              </div>
            )}
          </section>

          {!constant && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-xl font-semibold tracking-tight me-2">{t.bulkTitle}</h2>
                {!named && <>
                  <Segmented label={t.label_count} value={COUNTS.includes(count) ? String(count) : ''} onChange={v => { setCount(Number(v)); void generate(Number(v)); }} options={COUNTS.slice(1).map(n => ({ value: String(n), label: n.toLocaleString() }))} />
                  <NumberInput label={t.label_count} min={1} max={MAX_COUNT} value={count} onChange={setCount} className="w-28!" />
                </>}
                <Button variant="primary" disabled={busy || !nsOk} onClick={() => void generate()}>{busy ? t.button_working : t.button_generate}</Button>
              </div>
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] items-start">
                <Pane
                  title={<Segmented label={ui.format} value={out} onChange={setOut} options={[{ value: 'txt', label: ui.text }, { value: 'json', label: 'JSON' }, { value: 'csv', label: 'CSV' }, { value: 'sql', label: 'SQL' }]} />}
                  bodyClass="h-80 overflow-auto"
                  actions={<><CopyButton text={text} size="sm" variant="ghost" disabled={!batch} label={t.button_copy_all} copiedLabel={t.button_copied_all} /><Button size="sm" variant="ghost" disabled={!batch} onClick={() => downloadBlob(new Blob([text], { type: EXPORT_MIME[out] }), `${kind}-${batch!.count}.${out}`)}>{ui.download}</Button></>}
                  footer={batch && <span className="flex flex-wrap gap-x-5 tabular-nums"><span>{batch.count.toLocaleString(lang)} {t.label_uuids_generated}</span><span>{batch.ms.toFixed(1)} ms</span><span>{batch.duplicates} {t.stat_duplicates}</span></span>}
                >{batch ? <Code code={preview} lang={out === 'json' ? 'json' : out === 'sql' ? 'sql' : 'markup'} wrap={false} className="px-5 py-4" /> : <Empty className="h-full" title={t.empty_state} />}</Pane>
                <div className="rounded-ui-xl bg-ui-surface shadow-ui-card p-4 space-y-3">
                  <Select className="w-full" label={t.label_format} value={fmt.wrap} onChange={v => patch({ wrap: v as Wrap })} options={[{ value: 'none', label: 'a1b2…' }, { value: 'braces', label: '{a1b2…}' }, { value: 'urn', label: 'urn:uuid:a1b2…' }, { value: 'single', label: "'a1b2…'" }, { value: 'double', label: '"a1b2…"' }]} />
                  <div className="grid grid-cols-2 gap-2"><TextInput aria-label={t.placeholder_prefix} placeholder={t.placeholder_prefix} value={fmt.prefix} onChange={e => patch({ prefix: e.target.value })} /><TextInput aria-label={t.placeholder_suffix} placeholder={t.placeholder_suffix} value={fmt.suffix} onChange={e => patch({ suffix: e.target.value })} /></div>
                  {hexKind && <label className="flex items-center justify-between text-sm py-1"><span>{t.quickUpper}</span><Switch label={t.quickUpper} checked={fmt.uppercase} onChange={v => patch({ uppercase: v })} /></label>}
                </div>
              </div>
              {batch && <NextSteps t={t} lang={lang} from="uuid-generator" steps={[['hash-bolt', 'nextHash'], ['diffsnap', 'nextDiff'], ['regex-flow', 'nextRegex']]} getResult={async () => ({ blob: new Blob([text], { type: EXPORT_MIME[out] }), name: `${kind}.${out}` })} />}
            </section>
          )}
        </>
      )}
    </div>
  );
}
