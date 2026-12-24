import { useEffect, useState } from 'react';
import type { ToolProps } from '../../sites/props';
import { Segmented, Toaster } from '../../components/ui';
import Join from './components/Join';
import Pull from './components/Pull';

/** A video taken apart into images, or images put together into a video. */
export default function Framebolt(p: ToolProps) {
  const { t } = p, [way, setWay] = useState<'pull' | 'join'>('pull');
  useEffect(() => { const read = () => { if (location.hash === '#join') setWay('join'); else if (location.hash === '#pull') setWay('pull'); }; read(); addEventListener('hashchange', read); return () => removeEventListener('hashchange', read); }, []);
  return <div className="space-y-5"><Toaster closeLabel={t.ui.close} /><Segmented label={t.way} value={way} onChange={w => { setWay(w); history.replaceState(null, '', `#${w}`); }} options={[{ value: 'pull', label: t.wayPull }, { value: 'join', label: t.wayJoin }]} />{way === 'pull' ? <Pull {...p} /> : <Join {...p} />}</div>;
}
