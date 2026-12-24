import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ToolProps } from '../../sites/props';
import { twitch } from '../../lib/clips/twitch';
import { isReady, useClips } from '../../lib/clips/useClips';
import { shapeOf } from '../../lib/clips/make';
import { useSave } from '../../lib/clips/useSave';
import { Button, NextSteps, Switch, Toaster, cx } from '../../components/ui';
import { ShapePanel } from '../../components/film/ShapePanel';
import { Channel } from '../../components/clipkit/Channel';
import { LabelPanel } from '../../components/clipkit/LabelPanel';
import { Paste } from '../../components/clipkit/Paste';
import { Quality } from '../../components/clipkit/Quality';
import { SaveBar } from '../../components/clipkit/SaveBar';
import { Stage } from '../../components/clipkit/Stage';
import { useLook } from '../../components/clipkit/useLook';
import { Tray } from './components/Tray';

const EXAMPLE = 'twitch';

export default function TwitchBolt({ lang, t }: ToolProps) {
  const clips = useClips(twitch, 'twitchbolt:list'), { list, add, change, remove } = clips, { look, set, setLabel, setShape } = useLook('twitchbolt:look', clips), save = useSave(look);
  const [active, setActive] = useState<string | null>(null), [login, setLogin] = useState<string | null>(null), [error, setError] = useState(''), stage = useRef<HTMLDivElement>(null);
  const ready = useMemo(() => list.filter(isReady), [list]), chosen = useMemo(() => new Set(list.map(e => e.id)), [list]), entry = ready.find(e => e.id === active) ?? ready[0];
  const take = useCallback((ids: string[]) => { add(ids); setActive(ids[0]); }, [add]);

  // "?clip=slug" and "?c=channel" open straight away, and so does a link shared from the phone.
  useEffect(() => {
    const q = new URLSearchParams(location.search), shared = [q.get('text'), q.get('url')].filter(Boolean).join(' '), ids = [...(q.get('clip') ? [q.get('clip')!] : []), ...twitch.find(shared)], name = q.get('c');
    if (ids.length) take(ids); else if (name) setLogin(twitch.channel(name));
  }, [take]);

  return (
    <div className="space-y-8">
      <Paste t={t} lang={lang} site={twitch} busy={false} error={error} className="mx-auto max-w-2xl" onClips={take} onChannel={setLogin} onError={setError} />
      {login && <Channel t={t} lang={lang} site={twitch} login={login} chosen={chosen} onToggle={c => (chosen.has(c.id) ? remove(c.id) : add([c.id], [c]))} onAll={all => add(all.map(c => c.id), all)} onClose={() => setLogin(null)}
        onFail={key => { setError(key); if (key === 'channel') setLogin(null); }} />}
      {!list.length && !login && <p className="text-center"><Button variant="ghost" onClick={() => setLogin(EXAMPLE)}>{t.tryChannel}</Button></p>}

      {list.length > 0 && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[22rem_minmax(0,1fr)]">
          <aside className="rounded-ui-xl bg-ui-surface p-2 shadow-ui-card lg:sticky lg:top-18">
            <div className="max-h-[42vh] overflow-y-auto lg:max-h-[calc(100dvh-14rem)]"><Tray t={t} clips={clips} active={entry?.id ?? null} job={save.job} onActive={id => { setActive(id); stage.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }} /></div>
          </aside>
          <div ref={stage} className="min-w-0 scroll-mt-18 space-y-5">
            {entry && <Stage key={entry.id} t={t} entry={entry} look={look} onCut={(start, end) => change(entry.id, { start, end })} onShape={s => setShape(s, entry)} />}
            <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
              <div className={cx('rounded-ui-xl bg-ui-surface p-4 shadow-ui-card transition', look.sound && 'opacity-45')} inert={look.sound || undefined}>
                <ShapePanel t={t} lang={lang} className="" shape={entry ? shapeOf(entry, look) : look.shape} onChange={s => setShape(s, entry)} />
              </div>
              <div className="divide-y divide-ui-border rounded-ui-xl bg-ui-surface px-4 shadow-ui-card">
                <div className="flex min-h-15 items-center justify-between gap-4"><span>{t.quality}</span><Quality t={t} list={list} want={look.want} onChange={want => set({ want })} /></div>
                <label className="flex min-h-15 items-center justify-between gap-4"><span>{t.onlySound}</span><Switch label={t.onlySound} checked={look.sound} onChange={sound => set({ sound })} /></label>
                <div className={cx(look.sound && 'hidden')}>
                  <label className="flex min-h-15 items-center justify-between gap-4"><span>{t.label}</span><Switch label={t.label} checked={look.label.on} onChange={on => setLabel({ on })} /></label>
                  {look.label.on && <div className="pb-4"><LabelPanel t={t} lang={lang} label={look.label} onChange={setLabel} /></div>}
                </div>
              </div>
            </div>
            {save.last?.blob && !look.sound && <NextSteps t={t} lang={lang} from="twitchbolt" steps={[['subtitles-bolt', 'nextSubtitles'], ['gif-bolt', 'nextGif'], ['clip-editor', 'nextEdit']]} getResult={async () => ({ blob: save.last!.blob!, name: save.last!.name })} />}
          </div>
          <SaveBar t={t} name="twitch" list={ready} waiting={list.some(e => e.state === 'wait')} save={save} sound={look.sound} className="sticky bottom-3 z-20 rounded-ui-xl border border-ui-border bg-ui-surface p-3 ps-5 shadow-ui-card lg:col-span-2" />
        </div>
      )}
      <Toaster top closeLabel={t.ui.close} />
    </div>
  );
}
