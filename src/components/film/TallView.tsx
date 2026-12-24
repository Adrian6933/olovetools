import { useEffect, useRef } from 'react';
import type { ToolProps } from '../../sites/props';
import type { Shape } from '../../lib/film/types';
import type { Player } from '../../lib/film/usePlayer';
import { layout } from '../../lib/film/frame';

const W = 270, H = 480;

/** How the vertical video is going to look, moving along with the player. */
export function TallView({ t, player, shape, over }: { t: ToolProps['t']; player: Player; shape: Shape; /** Draws on top of the picture. */ over?: (ctx: CanvasRenderingContext2D, W: number, H: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), { watch, ref, ready } = player;
  useEffect(() => {
    const paint = () => {
      const v = ref.current, c = canvas.current?.getContext('2d', { alpha: false });
      if (!v?.videoWidth || v.readyState < 2 || !c) return;
      layout(c, (x, ...box) => x.drawImage(v, ...box), v.videoWidth, v.videoHeight, W, H, shape);
      over?.(c, W, H);
    };
    const v = ref.current;
    v?.addEventListener('loadeddata', paint);
    const off = watch(paint);
    return () => { off(); v?.removeEventListener('loadeddata', paint); };
  }, [watch, ref, ready, shape, over]);
  return <canvas ref={canvas} width={W} height={H} role="img" aria-label={t.tallView} className="aspect-[9/16] w-full rounded-ui bg-black" />;
}
