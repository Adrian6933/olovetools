import { decodeFile } from '../../../lib/decodeImage';
import { fileOf, keepFile } from './boards';
import { newId } from './geo';

const MOST = 2400;
const bitmaps = new Map<string, ImageBitmap | HTMLCanvasElement>(), asked = new Set<string>();

/** A picture of the board, asking for it the first time. */
export function picture(id: string, ready: () => void): CanvasImageSource | undefined {
  const b = bitmaps.get(id);
  if (!b && !asked.has(id)) { asked.add(id); void fileOf(id).then(async f => { if (f) { bitmaps.set(id, await createImageBitmap(f)); ready(); } }).catch(() => undefined); }
  return b;
}
/** Waits for all of them, for a download that must not have holes. */
export const allPictures = (ids: string[]): Promise<unknown> => Promise.all(ids.filter(i => !bitmaps.has(i)).map(async i => { const f = await fileOf(i); if (f) bitmaps.set(i, await createImageBitmap(f)); }));

/** Keeps a picture at a size a board can carry, and says how big it is. */
export async function addPicture(file: Blob): Promise<{ id: string; w: number; h: number }> {
  const { bitmap } = await decodeFile(file instanceof File ? file : new File([file], 'image', { type: file.type })), k = Math.min(1, MOST / Math.max(bitmap.width, bitmap.height)), id = newId();
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(bitmap.width * k), height: Math.round(bitmap.height * k) });
  c.getContext('2d')!.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmaps.set(id, c);
  const small = k === 1 && /^image\/(png|jpeg|webp|gif)$/.test(file.type) ? file : await new Promise<Blob | null>(ok => c.toBlob(ok, 'image/webp', 0.9));
  if (small) await keepFile(id, small);
  return { id, w: c.width, h: c.height };
}
export const asUrl = async (id: string): Promise<string | undefined> => { const f = await fileOf(id); return f && new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => ok(undefined); r.readAsDataURL(f); }); };
/** Pictures that came inside a board file. */
export async function takePictures(all: Record<string, unknown>): Promise<void> { for (const [id, url] of Object.entries(all)) if (typeof url === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,/.test(url)) await keepFile(id, await (await fetch(url)).blob()); }
