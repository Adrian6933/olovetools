import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Chip, CopyButton, Menu, MenuItem, NextSteps, NumberInput, Pane, Row, Segmented, Select, Switch, TextInput, Toaster, copyText, cx, downloadBlob, toast, useHashMode, usePersisted, useShortcuts } from '../../components/ui';
import { CLASSIC_OPENING, SCRIPT_META } from './lib/corpora';
import { countWords, generateWithBlocks, randomSeed } from './lib/generate';
import { FIELDS, PEOPLE_LANGS, people, peopleText, type FieldId } from './lib/people';
import { DEFAULTS, MAX_COUNT, SCRIPTS, UNITS, type Format, type Options, type Script, type Unit } from './types';

const PRESETS: Array<[string, Unit, number]> = [['p1', 'paragraphs', 1], ['p3', 'paragraphs', 3], ['p5', 'paragraphs', 5], ['w50', 'words', 50], ['w100', 'words', 100], ['c160', 'characters', 160], ['c280', 'characters', 280]];
type Face = 'serif' | 'sans' | 'mono';
const FACES: Record<Face, string> = { serif: '"New York","Iowan Old Style","Source Serif 4",Georgia,serif', sans: 'var(--ff-inter),system-ui,sans-serif', mono: 'ui-monospace,"SF Mono",Menlo,monospace' };
const NAMES: Record<string, string> = { en: 'English', es: 'Español', fr: 'Français', de: 'Deutsch', pt: 'Português', ru: 'Русский', hi: 'हिन्दी', ja: '日本語', zh: '中文' };

