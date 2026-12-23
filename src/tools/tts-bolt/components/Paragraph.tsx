import { memo } from 'react';
import { Pause, Play, Trash2 } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, cx } from '../../../components/ui';
import type { Part } from '../types';
import type { Now } from '../lib/usePlayer';
import { nameOf } from '../lib/voices';
import Face from './Face';

interface Props { t: ToolProps['t']; p: Part; voice: string; now: Now | null; only: boolean; first: boolean; /** The last one touched: on a phone it shows its buttons. */ open: boolean; onOpen: (id: string) => void; onText: (id: string, text: string) => void; onVoice: (id: string) => void; onKey: (e: React.KeyboardEvent<HTMLTextAreaElement>, id: string) => void; onPaste: (e: React.ClipboardEvent<HTMLTextAreaElement>, id: string) => void; onPlay: (id: string) => void; onPause: (id: string) => void; onDrop: (id: string) => void }
const FONT = '[grid-area:1/1] whitespace-pre-wrap break-words text-[18px] sm:text-[19px] leading-[1.65] py-1.5 min-w-0 w-full';
/** A paragraph of the script with the face of who says it. The word being said lights up behind the text. */
export default memo(function Paragraph({ t, p, voice, now, only, first, open, onOpen, onText, onVoice, onKey, onPaste, onPlay, onPause, onDrop }: Props) {
  const bits: React.ReactNode[] = []; let last = 0; const add = (a: number, b: number, c: string, k: string) => { if (a < last) return; bits.push(p.text.slice(last, a), <mark key={k} className={c}>{p.text.slice(a, b)}</mark>); last = b; };
  const tags = [...p.text.matchAll(/\[\d+(?:[.,]\d+)?\s?s\]/g)].map(m => [m.index, m.index + m[0].length, 'bg-ui-fill-strong text-transparent rounded-md', 't'] as const); [...tags, ...(now && now.to > now.from ? [[now.from, now.to, 'bg-acc/35 text-transparent rounded-md', 'w'] as const] : [])].sort((a, b) => a[0] - b[0]).forEach(([a, b, c, k], i) => add(a, b, c, `${k}${i}`)); bits.push(p.text.slice(last), '\u200b');
  return (
    <div className={cx('group relative flex gap-3 sm:gap-4 rounded-ui-lg px-2 sm:px-3 py-1.5 transition-colors', now && 'bg-acc/7')}>
      <button type="button" onClick={() => onVoice(p.id)} aria-label={`${t.voiceOf}: ${nameOf(voice)}`} title={nameOf(voice)} className="ui-focus self-start mt-1.5 rounded-full cursor-pointer"><Face id={voice} className="w-9 h-9 text-[15px]" /></button>
      <div className="flex-1 min-w-0">
        <div className="grid"><div aria-hidden="true" className={cx(FONT, 'text-transparent pointer-events-none')}>{bits}</div><textarea data-part={p.id} rows={1} spellCheck value={p.text} aria-label={t.paragraph} placeholder={first && only ? t.writeHere : undefined} onChange={e => onText(p.id, e.target.value)} onFocus={() => onOpen(p.id)} onKeyDown={e => onKey(e, p.id)} onPaste={e => onPaste(e, p.id)} className={cx(FONT, 'relative bg-transparent border-0 outline-none resize-none overflow-hidden px-0 placeholder:text-ui-subtle', first && only && !p.text && 'min-h-40')} /></div>
        <div className={cx('flex -ms-2 lg:absolute lg:end-1 lg:-top-3 lg:bg-ui-raised lg:rounded-full lg:shadow-ui-card lg:opacity-0 lg:pointer-events-none lg:group-hover:opacity-100 lg:group-hover:pointer-events-auto lg:group-focus-within:opacity-100 lg:group-focus-within:pointer-events-auto transition-opacity', !open && 'max-lg:hidden', !p.text.trim() && only && '!hidden')}>
          <Button size="icon" variant="ghost" icon={<Play />} aria-label={t.fromHere} title={t.fromHere} onClick={() => onPlay(p.id)} /><Button size="icon" variant="ghost" icon={<Pause />} aria-label={t.addPause} title={t.addPause} onPointerDown={e => e.preventDefault()} onClick={() => onPause(p.id)} />{!only && <Button size="icon" variant="ghost" icon={<Trash2 />} aria-label={t.dropPart} title={t.dropPart} onClick={() => onDrop(p.id)} />}
        </div>
      </div>
    </div>
  );
});
