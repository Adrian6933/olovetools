import type { ToolProps } from '../../../sites/props';
import { cx } from '../../../components/ui';
import { live } from '../lib/css';
import { IDEAS, type Idea } from '../lib/ideas';
import { boxed, inside } from './Element';
import { BACKS } from './Stage';

/** Finished designs, drawn with their own CSS. */
export default function Ideas({ t, on, words, onPick }: { t: ToolProps['t']; on: string | null; words: { title: string; label: string }; onPick: (i: Idea) => void }) {
  return (
    <div role="group" aria-label={t.ideas} className="flex lg:grid lg:grid-cols-2 gap-2.5 overflow-x-auto lg:overflow-visible -mx-4 px-4 py-1 lg:m-0 lg:p-0 [scrollbar-width:none]">
      <style>{IDEAS.map(i => live(i.design, `cssd-${i.id}`, true)).join('')}</style>
      {IDEAS.map(i => { const k = i.design.subject === 'button' ? 0.5 : i.design.subject === 'text' ? 0.27 : i.design.subject === 'card' ? 0.23 : 0.2; return <button key={i.id} type="button" aria-pressed={on === i.id} onClick={() => onPick(i)} className="ui-focus group shrink-0 w-24 lg:w-auto cursor-pointer rounded-ui text-start"><span className={cx('relative block h-18 rounded-ui overflow-hidden transition-shadow', i.back === 'auto' && 'bg-ui-surface', on === i.id ? 'ring-2 ring-[var(--ui-accent)] ring-offset-2 ring-offset-ui-bg' : 'ring-1 ring-ui-border')} style={i.back === 'auto' ? undefined : { background: BACKS[i.back] }}><span aria-hidden="true" className="absolute left-1/2 top-1/2 pointer-events-none"><span className="block w-max" style={{ transform: `translate(-50%, -50%) scale(${k})` }}><span className={`block cssd-${i.id}`} style={boxed(i.design)} dangerouslySetInnerHTML={{ __html: inside(i.design, words, null) }} /></span></span></span><span className="block truncate mt-1 px-0.5 text-[12px] text-ui-muted group-hover:text-ui-text">{i.name}</span></button>; })}
    </div>
  );
}