function TextMode({ lang, t }: ToolProps) {
  const ui = t.ui;
  const [o, setO] = usePersisted<Options>('lorem:o', DEFAULTS, v => UNITS.includes((v as Options).unit));
  const [auto, setAuto] = useState(DEFAULTS.seed || 'olove');
  const [face, setFace] = usePersisted<Face>('lorem:face', 'serif');
  const [size, setSize] = usePersisted('lorem:size', 18);
  const set = (p: Partial<Options>) => setO(x => ({ ...x, ...p, count: Math.min(MAX_COUNT[p.unit ?? x.unit], p.count ?? x.count) }));
  const renew = useCallback(() => setAuto(randomSeed()), []);
  useEffect(renew, [renew]);
  useShortcuts({ space: renew, 'mod+enter': renew }, ['mod+enter']);

  const real = { ...o, seed: o.seed || auto };
  const { blocks } = useMemo(() => generateWithBlocks({ ...real, format: 'text' }), [o, auto]); // eslint-disable-line react-hooks/exhaustive-deps
  const as = (format: Format) => generateWithBlocks({ ...real, format }).text;
  const text = useMemo(() => as('text'), [o, auto]); // eslint-disable-line react-hooks/exhaustive-deps
  const meta = SCRIPT_META[o.script];
  const paras = blocks.filter(b => b.kind === 'p').length;
  const copy = async (f: Format) => ((await copyText(as(f))) ? toast.success(t.message_copied) : toast.error(ui.failed));
  const quick = (id: string) => t.presets?.[id];

  return (
    <div className="space-y-6">
      {/* One sentence instead of a form: "5 paragraphs of Lorem ipsum" */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3 text-xl sm:text-2xl tracking-tight">
        <NumberInput label={t.label_count} min={1} max={MAX_COUNT[o.unit]} value={o.count} onChange={count => set({ count })} className="w-28! text-xl [&_input]:text-xl! [&_input]:min-h-12!" />
        <Select label={t.label_unit_type} value={o.unit} onChange={unit => set({ unit, count: unit === 'paragraphs' ? 5 : unit === 'sentences' ? 8 : unit === 'words' ? 100 : 280 })} options={UNITS.map(u => ({ value: u, label: t[`unit_${u}`] }))} className="[&_select]:text-xl! [&_select]:min-h-12! [&_select]:pe-9!" />
        <Select label={t.label_script} value={o.script} onChange={script => set({ script })} options={SCRIPTS.map(s => ({ value: s, label: SCRIPT_META[s].label }))} className="[&_select]:text-xl! [&_select]:min-h-12! [&_select]:pe-9!" />
        <span className="flex gap-2 ms-auto max-sm:ms-0">
          <Button icon={<RefreshCw />} onClick={renew}>{t.newText}</Button>
          <CopyButton text={text} label={t.button_copy} copiedLabel={t.message_copied} />
        </span>
      </div>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar" role="group" aria-label={t.presetsLabel}>
        {PRESETS.filter(([id]) => quick(id)).map(([id, unit, count]) => <Chip key={id} active={o.unit === unit && o.count === count} onClick={() => set({ unit, count })}>{quick(id)}</Chip>)}
      </div>

      <Pane
        title={<Segmented label={ui.format} value={face} onChange={setFace} options={[{ value: 'serif', label: 'Serif' }, { value: 'sans', label: 'Sans' }, { value: 'mono', label: 'Mono' }]} />}
        actions={<>
          <Button size="icon-sm" variant="ghost" aria-label={ui.zoomOut} title={ui.zoomOut} className="max-sm:hidden" disabled={size <= 12} onClick={() => setSize(size - 2)}><span className="text-xs">A</span></Button>
          <Button size="icon-sm" variant="ghost" aria-label={ui.zoomIn} title={ui.zoomIn} className="max-sm:hidden" disabled={size >= 40} onClick={() => setSize(size + 2)}><span className="text-lg">A</span></Button>
          <Menu trigger={p => <Button {...p} size="sm" variant="ghost">{ui.export}</Button>}>
            <MenuItem hint={ui.copy} onClick={() => void copy('html')}>HTML</MenuItem>
            <MenuItem hint={ui.copy} onClick={() => void copy('markdown')}>Markdown</MenuItem>
            <MenuItem hint={ui.download} onClick={() => downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), 'lorem.txt')}>.txt</MenuItem>
            <MenuItem hint={ui.download} onClick={() => downloadBlob(new Blob([as('html')], { type: 'text/html;charset=utf-8' }), 'lorem.html')}>.html</MenuItem>
            <MenuItem hint={ui.download} onClick={() => downloadBlob(new Blob([as('markdown')], { type: 'text/markdown;charset=utf-8' }), 'lorem.md')}>.md</MenuItem>
          </Menu>
        </>}
        footer={<span className="tabular-nums">{t.statsLine.replace('{w}', countWords(text, o.script).toLocaleString(lang)).replace('{c}', text.length.toLocaleString(lang)).replace('{p}', String(paras)).replace(/ · /g, ', ')}</span>}
        bodyClass="max-h-[62vh] overflow-auto"
      >
        <article dir={meta.rtl ? 'rtl' : 'ltr'} className="mx-auto max-w-[68ch] px-6 sm:px-10 py-9 space-y-[1.1em] leading-[1.65] selection:bg-acc selection:text-acc-ink" style={{ fontFamily: FACES[face], fontSize: size }}>
          {blocks.map((b, i) => b.kind === 'ul' ? <ul key={i} className="list-disc ps-6 space-y-1">{b.items?.map((x, j) => <li key={j}>{x}</li>)}</ul> : b.kind === 'p' ? <p key={i}>{b.text}</p> : <h3 key={i} className={cx('font-semibold leading-tight tracking-tight', b.kind === 'h2' ? 'text-[1.6em]' : 'text-[1.25em]')}>{b.text}</h3>)}
        </article>
      </Pane>

      <div className="rounded-ui-xl bg-ui-surface shadow-ui-card grid md:grid-cols-3 md:divide-x max-md:divide-y divide-ui-border">
        <Row label={t.label_start_lorem}><Switch label={t.label_start_lorem} checked={o.startClassic && o.script === 'latin'} disabled={o.script !== 'latin'} onChange={startClassic => set({ startClassic })} /></Row>
        <Row label={t.label_rich}><Switch label={t.label_rich} checked={o.richStructure} onChange={richStructure => set({ richStructure })} /></Row>
        <Row label={t.label_seed}><TextInput aria-label={t.label_seed} value={o.seed} onChange={e => set({ seed: e.target.value })} placeholder={t.seedPlaceholder} className="w-36" /></Row>
      </div>
      <figure className="rounded-ui-xl bg-ui-surface shadow-ui-card p-6 sm:p-8 space-y-4">
        <figcaption className="text-[15px] font-medium">{t.whatQuoteLabel}</figcaption>
        <blockquote lang="la" className="text-ui-muted leading-relaxed" style={{ fontFamily: FACES.serif }}>{CLASSIC_OPENING}</blockquote>
        <CopyButton text={CLASSIC_OPENING} size="sm" variant="secondary" label={t.copyStandard} copiedLabel={t.message_copied} />
      </figure>
      <NextSteps t={t} lang={lang} from="lorem-flow" steps={[['wordflow', 'nextWordflow'], ['markdown-live', 'nextMarkdown'], ['tts-bolt', 'nextTts']]} getResult={async () => ({ blob: new Blob([text], { type: 'text/plain' }), name: 'lorem.txt' })} />
    </div>
  );
}

