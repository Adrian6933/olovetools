import { rotatedBounds, type RelRect } from './render';

/** One picture's framing. `rect` is relative to the bounding box of the turned image. */
export interface Frame { turn: 0 | 90 | 180 | 270; tilt: number; flipX: boolean; flipY: boolean; rect: RelRect }
export interface Size { width: number; height: number }
export const FULL: RelRect = { x: 0, y: 0, width: 1, height: 1 };
export const NEW_FRAME: Frame = { turn: 0, tilt: 0, flipX: false, flipY: false, rect: FULL };
export const angleOf = (f: Frame) => f.turn + f.tilt;
export const boundsOf = (s: Size, f: Frame): Size => rotatedBounds(s.width, s.height, angleOf(f));
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

/** True when all four corners of the crop fall on the picture, not on the empty wedges a tilt leaves. */
function inside(r: RelRect, s: Size, f: Frame): boolean {
  const b = boundsOf(s, f), a = (-angleOf(f) * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a), e = 0.6;
  return [[r.x, r.y], [r.x + r.width, r.y], [r.x, r.y + r.height], [r.x + r.width, r.y + r.height]].every(([u, v]) => { const x = (u - 0.5) * b.width, y = (v - 0.5) * b.height; return Math.abs(x * cos - y * sin) <= s.width / 2 + e && Math.abs(x * sin + y * cos) <= s.height / 2 + e; });
}
/** Shrinks the crop around its centre until no empty corner shows. */
export function keepInside(r: RelRect, s: Size, f: Frame): RelRect {
  const rect = { ...r, x: clamp(r.x, 0, 1 - r.width), y: clamp(r.y, 0, 1 - r.height) };
  if (inside(rect, s, f)) return rect;
  let cx = rect.x + rect.width / 2, cy = rect.y + rect.height / 2;
  const at = (k: number): RelRect => ({ x: cx - (rect.width * k) / 2, y: cy - (rect.height * k) / 2, width: rect.width * k, height: rect.height * k });
  for (let i = 0; i < 20 && !inside(at(0.3), s, f); i++) { cx += (0.5 - cx) * 0.25; cy += (0.5 - cy) * 0.25; }
  let lo = 0.02, hi = 1;
  for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (inside(at(m), s, f)) lo = m; else hi = m; }
  return at(lo);
}
/** Largest crop of a given proportion around the current centre. */
export function withRatio(f: Frame, s: Size, ratio: number | null, from: RelRect = FULL): Frame {
  if (!ratio) return { ...f, rect: keepInside(from, s, f) };
  const b = boundsOf(s, f), k = (ratio * b.height) / b.width; // width/height wanted, in relative units
  let width = from.width, height = width / k;
  if (height > from.height) { height = from.height; width = height * k; }
  return { ...f, rect: keepInside({ x: from.x + (from.width - width) / 2, y: from.y + (from.height - height) / 2, width, height }, s, f) };
}
/** Changes the tilt keeping the crop's size in pixels, so a square stays a square. */
export function straighten(f: Frame, s: Size, tilt: number): Frame {
  const a = boundsOf(s, f), next = { ...f, tilt }, b = boundsOf(s, next), k = Math.min(1, b.width / (f.rect.width * a.width), b.height / (f.rect.height * a.height));
  const width = (f.rect.width * a.width * k) / b.width, height = (f.rect.height * a.height * k) / b.height;
  return { ...next, rect: keepInside({ x: f.rect.x + (f.rect.width - width) / 2, y: f.rect.y + (f.rect.height - height) / 2, width, height }, s, next) };
}
export const quarter = (f: Frame, dir: 1 | -1): Frame => {
  const { x, y, width, height } = f.rect;
  return { ...f, turn: ((f.turn + dir * 90 + 360) % 360) as Frame['turn'], rect: dir > 0 ? { x: 1 - y - height, y: x, width: height, height: width } : { x: y, y: 1 - x - width, width: height, height: width } };
};
/** Mirrors what is on screen, whatever the rotation. */
export const mirror = (f: Frame, axis: 'x' | 'y'): Frame => ({ ...f, turn: ((360 - f.turn) % 360) as Frame['turn'], tilt: -f.tilt, flipX: axis === 'x' ? !f.flipX : f.flipX, flipY: axis === 'y' ? !f.flipY : f.flipY, rect: axis === 'x' ? { ...f.rect, x: 1 - f.rect.x - f.rect.width } : { ...f.rect, y: 1 - f.rect.y - f.rect.height } });
export const pixelsOf = (f: Frame, s: Size): Size => { const b = boundsOf(s, f); return { width: Math.max(1, Math.round(f.rect.width * b.width)), height: Math.max(1, Math.round(f.rect.height * b.height)) }; };
export const RATIOS: Array<[string, number]> = [['1:1', 1], ['4:5', 4 / 5], ['9:16', 9 / 16], ['16:9', 16 / 9], ['3:4', 3 / 4], ['4:3', 4 / 3], ['2:3', 2 / 3], ['3:2', 3 / 2], ['21:9', 21 / 9]];
/** name (a dictionary key, or a brand name as it is), width, height, dots per inch */
export const SIZES: Array<[string, number, number, number?]> = [['presetIgPost', 1080, 1080], ['presetIgPortrait', 1080, 1350], ['presetIgStory', 1080, 1920], ['presetYtThumb', 1280, 720], ['presetXHeader', 1500, 500], ['presetLiBanner', 1584, 396], ['Facebook', 1640, 624], ['Twitch', 1200, 480], ['Discord', 960, 540], ['presetAvatar', 512, 512], ['presetOg', 1200, 630], ['presetFhd', 1920, 1080], ['presetId', 413, 531, 300], ['presetIdUs', 600, 600, 300], ['presetA4', 2480, 3508, 300], ['10 × 15 cm', 1181, 1772, 300]];
