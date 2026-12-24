import { fontStack } from '../studioFonts';
import type { Ctx } from './frame';

export type LabelLook = 'plain' | 'box' | 'edge';
/** A name or a logo on the video. */
export interface Label {
  on: boolean;
  text: string;
  /** 0 top left – 8 bottom right, like the keys of a phone. */
  spot: number;
  /** Height of the letters over the short side of the picture. */
  size: number;
  ink: string;
  look: LabelLook;
  font: string;
  logo?: ImageBitmap;
}
export const LABEL: Label = { on: false, text: '{canal}', spot: 6, size: 0.05, ink: '#ffffff', look: 'edge', font: 'Inter' };

const dark = (hex: string) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 140; };

/** The preview and the finished video share it, so they always match. */
export function drawLabel(ctx: Ctx, W: number, H: number, l: Label, text: string): void {
  if (!l.on || (!text && !l.logo)) return;
  const short = Math.min(W, H), px = Math.round(short * l.size), margin = Math.round(short * 0.045), pad = l.look === 'box' ? px * 0.45 : 0, gap = px * 0.35;
  ctx.save();
  ctx.font = `700 ${px}px ${fontStack(l.font)}`;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const lh = l.logo ? px * (text ? 1.5 : 3) : 0, lw = l.logo ? (l.logo.width / l.logo.height) * lh : 0;
  const tw = text ? ctx.measureText(text).width : 0, w = lw + tw + (lw && tw ? gap : 0) + pad * 2, h = Math.max(lh, text ? px * 1.15 : 0) + pad * 1.2;
  // A very long name shrinks to fit instead of falling off the picture.
  const k = Math.min(1, (W - margin * 2) / w), col = l.spot % 3, row = Math.floor(l.spot / 3);
  ctx.translate(margin + ((W - margin * 2 - w * k) * col) / 2, margin + ((H - margin * 2 - h * k) * row) / 2);
  ctx.scale(k, k);
  if (l.look === 'box') { ctx.fillStyle = dark(l.ink) ? 'rgba(255,255,255,.88)' : 'rgba(0,0,0,.72)'; ctx.beginPath(); ctx.roundRect(0, 0, w, h, h * 0.28); ctx.fill(); }
  if (l.logo) ctx.drawImage(l.logo, pad, (h - lh) / 2, lw, lh);
  if (text) {
    const x = pad + lw + (lw ? gap : 0), y = h / 2 + px * 0.04;
    if (l.look === 'edge') { ctx.strokeStyle = dark(l.ink) ? '#fff' : '#000'; ctx.lineWidth = px * 0.17; ctx.strokeText(text, x, y); }
    ctx.fillStyle = l.ink;
    ctx.fillText(text, x, y);
  }
  ctx.restore();
}
