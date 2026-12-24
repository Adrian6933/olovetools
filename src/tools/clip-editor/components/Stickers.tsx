import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button } from '../../../components/ui';
import { IDIOMAS_ANIM, PLANTILLAS, dibujarCapa, medirCapa, type IdiomaAnim, type Plantilla } from '../../../components/clipstudio/editor/animaciones';
import { TITLE, type Title } from '../lib/model';

const W = 288, H = 162;

/** Subscribe buttons and the like, each playing so it can be chosen at a glance. */
export function Stickers({ t, lang, onPick, onClose }: { t: ToolProps['t']; lang: string; onPick: (x: Omit<Title, 'id' | 'start' | 'end'>, seconds: number) => void; onClose: () => void }) {
  const box = useRef<HTMLUListElement>(null), words: IdiomaAnim = IDIOMAS_ANIM.find(l => l.id === lang)?.id ?? 'en', name = t.channelName;
  useEffect(() => {
    let id = 0;
    const from = performance.now(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const draw = (now: number) => {
      box.current?.querySelectorAll('canvas').forEach((c, i) => {
        const p = PLANTILLAS[i], ctx = c.getContext('2d')!, time = calm ? p.dur / 2 : ((now - from) / 1000 + i * 0.4) % (p.dur + 0.6);
        ctx.clearRect(0, 0, W, H);
        const layer = { id: p.id, plantilla: p.id, idioma: words, inicio: 0, dur: p.dur, x: 50, y: 50, escala: 1, canal: name }, size = medirCapa(ctx, layer, H);
        dibujarCapa(ctx, { ...layer, escala: size ? Math.min(3, (W * 0.86) / size.w) : 1 }, time, W, H);
      });
      if (!calm) id = requestAnimationFrame(draw);
    };
    id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [words, name]);
  const choose = (p: Plantilla) => onPick({ ...TITLE, text: name, sticker: { kind: p.id, lang: words }, x: p.x < 30 ? 0.27 : p.x > 70 ? 0.82 : 0.5, y: p.y < 30 ? 0.13 : p.y > 70 ? 0.83 : 0.5 }, p.dur);
  return (
    <div className="space-y-3">
      <header className="flex items-center justify-between"><h2 className="text-[15px] font-semibold">{t.addSticker}</h2><Button size="icon" variant="ghost" aria-label={t.ui.close} icon={<X />} onClick={onClose} /></header>
      <ul ref={box} className="grid grid-cols-2 gap-2">
        {PLANTILLAS.map(p => <li key={p.id}><button type="button" onClick={() => choose(p)} className="ui-focus w-full overflow-hidden rounded-ui bg-ui-fill text-left hover:bg-ui-fill-strong"><canvas width={W} height={H} className="w-full bg-neutral-700" /><span className="block px-2 py-1.5 text-[13px]">{t[`an_${p.id}`]}</span></button></li>)}
      </ul>
    </div>
  );
}
