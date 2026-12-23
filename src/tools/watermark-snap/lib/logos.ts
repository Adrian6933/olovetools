import type { LogoAsset } from '../types';

/** A logo or signature as it is remembered between visits. */
export interface Logo { id: string; name: string; data: string }
/** What a layer asks of its logo: the same drawing in one colour, or without its white background. */
export interface Look { tint: string; clear: boolean }
export const keyFor = (id: string, l: Look) => `${id}~${l.tint}~${l.clear ? 1 : 0}`;
export const lookOf = (key: string): Look & { id: string } => { const [id, tint = '', clear] = key.split('~'); return { id, tint, clear: clear === '1' }; };

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('logo')); i.src = src; });
/** Shrinks an uploaded logo to something small enough to remember. SVG is painted large, so it stays sharp. */
export async function readLogo(file: Blob, name: string): Promise<Logo> {
  const url = URL.createObjectURL(file);
  try {
    const i = await load(url), w = i.naturalWidth || 800, h = i.naturalHeight || 800, k = (/svg/.test(file.type) ? 1200 : Math.min(1200, Math.max(w, h))) / Math.max(w, h), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height);
    return { id: crypto.randomUUID().slice(0, 8), name, data: c.toDataURL('image/webp', 0.92) };
  } finally { URL.revokeObjectURL(url); }
}
export async function buildAsset(logo: Logo, look: Look): Promise<LogoAsset> {
  const i = await load(logo.data), c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(i, 0, 0);
  if (look.clear) { const d = g.getImageData(0, 0, c.width, c.height), p = d.data; for (let k = 0; k < p.length; k += 4) { const low = Math.min(p[k], p[k + 1], p[k + 2]); if (low > 205) p[k + 3] = Math.min(p[k + 3], Math.max(0, (250 - low) * 5.6)); } g.putImageData(d, 0, 0); }
  if (look.tint) { g.globalCompositeOperation = 'source-in'; g.fillStyle = look.tint; g.fillRect(0, 0, c.width, c.height); }
  return { id: keyFor(logo.id, look), name: logo.name, bitmap: await createImageBitmap(c), width: c.width, height: c.height };
}
