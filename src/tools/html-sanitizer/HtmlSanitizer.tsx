import React, { useMemo, useState } from 'react';
import { FileUp, ShieldAlert, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Chip, Code, CopyButton, Disclosure, Empty, NextSteps, Pane, Row, Segmented, Switch, TextInput, TextPane, Toaster, cx, downloadBlob, formatBytes, toast, useDebounced, useFilePicker, usePersisted } from '../../components/ui';
import { useHandoffIntake, useTextIntake } from '../../lib/useHandoff';
import { matchPreset, presetPolicy } from './lib/presets';
import { sanitize } from './lib/sanitize';
import { toMarkdown } from './lib/markdown';
import { SAMPLE_ATTACK, SAMPLE_DOCS, SAMPLE_MESSY } from './lib/samples';
import type { OutputFormat, Policy, PresetId, UriScheme } from './types';

const PRESETS: PresetId[] = ['clean', 'content', 'email', 'strict', 'text'];
const SCHEMES: Array<[UriScheme, string]> = [['https', 'https:'], ['http', 'http:'], ['relative', '/ruta #ancla'], ['mailto', 'mailto:'], ['tel', 'tel:'], ['ftp', 'ftp:'], ['data-image', 'data:image']];
type View = 'code' | 'markdown' | 'preview' | 'report';

/** Editable list of tags or attributes. */
function Tokens({ values, onChange, placeholder, empty, label }: { values: string[]; onChange: (v: string[]) => void; placeholder: string; empty: string; label: string }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const next = draft.toLowerCase().split(/[\s,<>]+/).filter(x => x && !values.includes(x));
    if (next.length) onChange([...values, ...next]);
    setDraft('');
  };
  return (
    <div className="flex flex-wrap gap-1.5">
      {values.length === 0 && <span className="text-[13px] text-ui-subtle self-center me-2">{empty}</span>}
      {values.map(v => (
        <button key={v} type="button" onClick={() => onChange(values.filter(x => x !== v))} aria-label={`${v} ×`} className="ui-focus group inline-flex items-center gap-1 h-8 px-2.5 rounded-full bg-ui-fill font-mono text-[13px] cursor-pointer hover:bg-ui-danger/12 hover:text-ui-danger">{v}<X className="w-3 h-3 opacity-50" /></button>
      ))}
      <form onSubmit={e => { e.preventDefault(); add(); }}><TextInput aria-label={label} value={draft} onChange={e => setDraft(e.target.value)} onBlur={add} placeholder={placeholder} className="min-h-8! w-36 text-[13px]! rounded-full!" /></form>
    </div>
  );
}

