import React from 'react';
import { contrastRatio, readableInk, rgbToHex, rgbToOklch, type RGB } from '../lib/color';

const hex = (c: RGB) => rgbToHex(c.r, c.g, c.b);
/** Gives every colour a job: page, text, button and details. `turn` rotates the lively ones. */
function jobs(colors: RGB[], turn: number, dark: boolean) {
  const by = [...colors].sort((a, b) => rgbToOklch(b.r, b.g, b.b).l - rgbToOklch(a.r, a.g, a.b).l), light = by[0], deep = by[by.length - 1], page = dark ? deep : light, far = dark ? light : deep;
  const ink = contrastRatio(page, far) >= 4.5 ? far : readableInk(page), rest = by.slice(1, -1).sort((a, b) => rgbToOklch(b.r, b.g, b.b).c - rgbToOklch(a.r, a.g, a.b).c), live = rest.length ? rest : [far], at = (i: number) => live[(turn + i) % live.length];
  return { page, ink, main: at(0), second: at(1), third: at(2) };
}
export function InUse({ colors, turn, texts }: { colors: RGB[]; turn: number; texts: { title: string; body: string; button: string; brand: string; month: string } }) {
  const a = jobs(colors, turn, false), b = jobs(colors, turn + 1, true), bars = [0.45, 0.7, 0.55, 0.9, 0.65, 1, 0.8];
  return (
    <div className="grid md:grid-cols-3 gap-4" aria-hidden="true">
      <div className="md:col-span-2 rounded-[1.5rem] ring-1 ring-ui-border overflow-hidden p-6 sm:p-8 flex flex-col min-h-72" style={{ background: hex(a.page), color: hex(a.ink) }}>
        <div className="flex items-center gap-4 text-sm"><b className="flex items-center gap-2 me-auto text-base"><i className="w-5 h-5 rounded-full" style={{ background: hex(a.main) }} />{texts.brand}</b><i className="w-10 h-1.5 rounded-full opacity-30 bg-current" /><i className="w-10 h-1.5 rounded-full opacity-30 bg-current" /></div>
        <p className="mt-auto pt-8 text-3xl sm:text-4xl font-bold tracking-tight max-w-md leading-[1.05]">{texts.title}</p><p className="mt-3 max-w-sm opacity-80">{texts.body}</p>
        <div className="flex gap-2.5 mt-5"><span className="rounded-full px-5 py-2.5 text-sm font-semibold" style={{ background: hex(a.main), color: hex(readableInk(a.main)) }}>{texts.button}</span><span className="rounded-full px-5 py-2.5 text-sm font-semibold" style={{ background: hex(a.second), color: hex(readableInk(a.second)) }}>{texts.brand}</span></div>
      </div>
      <div className="rounded-[1.5rem] ring-1 ring-ui-border overflow-hidden relative p-6 min-h-72 flex flex-col" style={{ background: hex(b.main), color: hex(readableInk(b.main)) }}><i className="absolute -right-14 -top-14 w-52 h-52 rounded-full" style={{ background: hex(b.second) }} /><i className="absolute right-16 top-24 w-20 h-20 rounded-full" style={{ background: hex(b.third) }} /><i className="absolute -left-8 bottom-24 w-40 h-14 -rotate-12 rounded-full" style={{ background: hex(b.page) }} /><p className="relative mt-auto text-3xl font-bold leading-none tracking-tight">{texts.brand}</p></div>
      <div className="md:col-span-3 rounded-[1.5rem] ring-1 ring-ui-border p-6 flex items-end gap-6" style={{ background: hex(b.page), color: hex(b.ink) }}><div className="shrink-0"><p className="text-sm opacity-75">{texts.month}</p><p className="text-4xl font-bold tabular-nums">1 284</p></div><div className="flex-1 flex items-end gap-2 h-28">{bars.map((v, i) => <i key={i} className="flex-1 rounded-lg" style={{ height: `${v * 100}%`, background: hex(i === 5 ? b.main : i % 2 ? b.second : b.third) }} />)}</div></div>
    </div>
  );
}
