import { ChevronDown, FolderOpen, Plus, X } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Popover, Switch, TextInput, cx } from '../../../components/ui';
import type { Card } from '../lib/boards';
import type { Desk } from '../lib/desk';

interface Props { t: ToolProps['t']; lang: string; desk: Desk; list: Card[]; now: string; onOpen: (id: string) => void; onNew: () => void; onName: (name: string) => void; onDrop: (id: string) => void; onFile: () => void }

/** The boards kept in this browser. */
export function Boards({ t, lang, desk, list, now, onOpen, onNew, onName, onDrop, onFile }: Props) {
  const name = list.find(b => b.id === now)?.name ?? '', day = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short' });
  return (
    <Popover label={t.boards} align="start" className="w-80" trigger={p => <Button variant="ghost" className="max-w-28 max-sm:px-3 sm:max-w-72" {...p}><span className="truncate">{name || t.untitled}</span><ChevronDown className="size-4 shrink-0" /></Button>}>
      {close => (
        <div className="space-y-3">
          <TextInput aria-label={t.boardName} placeholder={t.untitled} value={name} onChange={e => onName(e.target.value)} onKeyDown={e => e.key === 'Enter' && close()} />
          <ul className="max-h-60 space-y-1 overflow-y-auto">
            {[...list].sort((a, b) => b.at - a.at).map(b => (
              <li key={b.id} className={cx('flex items-center rounded-ui', b.id === now ? 'bg-acc/20' : 'hover:bg-ui-fill')}>
                <button type="button" aria-current={b.id === now} onClick={() => { onOpen(b.id); close(); }} className="ui-focus flex min-w-0 flex-1 items-baseline gap-2 rounded-ui px-3 py-2.5 text-start text-[15px] cursor-pointer"><span className="min-w-0 flex-1 truncate">{b.name || t.untitled}</span><span suppressHydrationWarning className="text-[13px] text-ui-muted">{day.format(b.at)}</span></button>
                <Button size="icon" variant="ghost" className="size-9" aria-label={`${t.ui.remove} ${b.name || t.untitled}`} icon={<X />} onClick={() => onDrop(b.id)} />
              </li>
            ))}
          </ul>
          <div className="grid grid-cols-2 gap-2"><Button icon={<Plus />} onClick={() => { onNew(); close(); }}>{t.newBoard}</Button><Button icon={<FolderOpen />} onClick={() => { onFile(); close(); }}>{t.openFile}</Button></div>
          <label className="flex items-center justify-between border-t border-ui-border pt-3 text-[15px]">{t.handLetters}<Switch label={t.handLetters} checked={desk.doc.hand} onChange={h => desk.setHand(h)} /></label>
        </div>
      )}
    </Popover>
  );
}
