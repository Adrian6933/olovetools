import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { ShapePanel } from '../../../components/film/ShapePanel';
import { Stage } from '../../../components/clipkit/Stage';
import { Button } from '../../../components/ui';
import type { Shape } from '../../../lib/film/types';
import { shapeOf, type Look } from '../../../lib/clips/make';
import type { ReadyEntry } from '../../../lib/clips/useClips';

interface Props { t: ToolProps['t']; lang: string; entry: ReadyEntry; look: Look; onCut: (start: number, end: number | null) => void; onShape: (s: Shape) => void; onClose: () => void }

/** One clip on its own: cutting it and choosing what is seen of it. */
export function Adjust({ t, lang, entry, look, onCut, onShape, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} aria-label={entry.clip.title} onClose={onClose} onClick={e => { if (e.target === ref.current) ref.current?.close(); }}
      className="m-auto max-h-[96dvh] w-[min(64rem,calc(100vw-1rem))] max-w-none overflow-y-auto rounded-ui-xl bg-ui-bg p-0 text-ui-text backdrop:bg-black/70">
      <div className="space-y-4 p-4 sm:p-6">
        <header className="flex items-center gap-3"><h2 className="min-w-0 flex-1 truncate text-lg font-semibold">{entry.clip.title}</h2><Button size="icon" variant="ghost" aria-label={t.ui.close} icon={<X />} onClick={() => ref.current?.close()} /></header>
        <Stage t={t} entry={entry} look={look} onCut={onCut} onShape={onShape} />
        {!look.sound && <ShapePanel t={t} lang={lang} shape={shapeOf(entry, look)} onChange={onShape} />}
        <div className="flex justify-end"><Button variant="primary" onClick={() => ref.current?.close()}>{t.ready}</Button></div>
      </div>
    </dialog>
  );
}
