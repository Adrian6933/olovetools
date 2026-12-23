import React from 'react';
import { ChevronLeft, ChevronRight, Lock, MoreVertical, Plus, RotateCw, X } from 'lucide-react';
import { cx } from '../../../components/ui';

export interface Frames { s16: string; s32: string; s48: string; apple: string; round: string; big: string }
const Tab = ({ icon, name, on, dark, filter }: { icon?: string; name: string; on?: boolean; dark: boolean; filter?: string }) => (
  <span className={cx('flex items-center gap-2 h-9 px-3 rounded-t-xl text-xs min-w-0', on ? cx('w-44 sm:w-52', dark ? 'bg-[#35363a] text-white' : 'bg-white text-[#1f1f1f]') : cx('flex-1 max-w-36 max-sm:hidden', dark ? 'text-white/55' : 'text-black/55'))}>
    {icon ? <img src={icon} width={16} height={16} alt="" style={{ filter }} className="shrink-0" /> : <span className={cx('w-4 h-4 rounded-full shrink-0', dark ? 'bg-white/20' : 'bg-black/15')} />}
    <span className="truncate flex-1">{name}</span>{on && <X className="w-3.5 h-3.5 opacity-60 shrink-0" />}
  </span>
);
/** The top of a browser window, in both of its themes. */
export function BrowserTabs({ icon, name, dark, white }: { icon: string; name: string; dark: boolean; white: boolean }) {
  return (
    <div aria-hidden="true" className={cx('select-none rounded-t-[1.1rem] overflow-hidden', dark ? 'bg-[#202124]' : 'bg-[#dfe3ea]')}>
      <div className="flex items-end gap-0.5 pt-2 px-3"><span className="flex gap-1.5 self-center me-3 pb-1">{['#ff5f57', '#febc2e', '#28c840'].map(c => <i key={c} className="w-2.5 h-2.5 rounded-full" style={{ background: c }} />)}</span><Tab dark={dark} name="" /><Tab on dark={dark} icon={icon} name={name} filter={dark && white ? 'brightness(0) invert(1)' : undefined} /><Tab dark={dark} name="" /><Plus className={cx('w-4 h-4 mb-2.5 ms-2', dark ? 'text-white/70' : 'text-black/60')} /></div>
      <div className={cx('flex items-center gap-3 px-3 h-11', dark ? 'bg-[#35363a] text-white/70' : 'bg-white text-black/55')}><ChevronLeft className="w-4 h-4" /><ChevronRight className="w-4 h-4 opacity-40" /><RotateCw className="w-3.5 h-3.5" /><span className={cx('flex-1 h-7 rounded-full flex items-center gap-2 px-3 text-xs truncate', dark ? 'bg-[#202124] text-white/80' : 'bg-[#eef1f6] text-black/70')}><Lock className="w-3 h-3" />{name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '') || 'example'}.com</span></div>
    </div>
  );
}
export function SearchResult({ icon, name, text }: { icon: string; name: string; text: string }) {
  return (
    <div className="rounded-ui-xl bg-white dark:bg-[#1f1f1f] text-[#1f1f1f] dark:text-[#e3e3e3] p-5 shadow-ui-card" aria-hidden="true">
      <div className="flex items-center gap-3"><span className="grid place-items-center w-9 h-9 rounded-full bg-[#f1f3f4] dark:bg-white"><img src={icon} width={22} height={22} alt="" /></span><span className="text-sm leading-tight min-w-0"><b className="block font-normal truncate">{name}</b><span className="text-xs opacity-65">https://www.example.com</span></span><MoreVertical className="w-4 h-4 opacity-60 ms-auto" /></div>
      <p className="mt-2 text-xl text-[#1a0dab] dark:text-[#99c3ff] truncate">{name}</p><p className="text-sm opacity-75 line-clamp-2">{text}</p>
    </div>
  );
}
const WALL = 'linear-gradient(160deg,#5b7cfa,#b06ab3 55%,#ff9a76)', OTHERS = ['#34c759', '#ffffff', '#ff3b30', '#1c1c1e', '#ffcc00', '#5ac8fa', '#af52de'];
export function HomeScreen({ icon, name, round, label }: { icon: string; name: string; round?: boolean; label: string }) {
  const shape = round ? 'rounded-full' : 'rounded-[23%]';
  return (
    <figure className="min-w-0"><div aria-hidden="true" className="rounded-[1.75rem] p-5 grid grid-cols-4 gap-x-4 gap-y-3" style={{ background: WALL }}>
      {OTHERS.slice(0, 5).map(c => <i key={c} className={cx('aspect-square opacity-55', shape)} style={{ background: c }} />)}
      <span className="min-w-0 text-center"><img src={icon} alt="" className={cx('w-full aspect-square shadow-lg', shape)} /></span>
      {OTHERS.slice(5).map(c => <i key={c} className={cx('aspect-square opacity-55', shape)} style={{ background: c }} />)}
      <span className="col-start-1 col-span-4 text-center text-white text-xs truncate">{name}</span>
    </div><figcaption className="mt-2 text-center text-sm text-ui-muted">{label}</figcaption></figure>
  );
}
