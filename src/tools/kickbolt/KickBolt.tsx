import { useCallback, useEffect, useMemo, useState } from 'react';
import { Crop, Type } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { kick } from '../../lib/clips/kick';
import { isReady, useClips } from '../../lib/clips/useClips';
import { useSave } from '../../lib/clips/useSave';
import { Button, NextSteps, Popover, Switch, Toaster, toast } from '../../components/ui';
import { ShapePanel } from '../../components/film/ShapePanel';
import { Channel } from '../../components/clipkit/Channel';
import { LabelPanel } from '../../components/clipkit/LabelPanel';
import { Paste } from '../../components/clipkit/Paste';
import { Quality } from '../../components/clipkit/Quality';
import { SaveBar } from '../../components/clipkit/SaveBar';
import { useLook } from '../../components/clipkit/useLook';
import { Adjust } from './components/Adjust';
import { Card } from './components/Card';

const SHAPES = { full: 'shapeFull', crop: 'shapeCrop', fit: 'shapeFit', cam: 'shapeCam' } as const;

export default function KickBolt({ lang, t }: ToolProps) {
  const clips = useClips(kick, 'kickbolt:list'), { list, add, change, move, remove, retry } = clips, { look, set, setLabel, setShape } = useLook('kickbolt:look', clips), save = useSave(look);
  const [login, setLogin] = useState<string | null>(null), [error, setError] = useState(''), [playing, setPlaying] = useState<string | null>(null), [editing, setEditing] = useState<string | null>(null);
  const ready = useMemo(() => list.filter(isReady), [list]), chosen = useMemo(() => new Set(list.map(e => e.id)), [list]), edited = ready.find(e => e.id === editing), take = useCallback((ids: string[]) => { add(ids); }, [add]);

  useEffect(() => {
    const q = new URLSearchParams(location.search), shared = [q.get('text'), q.get('url')].filter(Boolean).join(' '), ids = [...(q.get('clip') ? [q.get('clip')!] : []), ...kick.find(shared)], name = q.get('c');
    if (ids.length) take(ids); else if (name) setLogin(kick.channel(name));
  }, [take]);

  return (
    <div className="space-y-8">
      <Paste t={t} lang={lang} site={kick} busy={false} error={error} className="max-w-3xl" onClips={take} onChannel={setLogin} onError={setError} />
      {login && <Channel t={t} lang={lang} site={kick} login={login} chosen={chosen} className="rounded-ui-xl bg-ui-surface p-4 shadow-ui-card sm:p-6" onToggle={c => (chosen.has(c.id) ? remove(c.id) : add([c.id], [c]))} onAll={all => add(all.map(c => c.id), all)} onClose={() => setLogin(null)}
        onFail={key => { setError(key); if (key === 'channel') setLogin(null); }} />}

      {list.length > 0 && <>
        <div role="group" aria-label={t.options} className="flex flex-wrap items-center gap-2">
          <Popover label={t.shape} align="start" className="w-84" trigger={p => <Button {...p} icon={<Crop />} disabled={look.sound}>{t[SHAPES[look.shape.kind]]}</Button>}><ShapePanel t={t} lang={lang} className="" shape={look.shape} onChange={s => setShape(s)} /></Popover>
          <Quality t={t} list={list} want={look.want} onChange={want => set({ want })} />
          <Popover label={t.label} align="start" className="w-84" trigger={p => <Button {...p} icon={<Type />} disabled={look.sound} className={look.label.on ? 'text-acc-text' : undefined}>{t.label}</Button>}>
            <label className="flex items-center justify-between gap-4 pb-4"><span className="font-medium">{t.label}</span><Switch label={t.label} checked={look.label.on} onChange={on => setLabel({ on })} /></label>
            <LabelPanel t={t} lang={lang} label={look.label} onChange={n => setLabel({ on: true, ...n })} />
          </Popover>
          <label className="flex min-h-11 items-center gap-3 ps-2"><Switch label={t.onlySound} checked={look.sound} onChange={sound => set({ sound })} />{t.onlySound}</label>
        </div>
        <ol aria-label={t.list} className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((e, i) => (
            <Card key={e.id} t={t} entry={e} look={look} place={{ at: i, of: list.length }} progress={save.job?.at[e.id]} busy={!!save.job} playing={playing === e.id} onPlay={() => setPlaying(e.id)} onEdit={() => { setPlaying(null); setEditing(e.id); }}
              onSave={() => { if (isReady(e)) void save.run([e], 'each', 'kick').then(d => { if (d?.failed.length) toast(t.ui.failed, 'error'); }); }} onMove={by => move(e.id, i + by)} onRemove={() => remove(e.id)} onRetry={() => retry(e.id)} />
          ))}
        </ol>
        {save.last?.blob && !look.sound && <NextSteps t={t} lang={lang} from="kickbolt" steps={[['subtitles-bolt', 'nextSubtitles'], ['gif-bolt', 'nextGif'], ['clip-editor', 'nextEdit']]} getResult={async () => ({ blob: save.last!.blob!, name: save.last!.name })} />}
        <SaveBar t={t} name="kick" list={ready} waiting={list.some(e => e.state === 'wait')} save={save} sound={look.sound} className="sticky bottom-3 z-20 rounded-ui-xl border border-ui-border bg-ui-surface p-3 ps-5 shadow-ui-card" />
      </>}
      {edited && <Adjust key={edited.id} t={t} lang={lang} entry={edited} look={look} onCut={(start, end) => change(edited.id, { start, end })} onShape={s => setShape(s, edited)} onClose={() => setEditing(null)} />}
      <Toaster top closeLabel={t.ui.close} />
    </div>
  );
}
