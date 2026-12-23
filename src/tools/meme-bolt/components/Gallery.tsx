import React, { useEffect, useRef } from 'react';
import type { Meme } from '../types';
import { TEMPLATES, type Template } from '../lib/templates';
import { fromTemplate } from '../lib/doc';
import { loadSvg, renderToCanvas } from '../lib/render';

function Tile({ template: q, meme, name, epoch, onPick }: { template: Template; meme: Meme; name: string; epoch: number; onPick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { let live = true; void loadSvg(q.svg).then(image => { const c = ref.current; if (live && c) renderToCanvas(c, meme, { image, width: q.width, height: q.height }, 640 / q.width, new Map(), epoch); }); return () => { live = false; }; }, [q, meme, epoch]);
  return (
    <button type="button" onClick={onPick} className="ui-focus group block w-full mb-5 break-inside-avoid text-start rounded-2xl">
      <span className="block overflow-hidden rounded-2xl shadow-ui-card transition-transform duration-200 group-hover:-rotate-1 group-hover:scale-[1.02] motion-reduce:transition-none"><canvas ref={ref} aria-hidden="true" className="block w-full h-auto bg-ui-fill" style={{ aspectRatio: `${q.width} / ${q.height}` }} /></span>
      <span className="block px-1.5 pt-2 text-[15px] font-medium">{name}</span>
    </button>
  );
}
/** Every template with its sample joke, so you see how it reads before choosing it. */
export function Gallery({ t, epoch, onPick }: { t: Record<string, string>; epoch: number; onPick: (template: Template, meme: Meme) => void }) {
  const memes = useRef<Map<string, Meme> | null>(null); memes.current ??= new Map(TEMPLATES.map(q => [q.id, fromTemplate(q, (t[`c_${q.id}`] ?? '').split('\n'))]));
  return <div className="columns-2 md:columns-3 xl:columns-4 gap-5">{TEMPLATES.map(q => <Tile key={q.id} template={q} meme={memes.current!.get(q.id)!} name={t[`n_${q.id}`]} epoch={epoch} onPick={() => onPick(q, memes.current!.get(q.id)!)} />)}</div>;
}
