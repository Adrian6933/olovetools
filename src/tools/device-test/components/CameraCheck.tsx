import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, FlipHorizontal2, ScanSearch } from 'lucide-react';
import { Button, Select, cx, downloadBlob } from '../../../components/ui';
import { ask, trouble, type CheckProps, type MediaTrouble } from '../lib/checks';
import { enumerate, grabFrame, onDeviceChange, probeResolutions, readCameraSettings } from '../lib/devices';
import type { CameraSettings, DeviceEntry } from '../lib/types';
import { Start, Verdict } from './bits';

type Light = 'wait' | 'black' | 'dark' | 'bright' | 'good';
export default function CameraCheck({ t, onMark }: CheckProps) {
  const video = useRef<HTMLVideoElement>(null), live = useRef<MediaStream | null>(null), [stream, setStream] = useState<MediaStream | null>(null), [bad, setBad] = useState<MediaTrouble | null>(null), [list, setList] = useState<DeviceEntry[]>([]), [id, setId] = useState(''), [info, setInfo] = useState<CameraSettings | null>(null), [fps, setFps] = useState(0), [light, setLight] = useState<Light>('wait'), [flip, setFlip] = useState(true), [sizes, setSizes] = useState<string[] | null>(null), [probing, setProbing] = useState(false);
  const stop = useCallback(() => { live.current?.getTracks().forEach(x => x.stop()); live.current = null; setStream(null); }, []);
  const start = useCallback(async (deviceId = '') => { stop(); setBad(null); setLight('wait'); setFps(0); try { const s = await ask({ video: { deviceId: deviceId ? { exact: deviceId } : undefined, width: { ideal: 1920 }, height: { ideal: 1080 } } }), at = readCameraSettings(s); live.current = s; setStream(s); setInfo(at); setId(s.getVideoTracks()[0]?.getSettings().deviceId ?? deviceId); setList((await enumerate()).cameras); s.getVideoTracks()[0]?.addEventListener('ended', stop); } catch (e) { setBad(trouble(e)); onMark(false, ''); } }, [onMark, stop]);
  useEffect(() => stop, [stop]); useEffect(() => onDeviceChange(() => void enumerate().then(d => setList(d.cameras))), []);
  useEffect(() => {
    const v = video.current; if (!v || !stream) return; v.srcObject = stream; void v.play().catch(() => undefined); const c = document.createElement('canvas'); c.width = 32; c.height = 18; const x = c.getContext('2d', { willReadFrequently: true })!; let frames = 0, t0 = performance.now(), alive = true, marked = false;
    const count = () => { frames++; if (alive) v.requestVideoFrameCallback(count); }; if ('requestVideoFrameCallback' in v) v.requestVideoFrameCallback(count);
    const id0 = setInterval(() => { if (!v.videoWidth) return; x.drawImage(v, 0, 0, 32, 18); const d = x.getImageData(0, 0, 32, 18).data; let sum = 0, sq = 0; for (let i = 0; i < d.length; i += 4) { const y = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; sum += y; sq += y * y; } const n = d.length / 4, mean = sum / n, dev = Math.sqrt(Math.max(0, sq / n - mean * mean)), l: Light = mean < 12 && dev < 6 ? 'black' : mean < 55 ? 'dark' : mean > 222 ? 'bright' : 'good'; setLight(l); const rate = Math.round((frames * 1000) / (performance.now() - t0)); if (frames) setFps(rate); frames = 0; t0 = performance.now(); if (l !== 'black' && !marked) { marked = true; onMark(true, `${v.videoWidth} × ${v.videoHeight}`); } if (l === 'black') onMark(false, ''); }, 1000);
    return () => { alive = false; clearInterval(id0); };
  }, [stream, onMark]);
  const probe = async () => { setProbing(true); stop(); const r = await probeResolutions(id); setSizes(r.filter(x => x.exact).map(x => x.label)); setProbing(false); void start(id); };
  if (!stream && !probing) return <Start t={t} icon={<Camera />} text={t.cameraText} button={t.cameraOn} bad={bad} onStart={() => void start(id)} />;
  return (
    <div className="flex-1 flex flex-col">
      <div className="relative bg-black flex-1 min-h-64 grid place-items-center overflow-hidden"><video ref={video} muted playsInline aria-label={t.camera} className={cx('w-full max-h-[56vh] object-contain', flip && '-scale-x-100')} />{info && <p className="absolute start-3 bottom-3 rounded-full bg-black/60 text-white text-[13px] tabular-nums px-3 py-1">{info.width} × {info.height}{fps ? `, ${fps} fps` : ''}</p>}</div>
      <div className="p-4 sm:p-5 space-y-4"><Verdict kind={light === 'good' ? 'good' : light === 'wait' ? 'wait' : 'warn'}>{probing ? t.ui.working : t[`light_${light}`]}</Verdict>
        <div className="flex flex-wrap items-center gap-2">{list.length > 1 && <Select label={t.camera} value={id} onChange={v => void start(v)} options={list.map((d, i) => ({ value: d.deviceId, label: d.label || `${t.camera} ${i + 1}` }))} className="max-w-full" />}<Button size="sm" variant="ghost" icon={<FlipHorizontal2 />} aria-pressed={flip} onClick={() => setFlip(!flip)}>{t.mirror}</Button><Button size="sm" variant="ghost" icon={<Camera />} onClick={() => { if (video.current) void grabFrame(video.current).then(b => b && downloadBlob(b, 'camera.png')); }}>{t.photo}</Button><Button size="sm" variant="ghost" icon={<ScanSearch />} disabled={probing} onClick={() => void probe()}>{t.sizes}</Button><Button size="sm" variant="ghost" className="sm:ms-auto" onClick={stop}>{t.turnOff}</Button></div>
        {sizes && <p className="text-[15px] text-ui-muted">{t.sizesFound}: {sizes.join(', ') || t.ui.none}</p>}</div>
    </div>
  );
}
