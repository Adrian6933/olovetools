import { memo, useEffect, useRef, useState } from 'react';
import type { ToolProps } from '../../../sites/props';
import { Rows, cx } from '../../../components/ui';
import { shown } from '../lib/edit';
import { cueText, parseTime, type Cue } from '../lib/model';
import type { QcIssue } from '../lib/qc';
import type { Deck } from '../lib/useDeck';

export const ROW = 84;
const stamp = (ms: number) => { const s = Math.max(0, ms) / 1000, h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${(s % 60).toFixed(2).padStart(5, '0')}`; };
function Time({ label, ms, onChange }: { label: string; ms: number; onChange: (ms: number) => void }) { const [draft, setDraft] = useState<string | null>(null), end = () => { if (draft !== null) { const v = parseTime(draft); if (Number.isFinite(v)) onChange(v); } setDraft(null); }; return <input aria-label={label} inputMode="decimal" value={draft ?? stamp(ms)} onChange={e => setDraft(e.target.value)} onBlur={end} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); const by = e.key === 'ArrowUp' ? 100 : e.key === 'ArrowDown' ? -100 : 0; if (by && draft === null) { e.preventDefault(); onChange(Math.max(0, ms + by)); } }} className="ui-focus w-full bg-transparent rounded px-1 text-[13px] tabular-nums hover:bg-ui-fill" />; }

interface RowProps { t: ToolProps['t']; c: Cue; n: number; on: boolean; live: boolean; issue: string | null; onPick: (uid: number, seek?: boolean) => void; onEdit: (uid: number, p: Partial<Cue>) => void; onEnter: (uid: number) => void }
const Line = memo(function Line({ t, c, n, on, live, issue, onPick, onEdit, onEnter }: RowProps) {
  return (
    <div data-cue={c.uid} onPointerDown={() => onPick(c.uid)} className={cx('flex gap-3 px-3 py-2 border-b border-ui-border', on ? 'bg-acc/12' : live && 'bg-ui-fill/70')} style={{ height: ROW }}>
      <button type="button" onClick={() => onPick(c.uid, true)} aria-label={`${t.goTo} ${n}`} className={cx('ui-focus w-9 shrink-0 rounded-ui-sm text-[13px] tabular-nums cursor-pointer hover:bg-ui-fill', live ? 'text-acc-text font-semibold' : 'text-ui-subtle')}>{n}</button>
      <div className="w-19 shrink-0 self-center text-ui-muted"><Time label={t.start} ms={c.start} onChange={start => onEdit(c.uid, { start, end: Math.max(c.end, start + 200) })} /><Time label={t.end} ms={c.end} onChange={end => onEdit(c.uid, { end: Math.max(c.start + 100, end) })} /></div>
      <div className="flex-1 min-w-0 relative"><textarea rows={2} spellCheck value={cueText(c)} aria-label={`${t.line} ${n}`} onFocus={() => onPick(c.uid)} onChange={e => onEdit(c.uid, { lines: e.target.value.split('\n') })} onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); onEnter(c.uid); } }} className="ui-focus w-full h-full resize-none bg-transparent rounded-ui-sm px-2 py-1 text-[16px] leading-snug" />{issue && <span title={issue} className="absolute end-1 bottom-0 max-w-full truncate rounded-full bg-ui-raised px-2 text-[12px] text-ui-warning pointer-events-none">{issue}</span>}</div>
    </div>
  );
});
/** All the subtitles, one under the other. */
export default function Lines({ t, cues, pick, deck, issues, say, onPick, onEdit, onEnter }: { t: ToolProps['t']; cues: Cue[]; pick: number | null; deck: Deck; issues: Map<number, QcIssue[]>; say: (i: QcIssue) => string; onPick: RowProps['onPick']; onEdit: RowProps['onEdit']; onEnter: RowProps['onEnter'] }) {
  const box = useRef<HTMLDivElement>(null), [live, setLive] = useState<number | null>(null);
  useEffect(() => { let was: number | null = null; return deck.watch(ms => { const uid = shown(cues, ms)[0]?.uid ?? null; if (uid !== was) { was = uid; setLive(uid); } }); }, [deck, cues]);
  const show = (uid: number | null) => { const i = cues.findIndex(c => c.uid === uid), b = box.current?.firstElementChild as HTMLElement | null; if (i < 0 || !b) return; const y = i * ROW; if (y < b.scrollTop || y + ROW > b.scrollTop + b.clientHeight) b.scrollTo({ top: Math.max(0, y - b.clientHeight / 3), behavior: 'smooth' }); };
  useEffect(() => { if (deck.playing) show(live); }, [live, deck.playing]); useEffect(() => { if (!deck.playing) show(pick); }, [pick]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={box} className="h-full"><Rows count={cues.length} height={ROW} label={t.lines} role="group">{i => { const c = cues[i], bad = issues.get(c.uid)?.[0]; return <Line key={c.uid} t={t} c={c} n={i + 1} on={c.uid === pick} live={c.uid === live} issue={bad ? say(bad) : null} onPick={onPick} onEdit={onEdit} onEnter={onEnter} />; }}</Rows></div>;
}
