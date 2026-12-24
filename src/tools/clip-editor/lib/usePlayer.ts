import { useCallback, useEffect, useRef, useState } from 'react';
import { loadFont } from '../../../lib/studioFonts';
import type { Film } from './model';
import { Player } from './player';
import type { Shelf } from './shelf';

/** The player tied to a canvas. The time is told to whoever watches it, without redrawing the page. */
export function usePlayer(film: Film, shelf: Shelf) {
  const canvas = useRef<HTMLCanvasElement>(null), player = useRef<Player | null>(null), ears = useRef(new Set<(time: number) => void>()), [playing, setPlaying] = useState(false);
  const here = film.pieces.length > 0;
  useEffect(() => {
    if (!here || !canvas.current) return;
    const p = player.current = new Player(canvas.current, (time, on) => { ears.current.forEach(f => f(time)); setPlaying(on); });
    return () => { p.dispose(); player.current = null; setPlaying(false); };
  }, [here]);
  useEffect(() => { player.current?.set(film, shelf); }, [film, shelf, here]);
  const fonts = JSON.stringify(film.titles.map(x => [x.font, x.text]));
  useEffect(() => { void Promise.all((JSON.parse(fonts) as [string, string][]).map(([font, text]) => loadFont(font, 800, text))).then(() => player.current?.draw(), () => undefined); }, [fonts]);
  return {
    canvas, playing,
    now: useCallback(() => player.current?.time ?? 0, []),
    seek: useCallback((to: number) => player.current?.seek(to), []),
    toggle: useCallback(() => { const p = player.current; if (p?.playing) p.pause(); else p?.play(); }, []),
    pause: useCallback(() => player.current?.pause(), []),
    watch: useCallback((f: (time: number) => void) => { ears.current.add(f); f(player.current?.time ?? 0); return () => { ears.current.delete(f); }; }, []),
  };
}
export type Playing = ReturnType<typeof usePlayer>;