function DataMode({ lang, t }: ToolProps) {
  const ui = t.ui;
  const [loc, setLoc] = usePersisted<string>('lorem:loc', PEOPLE_LANGS.includes(lang) ? lang : 'en');
  const [rows, setRows] = usePersisted('lorem:rows', 20);
  const [fields, setFields] = usePersisted<FieldId[]>('lorem:fields', ['name', 'email', 'phone', 'city'], v => Array.isArray(v));
  const [as, setAs] = usePersisted<'csv' | 'json' | 'sql'>('lorem:as', 'csv');
  const [seed, setSeed] = useState('olove');
  const renew = useCallback(() => setSeed(randomSeed()), []);
  useShortcuts({ space: renew });
  const data = useMemo(() => people(loc, rows, fields, seed), [loc, rows, fields, seed]);
  const text = useMemo(() => peopleText(data, as), [data, as]);
  const toggle = (f: FieldId) => setFields(x => (x.includes(f) ? (x.length > 1 ? x.filter(y => y !== f) : x) : FIELDS.filter(y => x.includes(y) || y === f)));
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <NumberInput label={t.dataRows} min={1} max={5000} value={rows} onChange={setRows} className="w-28!" unit={t.dataRows} />
        <Select label={t.label_script} value={loc} onChange={setLoc} options={PEOPLE_LANGS.map(v => ({ value: v, label: NAMES[v] }))} />
        <Segmented label={ui.format} value={as} onChange={setAs} options={[{ value: 'csv', label: 'CSV' }, { value: 'json', label: 'JSON' }, { value: 'sql', label: 'SQL' }]} />
        <span className="flex flex-wrap gap-2 ms-auto max-sm:ms-0">
          <Button icon={<RefreshCw />} onClick={renew}>{t.newData}</Button>
          <CopyButton text={peopleText(data, 'tsv')} variant="secondary" label={t.dataSheet} copiedLabel={t.message_copied} />
          <CopyButton text={text} label={`${ui.copy} ${as.toUpperCase()}`} copiedLabel={t.message_copied} />
          <Button variant="secondary" onClick={() => downloadBlob(new Blob([as === 'csv' ? '\ufeff' : '', text], { type: 'text/plain;charset=utf-8' }), `people.${as}`)}>{ui.download}</Button>
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">{FIELDS.map(f => <Chip key={f} active={fields.includes(f)} onClick={() => toggle(f)}>{t[`data_${f}`]}</Chip>)}</div>
      <div className="rounded-ui-xl bg-ui-surface shadow-ui-card overflow-auto max-h-[62vh]">
        <table className="w-full text-[15px] tabular-nums">
          <thead className="sticky top-0 bg-ui-surface"><tr className="border-b border-ui-border">{fields.map(f => <th key={f} scope="col" className="text-start text-[13px] font-medium text-ui-muted px-5 py-3 whitespace-nowrap">{t[`data_${f}`]}</th>)}</tr></thead>
          <tbody className="divide-y divide-ui-border">{data.slice(0, 200).map((r, i) => <tr key={i}>{fields.map(f => <td key={f} className="px-5 py-3 whitespace-nowrap">{f === 'amount' ? Number(r[f]).toLocaleString(loc, { minimumFractionDigits: 2 }) : r[f]}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <p className="text-[13px] text-ui-subtle">{t.dataNote}</p>
    </div>
  );
}

export default function LoremFlow(props: ToolProps) {
  const [mode] = useHashMode(['text', 'data'] as const, 'text');
  return <><Toaster closeLabel={props.t.ui.close} />{mode === 'data' ? <DataMode {...props} /> : <TextMode {...props} />}</>;
}