export default function HtmlSanitizer({ lang, t }: ToolProps) {
  const ui = t.ui;
  const [input, setInput] = useState('');
  const [name, setName] = useState('');
  const [policy, setPolicy] = usePersisted<Policy>('html:policy', presetPolicy('clean'), v => Array.isArray((v as Policy).allowedTags));
  const [kept, setKept] = useState<Set<string>>(() => new Set());
  const [format, setFormat] = useState<OutputFormat>('pretty');
  const [view, setView] = useState<View>('code');
  const pick = useFilePicker('.html,.htm,.xhtml,.xml,.txt,.svg,text/*');

  const preset = useMemo(() => matchPreset(policy), [policy]);
  const job = useDebounced(input, 150);
  // Everything is live: the result follows the text and the policy.
  const result = useMemo(() => (job.trim() ? sanitize({ html: job, policy, format, overrides: kept, textOnly: preset === 'text' }) : null), [job, policy, format, kept, preset]);
  const markdown = useMemo(() => (view === 'markdown' && result ? (preset === 'text' ? result.html : toMarkdown(result.html)) : ''), [view, result, preset]);
  const out = view === 'markdown' ? markdown : result?.html ?? '';
  const danger = result?.removals.filter(r => r.dangerous).reduce((n, r) => n + r.count, 0) ?? 0;
  const removed = result?.removals.reduce((n, r) => n + r.count, 0) ?? 0;

  const change = (p: Partial<Policy>) => setPolicy(x => ({ ...x, ...p }));
  const load = async (f?: File) => { if (f) { setName(f.name.replace(/\.[^.]+$/, '')); setInput(await f.text()); setKept(new Set()); } };
  useHandoffIntake(f => void load(f));
  const start = (html: string) => { setInput(html); setKept(new Set()); };
  useTextIntake('html-sanitizer', start);

  // Word, Google Docs and web pages put real HTML next to the plain text in the clipboard.
  const rich = (e: React.ClipboardEvent) => {
    const html = e.clipboardData.getData('text/html');
    const area = e.target as HTMLTextAreaElement;
    if (!html || !/<[a-z][\s\S]*>/i.test(html) || area.tagName !== 'TEXTAREA') return;
    e.preventDefault();
    const body = html.replace(/^[\s\S]*?<!--StartFragment-->/i, '').replace(/<!--EndFragment-->[\s\S]*$/i, '');
    setInput(input.slice(0, area.selectionStart) + body + input.slice(area.selectionEnd));
    toast.success(t.toast_pasted_rich);
  };

  const drops = (tag: string) => !policy.allowedTags.includes(tag);
  const toggleTags = (tags: string[], off: boolean) => change({ allowedTags: off ? policy.allowedTags.filter(x => !tags.includes(x)) : [...new Set([...policy.allowedTags, ...tags])] });
  const flags: Array<[keyof Policy, string]> = [['keepInlineStyle', 'policy_keep_style'], ['keepClasses', 'policy_keep_class'], ['keepIds', 'policy_keep_id'], ['keepComments', 'policy_keep_comments'], ['allowDataAttrs', 'policy_data_attrs'], ['allowAriaAttrs', 'policy_aria_attrs'], ['allowSvgMath', 'policy_svg_math'], ['hardenLinks', 'policy_harden_links'], ['stripTargets', 'policy_strip_target']];
  const ext = view === 'markdown' ? 'md' : preset === 'text' ? 'txt' : 'html';

  return (
    <div className="space-y-5">
      <Toaster closeLabel={ui.close} />
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar" role="group" aria-label={t.label_policy}>
          {PRESETS.map(id => <Chip key={id} active={preset === id} title={t[`preset_${id}_hint`]} onClick={() => { setPolicy(presetPolicy(id)); setKept(new Set()); }}>{t[`preset_${id}`]}</Chip>)}
        </div>
        <p className="text-[13px] text-ui-subtle">{preset === 'custom' ? t.preset_custom_active : t[`preset_${preset}_hint`]}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2" onPaste={rich}>
        <TextPane
          title={t.label_input} ui={ui} value={input} onChange={setInput} onFileName={n => setName(n.replace(/\.[^.]+$/, ''))}
          meta={input && formatBytes(new Blob([input]).size)} placeholder={t.placeholder_input} areaClass="min-h-[42vh] lg:h-[60vh]!"
          actions={<Button size="icon-sm" variant="ghost" aria-label={t.button_open_file} title={t.button_open_file} icon={<FileUp />} onClick={async () => load((await pick())[0])} />}
          footer={!input && <span className="flex flex-wrap items-center gap-x-4 gap-y-1">{t.samples_title}: {([['sample_docs', SAMPLE_DOCS], ['sample_messy', SAMPLE_MESSY], ['sample_attack', SAMPLE_ATTACK]] as const).map(([k, v]) => <button key={k} type="button" onClick={() => start(v)} className="ui-focus text-acc-text font-medium cursor-pointer hover:underline underline-offset-4">{t[k]}</button>)}</span>}
        />

        <Pane
          title={<Segmented label={t.ui.result} value={view} onChange={setView} options={[{ value: 'code', label: 'HTML' }, { value: 'markdown', label: 'Markdown' }, { value: 'preview', label: t.tab_preview }, { value: 'report', label: removed ? `${t.tab_report} (${removed})` : t.tab_report }]} />}
          bodyClass="min-h-[42vh] lg:h-[60vh] overflow-auto"
          footer={result && <span className="flex flex-wrap gap-x-5 gap-y-1 tabular-nums"><span>{formatBytes(result.bytesIn)} → <b className="font-semibold text-ui-text">{formatBytes(result.bytesOut)}</b></span><span>{result.elementsOut} {t.stat_elements}</span>{danger > 0 && <span className="text-ui-danger">{danger} {t.stat_dangerous}</span>}</span>}
        >
          {!result ? <Empty title={t.outputHint} className="h-full" />
            : view === 'preview' ? <iframe title={t.previewTitle} sandbox="" srcDoc={`<!doctype html><meta charset="utf-8"><style>body{font:16px/1.6 system-ui;margin:24px;color:#1d1d1f;background:#fff;overflow-wrap:anywhere}img{max-width:100%}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px 10px}${preset === 'text' ? 'body{white-space:pre-wrap}' : ''}</style>${preset === 'text' ? result.html.replace(/&/g, '&amp;').replace(/</g, '&lt;') : result.html}`} className="block w-full h-full min-h-[42vh] bg-white" />
            : view === 'report' ? (
              result.removals.length === 0 ? <Empty title={t.report_empty} className="h-full" /> : (
                <ul className="divide-y divide-ui-border">
                  {danger > 0 && <li className="flex items-center gap-2.5 px-5 py-3 text-sm text-ui-danger bg-ui-danger/12"><ShieldAlert className="w-4 h-4 shrink-0" />{(danger === 1 ? t.report_dangerous_one : t.report_dangerous).replace('{0}', String(danger))}</li>}
                  {result.removals.map(r => (
                    <li key={r.id} className="flex items-center gap-3 px-5 py-3">
                      <span className="flex-1 min-w-0">
                        <span className={cx('block text-sm font-mono truncate', r.dangerous && 'text-ui-danger')}>{r.kind === 'attribute' ? `${r.attr}="…"` : r.kind === 'comment' ? '<!-- -->' : `<${r.tag}>`}{r.count > 1 && ` × ${r.count}`}</span>
                        <span className="block text-xs text-ui-subtle truncate">{t[`reason_${r.reason}`]}{r.sample && `: ${r.sample}`}</span>
                      </span>
                      <Chip active={kept.has(r.id)} title={kept.has(r.id) ? t.report_remove_again : t.report_keep_it} onClick={() => setKept(s => { const n = new Set(s); if (!n.delete(r.id)) n.add(r.id); return n; })}>{kept.has(r.id) ? t.report_kept : t.report_keep}</Chip>
                    </li>
                  ))}
                </ul>
              )
            )
            : out ? <Code code={out} lang={view === 'markdown' ? 'markdown' : 'markup'} className="px-5 py-4" /> : <Empty title={t.output_empty} className="h-full" />}
        </Pane>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <CopyButton text={out} disabled={!out} label={`${t.button_copy} ${view === 'markdown' ? 'Markdown' : preset === 'text' ? ui.text : 'HTML'}`} copiedLabel={t.button_copied} />
        <Button disabled={!out} onClick={() => downloadBlob(new Blob([out], { type: 'text/plain;charset=utf-8' }), `${name || 'clean'}.${ext}`)}>{t.button_download} .{ext}</Button>
        <Segmented label={ui.format} className="ms-auto max-sm:ms-0" value={format} onChange={setFormat} options={[{ value: 'pretty', label: t.format_pretty }, { value: 'minified', label: t.format_min }, { value: 'raw', label: t.format_raw }]} />
      </div>

      {preset !== 'text' && (
        <div className="flex flex-wrap gap-2">
          <Chip active={drops('a')} onClick={() => toggleTags(['a'], !drops('a'))}>{t.dropLinks}</Chip>
          <Chip active={drops('img')} onClick={() => toggleTags(['img', 'picture', 'source'], !drops('img'))}>{t.dropImages}</Chip>
          <Chip active={drops('table')} onClick={() => toggleTags(['table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'caption', 'colgroup', 'col'], !drops('table'))}>{t.dropTables}</Chip>
          <Chip active={policy.keepInlineStyle} onClick={() => change({ keepInlineStyle: !policy.keepInlineStyle })}>{t.policy_keep_style}</Chip>
        </div>
      )}

      <Disclosure title={t.advanced}>
        <div className="divide-y divide-ui-border">
          <Row stack label={t.policy_allowed_tags}><Tokens label={t.policy_add_tag} values={policy.allowedTags} onChange={allowedTags => change({ allowedTags })} placeholder={t.policy_add_tag} empty={t.policy_no_tags} /></Row>
          <Row stack label={t.policy_allowed_attrs}><Tokens label={t.policy_add_attr} values={policy.allowedAttrs} onChange={allowedAttrs => change({ allowedAttrs })} placeholder={t.policy_add_attr} empty={t.policy_no_attrs} /></Row>
          <Row stack label={t.policy_strip_tags} hint={t.policy_strip_hint}><Tokens label={t.policy_strip_tags} values={policy.stripWithContents} onChange={stripWithContents => change({ stripWithContents })} placeholder={t.policy_add_tag} empty={t.policy_no_strip} /></Row>
          <Row stack label={t.policy_unknown}><Segmented label={t.policy_unknown} value={policy.unknownTags} onChange={unknownTags => change({ unknownTags })} options={[{ value: 'unwrap', label: t.policy_unwrap }, { value: 'drop', label: t.policy_drop }]} /></Row>
          <Row stack label={t.policy_schemes} hint={t.policy_schemes_hint}><div className="flex flex-wrap gap-1.5">{SCHEMES.map(([id, l]) => <Chip key={id} active={policy.allowedSchemes.includes(id)} onClick={() => change({ allowedSchemes: policy.allowedSchemes.includes(id) ? policy.allowedSchemes.filter(s => s !== id) : [...policy.allowedSchemes, id] })}>{l}</Chip>)}</div></Row>
          <div className="grid md:grid-cols-2 md:gap-x-6">{flags.map(([k, l]) => <Row key={k} label={<span className="text-sm">{t[l]}</span>}><Switch label={t[l]} checked={!!policy[k]} onChange={v => change({ [k]: v })} /></Row>)}</div>
        </div>
      </Disclosure>

      {out && <NextSteps t={t} lang={lang} from="html-sanitizer" steps={[['markdown-live', 'openMarkdown'], ['diffsnap', 'nextDiff'], ['base64-bolt', 'nextBase64']]} getResult={async () => ({ blob: new Blob([out], { type: 'text/plain' }), name: `${name || 'clean'}.${ext}` })} />}
    </div>
  );
}
