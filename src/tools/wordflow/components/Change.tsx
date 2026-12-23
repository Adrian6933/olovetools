import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Button, Chip, TextInput } from '../../../components/ui';
import { CASES, CLEAN, applyChange, buildFinder, findMatches, replaceAll } from '../lib/transforms';
import type { PanelProps } from '../WordFlow';

export function Change({ t, text, find, setFind, sheet, put, go }: PanelProps) {
  const [by, setBy] = useState(''), [i, setI] = useState(0), finder = useMemo(() => buildFinder(find.q, { regex: false, caseSensitive: find.strict, wholeWord: find.whole }), [find]), hits = useMemo(() => findMatches(text, finder), [text, finder]);
  const run = (change: (s: string) => string) => { const r = applyChange(text, sheet.current?.selection() ?? { start: 0, end: 0 }, change); put(r.text); if (r.at.end > r.at.start) requestAnimationFrame(() => sheet.current?.select(r.at)); };
  const step = (n: number) => { if (!hits.length) return; const k = (i + n + hits.length) % hits.length; setI(k); go(hits[k]); };
  const group = (title: string, set: Record<string, (s: string) => string>) => <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5"><h2 className="font-semibold mb-3">{title}</h2><div className="flex flex-wrap gap-2">{Object.entries(set).map(([k, f]) => <Button key={k} size="sm" variant="secondary" disabled={!text} onMouseDown={e => e.preventDefault()} onClick={() => run(f)}>{t[`do_${k}`]}</Button>)}</div></section>;
  return (
    <div className="space-y-4">
      <p className="text-ui-muted px-1">{t.changeHint}</p>{group(t.capitals, CASES)}{group(t.clean, CLEAN)}
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5 space-y-3"><h2 className="font-semibold">{t.findTitle}</h2>
        <div className="flex gap-1 items-center"><TextInput value={find.q} onChange={e => { setFind({ ...find, q: e.target.value }); setI(-1); }} onKeyDown={e => { if (e.key === 'Enter') step(e.shiftKey ? -1 : 1); }} aria-label={t.findWhat} placeholder={t.findWhat} className="flex-1 min-w-0" /><Button size="icon-sm" variant="ghost" icon={<ChevronUp />} aria-label={t.prev} onClick={() => step(-1)} /><Button size="icon-sm" variant="ghost" icon={<ChevronDown />} aria-label={t.nextOne} onClick={() => step(1)} /></div>
        <TextInput value={by} onChange={e => setBy(e.target.value)} aria-label={t.replaceBy} placeholder={t.replaceBy} />
        <div className="flex flex-wrap gap-2"><Chip active={find.strict} onClick={() => setFind({ ...find, strict: !find.strict })}>{t.strict}</Chip><Chip active={find.whole} onClick={() => setFind({ ...find, whole: !find.whole })}>{t.whole}</Chip></div>
        <div className="flex items-center gap-3"><Button variant="primary" disabled={!hits.length} onClick={() => put(replaceAll(text, finder, by, false))}>{t.replaceAll}</Button>{find.q && <span role="status" className="text-ui-muted">{t.found.replace('{n}', String(hits.length))}</span>}</div>
      </section>
    </div>
  );
}
