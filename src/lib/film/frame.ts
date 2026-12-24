import type { Box, Shape } from './types';

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
/** Draws a part of the source, in its own pixels, on a part of the sheet. */
type Draw = (ctx: Ctx, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number) => void;

export const TALL = { w: 1080, h: 1920 };

/** The biggest part of `box` with the proportions w:h, looking at `x` of the way across. */
function cover(box: Box, w: number, h: number, x = 0.5): Box {
  const k = Math.min(box.w / w, box.h / h), cw = w * k, ch = h * k;
  return { x: box.x + (box.w - cw) * x, y: box.y + (box.h - ch) / 2, w: cw, h: ch };
}

let mist: OffscreenCanvas | null = null;

/** Lays a picture out on a sheet. The preview and the finished video share it. */
export function layout(ctx: Ctx, draw: Draw, w: number, h: number, W: number, H: number, s: Shape): void {
  const all: Box = { x: 0, y: 0, w, h };
  const put = (b: Box, dx: number, dy: number, dw: number, dh: number) => draw(ctx, b.x, b.y, b.w, b.h, dx, dy, dw, dh);
  if (s.kind === 'full') {
    // Same proportions, or black bars when a video of another shape joins in.
    const k = Math.min(W / w, H / h), fw = Math.round(w * k), fh = Math.round(h * k);
    if (fw < W - 1 || fh < H - 1) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
    return put(all, (W - fw) / 2, (H - fh) / 2, fw, fh);
  }
  if (s.kind === 'crop') return put(cover(all, W, H, s.x), 0, 0, W, H);
  if (s.kind === 'fit') {
    // A picture of 32 pixels stretched back is already a blur, and costs nothing per frame.
    mist ??= new OffscreenCanvas(18, 32);
    const small = mist.getContext('2d')!, b = cover(all, 18, 32), fh = (W * h) / w;
    draw(small, b.x, b.y, b.w, b.h, 0, 0, 18, 32);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(mist, 0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.fillRect(0, 0, W, H);
    return put(all, 0, (H - fh) / 2, W, fh);
  }
  const top = Math.round((H * s.share) / 2) * 2, cam: Box = { x: s.cam.x * w, y: s.cam.y * h, w: s.cam.w * w, h: s.cam.h * h };
  put(cover(cam, W, top), 0, 0, W, top);
  put(cover(all, W, H - top, s.x), 0, top, W, H - top);
}
