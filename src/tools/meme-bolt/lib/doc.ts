import type { Meme, Sticker, Words } from '../types';
import type { Slot, Template } from './templates';
import { INK } from './cast';

let n = 0;
export const newId = (): string => `l${Date.now().toString(36)}${(n++).toString(36)}`;
const LOUD = { color: '#ffffff', line: INK, lineWidth: 9, font: 'Anton', caps: true } as const, QUIET = { color: INK, line: INK, lineWidth: 0, font: 'Bricolage Grotesque', caps: false } as const;

export function makeText(text: string, x = 50, y = 11, more: Partial<Words> = {}): Words {
  return { id: newId(), kind: 'text', text, x, y, w: 92, h: 22, size: 10, turn: 0, opacity: 1, align: 'center', back: '', ...LOUD, ...more };
}
export const quietText = (text: string, x: number, y: number, more: Partial<Words> = {}): Words => makeText(text, x, y, { ...QUIET, ...more });
export const makeSticker = (art: string, size = 24): Sticker => ({ id: newId(), kind: 'sticker', art, x: 50, y: 50, size, color: '#ff3b4e', flip: false, turn: 0, opacity: 1 });
const slotText = (s: Slot, text: string) => (s.on === 'paper' ? quietText : makeText)(text, s.x, s.y, { w: s.w, h: s.h, size: s.size, ...(s.color ? { color: s.color, lineWidth: 0, font: 'Bricolage Grotesque', caps: false } : {}) });
export const fromTemplate = (q: Template, texts: string[]): Meme => ({ width: q.width, height: q.height, top: 0, bottom: 0, paper: '#ffffff', whole: false, layers: q.slots.map((s, i) => slotText(s, texts[i] ?? '')) });
export function fromPicture(width: number, height: number, texts: [string, string]): Meme {
  const k = Math.min(1, 2400 / Math.max(width, height));
  return { width: Math.round(width * k), height: Math.round(height * k), top: 0, bottom: 0, paper: '#ffffff', whole: false, layers: [makeText(texts[0], 50, 11), makeText(texts[1], 50, 89)] };
}
export const blankDoc = (width: number, height: number, paper: string): Meme => ({ width, height, top: 0, bottom: 0, paper, whole: false, layers: [] });
