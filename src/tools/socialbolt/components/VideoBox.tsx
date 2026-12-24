import { useState } from 'react';
import { Scissors } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, NextSteps, cx } from '../../../components/ui';
import type { Asset, ResolvedMedia } from '../types';
import type { Grab } from '../lib/useGrab';
import { filenameFor, proxyUrl } from '../lib/socialApi';
import { CutPanel } from './CutPanel';
import { Picture } from './Picture';
import { SaveButton } from './SaveButton';

const LABEL = { video: 'saveVideo', image: 'saveCover', audio: 'saveAudio' } as const;

/** One video (or cover) with its versions: see it, choose which, save it or cut it. */
export function VideoBox({ t, lang, media, versions, grab, tag }: { t: ToolProps['t']; lang: string; media: ResolvedMedia; versions: Asset[]; grab: Grab; tag: string }) {
  const [n, setN] = useState(0), [relay, setRelay] = useState(false), [cutting, setCutting] = useState<Blob | null>(null), [size, setSize] = useState({ w: versions[0].width ?? 0, h: versions[0].height ?? 0 });
  const a = versions[n], name = filenameFor(media, a, tag), poster = a.thumb || media.thumbnail;
  const tall = size.w ? size.h > size.w : media.platform === 'tiktok';
  const nameOf = (v: Asset) => v.labelKey === 'assetVideoWatermark' ? t.withMark : v.labelKey === 'assetVideoNoWatermark' && versions.length > 1 ? t.normalSize : v.badge || t[v.labelKey];
  const openCut = () => void grab.get(a, name).then(setCutting, () => undefined);
  if (cutting) return <CutPanel t={t} lang={lang} blob={cutting} name={name.replace(/\.\w+$/, '')} onClose={() => setCutting(null)} />;
  return (
    <div className={cx('grid grid-cols-1 gap-6 items-center', tall && 'sm:grid-cols-[15rem_minmax(0,1fr)]')}>
      {a.kind === 'video'
        ? <video key={a.url + relay} controls playsInline preload="none" poster={poster || undefined} src={relay ? proxyUrl(a.url, name) : a.url} onError={() => setRelay(true)}
            onLoadedMetadata={e => setSize({ w: e.currentTarget.videoWidth, h: e.currentTarget.videoHeight })}
            className={cx('mx-auto w-full rounded-ui-lg bg-black object-contain', tall ? 'aspect-[9/16] max-w-60' : 'aspect-video')} />
        : a.kind === 'audio' ? <audio controls preload="none" src={proxyUrl(a.url, name)} className="w-full" />
        : <Picture url={a.url} className="w-full rounded-ui-lg bg-ui-fill" />}
      <div className="space-y-5 min-w-0">
        {versions.length > 1 && (
          <div role="radiogroup" aria-label={t.quality} className="flex flex-wrap gap-2">
            {versions.map((v, i) => (
              <button key={v.id} type="button" role="radio" aria-checked={i === n} onClick={() => { setN(i); setRelay(false); }}
                className={cx('ui-focus h-11 rounded-full px-4 text-[15px] font-medium cursor-pointer transition tabular-nums', i === n ? 'bg-ui-text text-ui-bg' : 'bg-ui-fill hover:bg-ui-fill-strong')}>{nameOf(v)}</button>
            ))}
          </div>
        )}
        <SaveButton t={t} lang={lang} asset={a} name={name} grab={grab}>{t[LABEL[a.kind]]}</SaveButton>
        {a.kind === 'video' && <>
          <Button className="w-full h-13" icon={<Scissors />} onClick={openCut} disabled={grab.progress[a.url] !== undefined}>{t.cutIt}</Button>
          <NextSteps t={t} lang={lang} from="socialbolt" steps={[['clip-flow', 'nextClip'], ['subtitles-bolt', 'nextSubtitles'], ['framebolt', 'nextFrames']]} getResult={async () => ({ blob: await grab.get(a, name), name })} />
        </>}
      </div>
    </div>
  );
}
