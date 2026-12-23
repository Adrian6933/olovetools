import React, { useMemo, useState } from 'react';
import { FolderOpen } from 'lucide-react';
import { Button, CopyButton, Segmented, cx, useFilePicker } from '../../../components/ui';
import type { ToolProps } from '../../../sites/props';
import { decodeBytes, encodeText, hexDump } from '../lib/encodings';
import { CODES, looksLike, read, type Code } from '../lib/translate';
import { MAX_DUMP_BYTES } from '../types';

export function Text({ lang, t }: ToolProps) {
  const [text, setText] = useState(''), [code, setCode] = useState<Code>('bin'), [draft, setDraft] = useState<string | null>(null), [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null), pick = useFilePicker('*/*', false);
  const coded = draft ?? CODES[code].write(encodeText(text, 'utf-8')), wrong = draft !== null && !!draft.trim() && read(draft, code) === null, guess = useMemo(() => looksLike(text), [text]), letters = [...text].slice(0, 60);
  const fromCode = (v: string, c = code) => { setDraft(v); const b = read(v, c); if (b) setText(decodeBytes(b, 'utf-8')); }, box = 'w-full flex-1 min-h-44 sm:min-h-56 resize-none bg-transparent outline-none leading-relaxed placeholder:text-ui-muted', card = 'rounded-ui-xl bg-ui-surface shadow-ui-card p-5 sm:p-6 flex flex-col focus-within:outline-2 focus-within:outline-acc';
  const open = async (f?: File) => { if (f) setFile({ name: f.name, size: f.size, bytes: new Uint8Array(await f.slice(0, MAX_DUMP_BYTES).arrayBuffer()) }); };
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className={card}><div className="flex items-center justify-between min-h-11 mb-2"><h2 className="font-semibold text-lg">{t.text}</h2><CopyButton size="sm" variant="ghost" disabled={!text} text={text} label={t.ui.copy} /></div><textarea value={text} onChange={e => { setText(e.target.value); setDraft(null); }} aria-label={t.text} placeholder={t.textHint} className={cx(box, 'text-xl')} />{guess && draft === null && <Button variant="primary" className="self-start" onClick={() => { const v = text; setCode(guess); fromCode(v, guess); }}>{t.looksCode}</Button>}</section>
        <section className={card}><div className="flex flex-wrap items-center justify-between gap-2 min-h-11 mb-2"><Segmented label={t.code} value={code} onChange={c => { setCode(c); setDraft(null); }} options={[{ value: 'bin', label: t.b_bin }, { value: 'hex', label: 'Hex' }, { value: 'dec', label: t.b_dec }, { value: 'oct', label: t.b_oct }]} /><CopyButton size="sm" variant="ghost" disabled={!coded} text={coded} label={t.ui.copy} /></div><textarea value={coded} onChange={e => fromCode(e.target.value)} aria-label={t.code} aria-invalid={wrong} placeholder={t.codeHint} spellCheck={false} autoCapitalize="none" className={cx(box, 'text-lg tabular-nums')} />{wrong && <p role="alert" className="text-ui-danger">{t.badCode}</p>}</section>
      </div>
      {letters.length > 0 && !guess && <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5 sm:p-6"><h2 className="font-semibold text-lg mb-3">{t.letters}</h2><ul className="flex flex-wrap gap-2">{letters.map((c, i) => { const b = encodeText(c, 'utf-8'); return <li key={i} className="rounded-ui bg-ui-fill px-3 py-2 text-center"><b className="block text-2xl font-semibold leading-tight">{c === ' ' ? '␣' : c === '\n' ? '↵' : c}</b><span className="text-[12px] text-ui-muted tabular-nums">{CODES[code].write(b)}</span></li>; })}</ul></section>}
      <section className="flex flex-wrap items-center gap-4 px-1"><Button variant="secondary" icon={<FolderOpen />} onClick={async () => void open((await pick())[0])}>{t.fileBytes}</Button>{file && <p className="text-ui-muted min-w-0 truncate">{file.name}, {file.size.toLocaleString(lang)} bytes</p>}</section>
      {file && <div className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5 overflow-auto max-h-[28rem]"><pre className="font-mono text-[13px] leading-6">{hexDump(file.bytes).map(r => <div key={r.offset}><span className="text-ui-muted">{r.offset}</span>{'  '}{r.hex}{'  '}<span className="text-acc-text">{r.text}</span></div>)}</pre>{file.size > MAX_DUMP_BYTES && <p className="text-ui-muted mt-2">{t.onlyFirst.replace('{n}', MAX_DUMP_BYTES.toLocaleString(lang))}</p>}</div>}
    </div>
  );
}
