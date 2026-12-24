import { useEffect, useRef, useState } from 'react';
import { Button, CopyButton } from '../../../components/ui';
import type { CheckProps } from '../lib/checks';
import { readSystemInfo, watchSystemInfo } from '../lib/system';
import type { SystemInfo } from '../lib/types';
import { Fact } from './bits';

type Battery = EventTarget & { level: number; charging: boolean };
type Motion = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> };
const GROUPS: Array<[string, Array<keyof SystemInfo>]> = [['machine', ['os', 'cpuCores', 'memory', 'gpu', 'touchPoints']], ['screen', ['screen', 'viewport', 'pixelRatio', 'colorDepth', 'colorGamut']], ['browserWord', ['browser', 'engine', 'languages', 'timezone', 'cookiesEnabled', 'online']]];
export const report = (t: CheckProps['t'], s: SystemInfo): string => GROUPS.flatMap(([, keys]) => keys.map(k => `${t[`i_${k}`]}: ${s[k]}`)).join('\n');
/** A ball that rolls when the phone is tilted. */
function Tilt({ t }: { t: CheckProps['t'] }) {
  const ball = useRef<HTMLSpanElement>(null), [on, setOn] = useState(false), [got, setGot] = useState(false);
  useEffect(() => { if (!on) return; const move = (e: DeviceOrientationEvent) => { if (e.beta === null || e.gamma === null) return; setGot(true); const c = (v: number) => Math.max(-1, Math.min(1, v / 40)) * 52; ball.current!.style.transform = `translate(${c(e.gamma)}px, ${c(e.beta - 30)}px)`; }; addEventListener('deviceorientation', move); return () => removeEventListener('deviceorientation', move); }, [on]);
  const start = async () => { const M = DeviceOrientationEvent as Motion; try { if (M.requestPermission && await M.requestPermission() !== 'granted') return; } catch { return; } setOn(true); };
  return <div className="flex items-center gap-5"><div className="grid place-items-center w-36 h-36 shrink-0 rounded-full bg-ui-fill"><span ref={ball} className="block w-9 h-9 rounded-full bg-acc" /></div><div className="space-y-3"><p className="text-[15px] text-ui-muted text-pretty">{on && !got ? t.noMotion : t.tiltText}</p><div className="flex flex-wrap gap-2">{!on && <Button size="sm" onClick={() => void start()}>{t.tiltOn}</Button>}<Button size="sm" variant="ghost" onClick={() => navigator.vibrate?.([200, 100, 200])}>{t.vibrate}</Button></div></div></div>;
}
export default function DeviceInfo({ t }: CheckProps) {
  const [info, setInfo] = useState<SystemInfo | null>(null), [power, setPower] = useState(''), [phone, setPhone] = useState(false);
  useEffect(() => { const look = () => setInfo(readSystemInfo(t.unknown, t.yes, t.no)); look(); setPhone(matchMedia('(pointer: coarse)').matches); const off = watchSystemInfo(look); let b: Battery | null = null; const say = () => { if (b) setPower(`${Math.round(b.level * 100)} %${b.charging ? `, ${t.charging}` : ''}`); }; void (navigator as Navigator & { getBattery?: () => Promise<Battery> }).getBattery?.().then(x => { b = x; say(); x.addEventListener('levelchange', say); x.addEventListener('chargingchange', say); }).catch(() => undefined); return () => { off(); b?.removeEventListener('levelchange', say); b?.removeEventListener('chargingchange', say); }; }, [t]);
  return <div className="flex-1 p-4 sm:p-6 space-y-6">{phone && <Tilt t={t} />}{info && GROUPS.map(([g, keys]) => <section key={g}><h3 className="text-[17px] font-semibold mb-1">{t[g]}</h3><dl>{keys.map(k => <Fact key={k} name={t[`i_${k}`]}>{info[k]}</Fact>)}{g === 'machine' && power && <Fact name={t.battery}>{power}</Fact>}</dl></section>)}{info && <CopyButton text={report(t, info)} label={t.copyInfo} />}</div>;
}
