import { dibujarCapa, medirCapa, type Capa } from '../../../components/clipstudio/editor/animaciones';
import { fontStack } from '../../../lib/studioFonts';
import { TITLE, clamp, onAt, type Film, type Piece, type Spot, type Title, type Tone } from './model';

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export interface Picture { image: CanvasImageSource; w: number; h: number }
/** The picture a piece shows `at` seconds of its original. */
export type Look = (piece: Piece, at: number) => Picture | null;

const TONE: Record<Tone, string> = { none: 'none', vivid: 'saturate(1.45) contrast(1.08)', warm: 'sepia(.28) saturate(1.25) hue-rotate(-8deg)', cold: 'saturate(1.05) hue-rotate(12deg) brightness(1.03)', faded: 'contrast(.86) brightness(1.08) saturate(.8)', mono: 'grayscale(1) contrast(1.1)' };
/** Safari draws without filters. */
export const canTone = (): boolean => typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;
const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2), out = (k: number) => 1 - (1 - k) ** 3;

let mist: OffscreenCanvas | null = null;

/** How big the picture is drawn, and how much of it sticks out and can be moved. */
export function fitOf(W: number, H: number, p: Piece, pic: { w: number; h: number }, k = 0): { inside: number; outside: number; scale: number; spareX: number; spareY: number } {
  const side = p.turn % 2 === 1, w = side ? pic.h : pic.w, h = side ? pic.w : pic.h, inside = Math.min(W / w, H / h), outside = Math.max(W / w, H / h);
  const drift = p.move === 'none' ? 0 : 0.14 * (p.move === 'in' ? k : 1 - k), scale = (p.fit === 'cover' ? outside : inside) * p.zoom * (1 + drift);
  return { inside, outside, scale, spareX: Math.max(0, w * scale - W), spareY: Math.max(0, h * scale - H) };
}

/** Draws a piece on the whole sheet. `k` goes from 0 to 1 while it lasts. */
function drawPiece(ctx: Ctx, W: number, H: number, p: Piece, pic: Picture, k: number): void {
  const { inside, outside, scale, spareX, spareY } = fitOf(W, H, p, pic, k);
  const put = (c: Ctx, cx: number, cy: number, scale: number) => {
    c.save();
    c.translate(cx, cy);
    if (p.flip) c.scale(-1, 1);
    c.rotate((p.turn * Math.PI) / 2);
    c.drawImage(pic.image, (-pic.w * scale) / 2, (-pic.h * scale) / 2, pic.w * scale, pic.h * scale);
    c.restore();
  };
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  if (p.tone !== 'none' && 'filter' in ctx) ctx.filter = TONE[p.tone];
  if (p.fit === 'blur' && outside / inside > 1.02) {
    // Stretched back from a few pixels it is already blurred, and costs nothing.
    mist ??= new OffscreenCanvas(32, 32);
    const small = mist.getContext('2d')!;
    small.setTransform(32 / W, 0, 0, 32 / H, 0, 0);
    put(small, W / 2, H / 2, outside);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(mist, 0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.fillRect(0, 0, W, H);
  }
  // Only what sticks out can be moved, so the picture never leaves a gap.
  put(ctx, W / 2 + spareX * (0.5 - p.x), H / 2 + spareY * (0.5 - p.y), scale);
  if ('filter' in ctx) ctx.filter = 'none';
}

const dark = (hex: string) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 140; };

/** The animations were made for the clip finder, which measures and places them in its own way. */
const layer = (x: Title): Capa => ({ id: x.id, plantilla: x.sticker!.kind, idioma: x.sticker!.lang, inicio: 0, dur: x.end - x.start, x: 0, y: 0, escala: x.size / TITLE.size, canal: x.text });
function drawSticker(ctx: Ctx, W: number, H: number, x: Title, t: number): void {
  const c = ctx as CanvasRenderingContext2D, short = Math.min(W, H), size = medirCapa(c, layer(x), short);
  ctx.save();
  if (size) ctx.translate(x.x * W - size.w / 2, x.y * H - size.h / 2);
  dibujarCapa(c, layer(x), t - x.start, W, size ? short : H);
  ctx.restore();
}

/** The rectangle a text takes, before moving. */
export function boxOf(ctx: Ctx, W: number, H: number, x: Title): { x: number; y: number; w: number; h: number; px: number; lines: string[]; k: number } {
  if (x.sticker) { const s = medirCapa(ctx as CanvasRenderingContext2D, layer(x), Math.min(W, H)) ?? { w: W, h: H }; return { x: s.w === W ? 0 : x.x * W - s.w / 2, y: s.h === H ? 0 : x.y * H - s.h / 2, ...s, px: 0, lines: [], k: 1 }; }
  const px = Math.min(W, H) * x.size, lines = x.text.split('\n');
  ctx.font = `800 ${px}px ${fontStack(x.font)}`;
  const pad = x.look === 'box' ? px * 0.35 : px * 0.1, wide = Math.max(...lines.map(l => ctx.measureText(l).width)) + pad * 2, k = Math.min(1, (W * 0.96) / wide), w = wide * k, h = (lines.length * px * 1.18 + pad * (x.look === 'box' ? 1 : 0)) * k;
  return { x: x.x * W - w / 2, y: x.y * H - h / 2, w, h, px, lines, k };
}

