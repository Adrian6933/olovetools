import React, { useState } from 'react';
import type { ToolProps } from '../../../sites/props';
import { CopyButton, Segmented, TextArea } from '../../../components/ui';
import { decodeDeep, encode, type EncodeProfile } from '../lib/codec';

const KINDS = { value: 'strict', link: 'uri', form: 'form' } as const satisfies Record<string, EncodeProfile>;
type Kind = keyof typeof KINDS;
export function Encode({ t }: ToolProps) {
  const [kind, setKind] = useState<Kind>('value'), [s, setS] = useState<{ text: string; side: 'plain' | 'coded' }>({ text: '', side: 'plain' });
  const code = (v: string) => v.split('\n').map(l => encode(l, { profile: KINDS[kind] }).value).join('\n'), open = s.side === 'coded' ? s.text.split('\n').map(l => decodeDeep(l, { plusAsSpace: kind === 'form' || (/\+/.test(l) && !/\s/.test(l) && /%[0-9a-f]{2}/i.test(l) && kind !== 'link') })) : [], plain = s.side === 'plain' ? s.text : open.map(o => o.value).join('\n'), coded = s.side === 'coded' ? s.text : code(s.text), rounds = Math.max(0, ...open.map(o => o.rounds)), broken = open.flatMap(o => o.issues).length;
  const pane = (side: 'plain' | 'coded', title: string, hint: string, value: string) => <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5"><div className="flex items-center justify-between gap-3 mb-3 min-h-11"><h2 className="font-semibold">{title}</h2>{value && <CopyButton size="sm" variant="secondary" text={value} label={t.ui.copy} />}</div><TextArea aria-label={title} value={value} onChange={e => setS({ text: e.target.value, side })} rows={9} placeholder={hint} spellCheck={false} dir="auto" className="break-all text-[16px]" /></section>;
  return (
    <div className="space-y-5">
      <div className="flex flex-col items-center gap-2"><Segmented label={t.whatIs} value={kind} onChange={setKind} options={(['value', 'link', 'form'] as const).map(value => ({ value, label: t[`k_${value}`] }))} /><p className="text-[15px] text-ui-muted text-center">{t[`kh_${kind}`]}</p></div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">{pane('plain', t.plain, t.plainHint, plain)}{pane('coded', t.coded, 'caf%C3%A9%20con%20leche', coded)}</div>
      <p role="status" className="min-h-6 text-center text-[15px] text-ui-muted">{broken > 0 ? <span className="text-ui-danger">{t.broken}</span> : rounds > 1 ? t.rounds.replace('{n}', String(rounds)) : ''}</p>
    </div>
  );
}
