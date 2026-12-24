import { useEffect, useRef } from 'react';
import type { ToolProps } from '../../../sites/props';
import type { Shape } from '../lib/types';
import type { Player } from '../lib/usePlayer';
import { layout } from '../lib/frame';

const W = 270, H = 480;

/** How the vertical video is going to look, moving along with the player. */
export function TallView({ t, player, shape }: { t: ToolProps['t']; player: Player; shape: Shape }) {
  const canvas = useRef<HTMLCanvasElement>(null), { watch, ref, ready } = player;
  useEffect(() => {
    const paint = () => {
      const v = ref.current, c = canvas.current?.getContext('2d', { alpha: false });
      if (v?.videoWidth && v.readyState > 1 && c) layout(c, (x, ...box) => x.drawImage(v, ...box), v.videoWidth, v.videoHeight, W, H, shape);
    };
    const v = ref.current;
    v?.addEventListener('loadeddata', paint);
    const off = watch(paint);
    return () => { off(); v?.removeEventListener('loadeddata', paint); };
  }, [watch, ref, ready, shape]);
  return <canvas ref={canvas} width={W} height={H} role="img" aria-label={t.tallView} className="aspect-[9/16] w-full rounded-ui bg-black" />;
}