function drawTitle(ctx: Ctx, W: number, H: number, x: Title, t: number): void {
  if (x.sticker) return drawSticker(ctx, W, H, x, t);
  if (!x.text.trim()) return;
  const age = t - x.start, left = x.end - t, long = Math.min(0.45, (x.end - x.start) / 3), k = clamp(age / long, 0, 1), away = x.enter === 'none' ? 1 : clamp(left / Math.min(0.25, long), 0, 1);
  ctx.save();
  const b = boxOf(ctx, W, H, x), rise = x.enter === 'rise' ? (1 - out(k)) * b.px * 1.2 : 0, pop = x.enter === 'pop' ? 0.6 + 0.4 * (1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2) : 1;
  ctx.globalAlpha *= (x.enter === 'none' || x.enter === 'type' ? 1 : out(k)) * away;
  ctx.translate(b.x + b.w / 2, b.y + b.h / 2 + rise);
  ctx.scale(b.k * pop, b.k * pop);
  if (x.look === 'box') { ctx.fillStyle = dark(x.ink) ? 'rgba(255,255,255,.9)' : 'rgba(0,0,0,.74)'; ctx.beginPath(); ctx.roundRect(-b.w / b.k / 2, -b.h / b.k / 2, b.w / b.k, b.h / b.k, b.px * 0.24); ctx.fill(); }
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const letters = x.enter === 'type' ? Math.floor((age / Math.min((x.end - x.start) * 0.6, x.text.length * 0.06)) * x.text.length) : Infinity;
  let written = 0;
  b.lines.forEach((line, i) => {
    // Written letter by letter, the line keeps the place it will have when whole.
    const chars = [...line], shown = chars.slice(0, Math.max(0, letters - written)).join(''), y = (i - (b.lines.length - 1) / 2) * b.px * 1.18 + b.px * 0.04, from = -ctx.measureText(line).width / 2;
    written += chars.length;
    if (x.look === 'edge') { ctx.strokeStyle = dark(x.ink) ? '#fff' : '#000'; ctx.lineWidth = b.px * 0.16; ctx.strokeText(shown, from, y); }
    ctx.fillStyle = x.ink;
    ctx.fillText(shown, from, y);
  });
  ctx.restore();
}

/** One instant of the film. The preview and the export share it, so they always match. */
export function paint(ctx: Ctx, W: number, H: number, film: Film, spots: Spot[], t: number, look: Look): void {
  const on = onAt(spots, t);
  const draw = (s: Spot) => { const at = s.piece.start + (t - s.at) * s.piece.speed, pic = look(s.piece, at); if (pic) drawPiece(ctx, W, H, s.piece, pic, (t - s.at) / (s.end - s.at)); };
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  if (!on.length) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
  const next = on.at(-1), prev = on.length > 1 ? on[on.length - 2] : null;
  if (next && !prev) draw(next);
  else if (next && prev) {
    const k = clamp((t - next.at) / next.over, 0, 1), { join } = next.piece;
    const inBox = (x: number, w: number, f: () => void) => { ctx.save(); ctx.beginPath(); ctx.rect(x, 0, w, H); ctx.clip(); f(); ctx.restore(); };
    if (join === 'black' || join === 'white') {
      draw(k < 0.5 ? prev : next);
      ctx.globalAlpha = 1 - Math.abs(k * 2 - 1);
      ctx.fillStyle = join === 'black' ? '#000' : '#fff';
      ctx.fillRect(0, 0, W, H);
    } else if (join === 'slide') {
      const x = W * (1 - ease(k));
      ctx.save(); ctx.translate(x - W, 0); inBox(0, W, () => draw(prev)); ctx.restore();
      ctx.save(); ctx.translate(x, 0); inBox(0, W, () => draw(next)); ctx.restore();
    } else if (join === 'wipe') {
      draw(prev);
      inBox(0, W * ease(k), () => draw(next));
    } else {
      draw(prev);
      ctx.save();
      ctx.globalAlpha = ease(k);
      if (join === 'zoom') { const z = 1 + 0.25 * (1 - out(k)); ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2); }
      draw(next);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  for (const x of film.titles) if (t >= x.start && t < x.end) drawTitle(ctx, W, H, x, t);
}
