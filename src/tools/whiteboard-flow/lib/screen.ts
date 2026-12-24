import type { Desk } from './desk';
import { boxOf, grown, meets } from './geo';
import { DAY, NIGHT, PAPER, dress, type Mark } from './look';
import { paint, stacked, type Pictures } from './paint';
import { grips, marked, ports } from './hand';
import type { Item, Rect } from './types';

const FADE = 900;
type Cache = WeakMap<Item, { key: string; marks: Mark[] }>;

/**
 * Draws one frame of the board. Says whether something is still fading.
 * With `slide`, only that part is shown, without anything to edit.
 */
export function drawScreen(g: CanvasRenderingContext2D, desk: Desk, night: boolean, accent: string, pictures: Pictures, cache: Cache, slide: Rect | null = null): boolean {
  const { view: v, over } = desk, dpr = g.canvas.width / desk.size.w, tones = night ? NIGHT : DAY;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = night ? PAPER.night : PAPER.day;
  g.fillRect(0, 0, desk.size.w, desk.size.h);
  if (!slide) {
    let gap = 24 * v.k;
    while (gap < 16) gap *= 2;
    while (gap > 56) gap /= 2;
    g.fillStyle = night ? '#34343a' : '#d9d9e0';
    for (let x = ((v.x % gap) + gap) % gap; x < desk.size.w; x += gap) for (let y = ((v.y % gap) + gap) % gap; y < desk.size.h; y += gap) g.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
  }
  g.setTransform(dpr * v.k, 0, 0, dpr * v.k, dpr * v.x, dpr * v.y);
  const seen = grown(desk.seen, 40), hand = desk.doc.hand, key = `${night}${hand}`, how = { tones, night, ruler: desk.ruler, find: desk.find, editing: desk.editing };
  for (const i of stacked(desk.items)) {
    if (!meets(grown(boxOf(i, desk.find), i.size * 8), seen)) continue;
    let made = cache.get(i);
    // An arrow depends on what it is stuck to, so it is worked out each time.
    if (i.kind === 'arrow' || i.id === desk.editing || made?.key !== key) { made = { key: i.id === desk.editing ? '' : key, marks: dress(i, how) }; cache.set(i, made); }
    if (over.doomed.has(i.id)) g.globalAlpha = 0.25;
    paint(g, made.marks, hand, pictures);
    g.globalAlpha = 1;
  }

  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const X = (x: number) => x * v.k + v.x, Y = (y: number) => y * v.k + v.y;
  if (slide) { const x = X(slide.x), y = Y(slide.y), r = x + slide.w * v.k, b = y + slide.h * v.k, { w, h } = desk.size; g.fillStyle = night ? '#000' : '#e9e9ee'; g.fillRect(0, 0, w, Math.max(0, y)); g.fillRect(0, b, w, Math.max(0, h - b)); g.fillRect(0, 0, Math.max(0, x), h); g.fillRect(r, 0, Math.max(0, w - r), h); }
  g.strokeStyle = accent;
  g.lineWidth = 1.5;
  if (over.aim) { const i = desk.find(over.aim); if (i) { g.lineWidth = 3; g.strokeRect(X(i.x) - 5, Y(i.y) - 5, i.w * v.k + 10, i.h * v.k + 10); g.lineWidth = 1.5; } }
  if (!slide) {
    if (desk.selected.size > 1) for (const i of desk.chosen) { const r = boxOf(i, desk.find); g.globalAlpha = 0.5; g.strokeRect(X(r.x), Y(r.y), r.w * v.k, r.h * v.k); g.globalAlpha = 1; }
    const r = marked(desk), arrow = desk.selected.size === 1 && desk.chosen[0]?.kind === 'arrow';
    if (r && !arrow) g.strokeRect(X(r.x), Y(r.y), r.w * v.k, r.h * v.k);
    for (const { at } of grips(desk)) { g.beginPath(); g.arc(X(at.x), Y(at.y), 5.5, 0, 7); g.fillStyle = '#fff'; g.fill(); g.stroke(); }
    if (!over.guides.length) for (const { at } of ports(desk)) { const x = X(at.x), y = Y(at.y); g.beginPath(); g.arc(x, y, 8, 0, 7); g.fillStyle = accent; g.fill(); g.strokeStyle = night ? '#000' : '#fff'; g.beginPath(); g.moveTo(x - 3.5, y); g.lineTo(x + 3.5, y); g.moveTo(x, y - 3.5); g.lineTo(x, y + 3.5); g.stroke(); g.strokeStyle = accent; }
  }
  for (const u of over.guides) { g.beginPath(); if (u.x !== undefined) { g.moveTo(X(u.x), Y(u.a)); g.lineTo(X(u.x), Y(u.b)); } else { g.moveTo(X(u.a), Y(u.y!)); g.lineTo(X(u.b), Y(u.y!)); } g.stroke(); }
  if (over.band) { const b = over.band; g.globalAlpha = 0.12; g.fillStyle = accent; g.fillRect(X(b.x), Y(b.y), b.w * v.k, b.h * v.k); g.globalAlpha = 1; g.strokeRect(X(b.x), Y(b.y), b.w * v.k, b.h * v.k); }

  const now = performance.now();
  over.trail = over.trail.filter(p => now - p.at < FADE);
  g.strokeStyle = '#ff3b30';
  g.lineCap = 'round';
  over.trail.forEach((p, i, all) => { const o = all[i - 1]; if (!o || p.at - o.at > 120) return; const k = 1 - (now - p.at) / FADE; g.globalAlpha = k; g.lineWidth = 2 + 5 * k; g.beginPath(); g.moveTo(X(o.x), Y(o.y)); g.lineTo(X(p.x), Y(p.y)); g.stroke(); });
  g.globalAlpha = 1;
  return over.trail.length > 0;
}
export const newCache = (): Cache => new WeakMap();
