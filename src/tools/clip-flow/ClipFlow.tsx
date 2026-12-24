import { useCallback, useEffect, useState } from 'react';
import type { ToolProps } from '../../sites/props';
import { Toaster, toast } from '../../components/ui';
import { useHandoffIntake } from '../../lib/useHandoff';
import { probeMedia } from '../../lib/video';
import { Start } from './components/Start';
import { Studio } from './components/Studio';
import { SourceError, crowdMoments, loadChannel, loadVod, parseLink } from './lib/twitch';
import type { Channel, Moment, Source } from './lib/types';

export default function ClipFlow({ lang, t }: ToolProps) {
  const [source, setSource] = useState<Source | null>(null), [channel, setChannel] = useState<Channel | null>(null);
  const [moments, setMoments] = useState<Moment[]>([]), [busy, setBusy] = useState(false), [error, setError] = useState('');

  const vod = useCallback(async (id: string, from?: number) => {
    setBusy(true);
    setError('');
    try {
      const found = await loadVod(id, from);
      setMoments([]);
      setSource(found);
      crowdMoments(found).then(setMoments, () => undefined);
    } catch (e) { setError(e instanceof SourceError ? e.key : 'stream'); }
    setBusy(false);
  }, []);

  const search = useCallback(async (text: string) => {
    setBusy(true);
    setError('');
    setChannel(null);
    try {
      const wanted = parseLink(text);
      if ('vod' in wanted) return await vod(wanted.vod, wanted.from);
      setChannel(await loadChannel(wanted.channel));
    } catch (e) { setError(e instanceof SourceError ? e.key : 'stream'); }
    setBusy(false);
  }, [vod]);

  const file = useCallback(async (f: File) => {
    setBusy(true);
    try {
      const { duration, video } = await probeMedia(f);
      if (!video) throw new Error('no-video');
      setMoments([]);
      setSource({ key: `f${f.name}/${f.size}`, title: f.name.replace(/\.\w+$/, ''), who: '', seconds: duration, blob: f });
    } catch { toast(t.ui.fileBad.replace('{name}', f.name), 'error'); }
    setBusy(false);
  }, [t]);

  useHandoffIntake(f => void file(f));
  // "?v=123456" and "?c=channel" open straight away, so a link can be shared.
  useEffect(() => {
    const q = new URLSearchParams(location.search), id = q.get('v'), name = q.get('c');
    if (id && /^\d+$/.test(id)) void vod(id, Number(q.get('t')) || undefined); else if (name) void search(name);
  }, [search, vod]);

  return (
    <>
      {source
        ? <Studio key={source.key} t={t} lang={lang} source={source} moments={moments} onMoments={setMoments} onClose={() => setSource(null)} />
        : <Start t={t} lang={lang} busy={busy} error={error} channel={channel} onSearch={search} onVod={id => void vod(id)} onFile={f => void file(f)} />}
      <Toaster closeLabel={t.ui.close} />
    </>
  );
}
