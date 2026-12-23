import { blurFill, growMask, pixelateFill, smoothFill, type Plane } from './inpaint';
import { patchFill } from './patchmatch';

export type Method = 'erase' | 'blur' | 'pixels';
export interface FillJob { pixels: Uint8ClampedArray<ArrayBuffer>; mask: Uint8Array; width: number; height: number; method: Method; grow: number; strength: number; variant: number }
export type FillReply = { done: number } | { pixels: Uint8ClampedArray<ArrayBuffer>; mask: Uint8Array };

const reply = (m: FillReply, move: Transferable[] = []) => (self as unknown as { postMessage(m: FillReply, t: Transferable[]): void }).postMessage(m, move);
self.onmessage = ({ data: j }: MessageEvent<FillJob>) => {
  const plane: Plane = { data: j.pixels, width: j.width, height: j.height }, mask = j.method === 'erase' && j.grow ? growMask(j.mask, j.width, j.height, j.grow) : j.mask;
  let last = 0;
  if (j.method === 'blur') blurFill(plane, mask, j.strength);
  else if (j.method === 'pixels') pixelateFill(plane, mask, j.strength);
  // With nothing around to copy from, let the colours of the edge flow in.
  else if (!patchFill(j.pixels, mask, j.width, j.height, j.variant, done => { const now = Date.now(); if (now - last > 90) { last = now; reply({ done }); } })) smoothFill(plane, mask);
  reply({ pixels: j.pixels, mask }, [j.pixels.buffer]);
};
