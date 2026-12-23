import React from 'react';
import type { ToolProps } from '../../../sites/props';
import { Code, CopyButton } from '../../../components/ui';
import type { Keys, Press } from '../lib/useKeys';

const MODS = ['ctrl', 'alt', 'shift', 'meta'] as const, isMod = (p: Press) => /^(Shift|Control|Alt|Meta)/.test(p.code), quote = (s: string) => JSON.stringify(s).replace(/^"|"$/g, "'").replace(/\\"/g, '"');
const snippet = (p: Press) => `addEventListener('keydown', e => {\n  if (${[...(isMod(p) ? [] : MODS.filter(m => p[m]).map(m => `e.${m}Key`)), `e.code === ${quote(p.code)}`].join(' && ')}) {\n    e.preventDefault();\n  }\n});`;
export const chord = (p: Press) => [...(isMod(p) ? [] : MODS.filter(m => p[m]).map(m => ({ ctrl: 'Ctrl', alt: 'Alt', shift: 'Shift', meta: 'Meta' })[m])), p.key === ' ' ? 'Space' : p.key.length === 1 ? p.key.toUpperCase() : p.key].join('+');
export function Codes({ keys, t }: { keys: Keys; t: ToolProps['t'] }) {
  const p = keys.last; if (!p) return <div className="rounded-ui-xl bg-ui-surface shadow-ui-card min-h-80 grid place-content-center text-center p-8"><p className="text-3xl sm:text-4xl font-semibold tracking-tight">{t.pressAny}</p><p className="text-ui-muted mt-2">{t.pressHint}</p></div>;
  const rows: Array<[string, string]> = [['e.key', p.key === ' ' ? '" "' : p.key], ['e.code', p.code], ['e.keyCode', String(p.keyCode)], ['e.location', `${p.location} (${t[`loc_${p.location}`] ?? ''})`]];
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_22rem] gap-5 items-start">
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-6 sm:p-8"><p className="text-5xl sm:text-7xl font-semibold tracking-tight break-all min-h-24" role="status">{chord(p)}</p><dl className="mt-4">{rows.map(([k, v]) => <div key={k} className="flex items-center gap-4 border-t border-ui-border py-2"><dt className="w-28 shrink-0 font-mono text-[13px] text-ui-muted">{k}</dt><dd className="font-mono text-[15px] flex-1 min-w-0 break-all">{v}</dd><CopyButton size="icon-sm" variant="ghost" text={k === 'e.location' ? String(p.location) : k === 'e.key' ? p.key : v} /></div>)}</dl><div className="relative mt-5 rounded-ui-lg bg-ui-fill p-4"><Code lang="javascript" code={snippet(p)} /><CopyButton size="sm" variant="secondary" className="mt-3" text={snippet(p)} label={t.ui.copy} /></div></section>
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5"><h2 className="text-sm font-medium text-ui-muted mb-2">{t.before}</h2><ol className="max-h-[28rem] overflow-auto">{keys.past.map(x => <li key={x.id} className="flex items-baseline gap-3 py-1.5 border-t border-ui-border first:border-0"><span className="font-medium flex-1 truncate">{chord(x)}</span><code className="text-xs text-ui-muted">{x.code}</code><code className="text-xs text-ui-subtle w-8 text-end">{x.keyCode}</code></li>)}</ol></section>
    </div>
  );
}
