import type { PDFDocumentProxy } from 'pdfjs-dist';
import { decodeFile, isSupportedImage } from '../../../lib/decodeImage';
import { apply, type Matrix } from './geometry';
import type { Field, Sheet, Size, Source } from '../types';

const pdfjs = () => import('../../../lib/pdfjs');
export const newId = () => Math.random().toString(36).slice(2, 10);
export const isPdf = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
export const isPhoto = (f: File) => isSupportedImage(f);
export const PHOTO_WIDTH = 595, PHOTO_MAX = 4000;

/** Thrown when a file asks for a password; `wrong` once one has been tried. */
export class Locked extends Error { constructor(readonly wrong: boolean) { super('locked'); } }

async function fieldsOf(doc: PDFDocumentProxy): Promise<Field[]> {
  if (!(await doc.getFieldObjects().catch(() => null))) return [];
  const all: Field[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i), view = page.getViewport({ scale: 1 });
    for (const a of await page.getAnnotations()) {
      if (a.subtype !== 'Widget' || a.readOnly || a.hidden || !a.fieldName || a.pushButton || a.fieldType === 'Sig') continue;
      const at = view.transform as Matrix, [x1, y1] = apply(at, a.rect[0], a.rect[1]), [x2, y2] = apply(at, a.rect[2], a.rect[3]), kind = a.fieldType === 'Tx' ? 'text' : a.fieldType === 'Ch' ? 'choice' : a.radioButton ? 'radio' : a.checkBox ? 'check' : null; if (!kind) continue;
      const on = String(a.buttonValue ?? a.exportValue ?? 'Yes'), now = Array.isArray(a.fieldValue) ? a.fieldValue[0] : a.fieldValue;
      all.push({ name: a.fieldName, kind, page: i - 1, x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1), lines: !!a.multiLine, size: a.defaultAppearanceData?.fontSize || 0, options: (a.options ?? []).map((o: { displayValue: string; exportValue: string }) => ({ label: o.displayValue, value: o.displayValue || o.exportValue })), value: kind === 'check' ? !!now && now !== 'Off' : String(now ?? ''), on });
    }
  }
  return all;
}

export async function openPdf(file: File, password?: string): Promise<Source> {
  const bytes = await file.arrayBuffer(), { openDocument, passwordTrouble } = await pdfjs(); let doc: PDFDocumentProxy;
  try { doc = await openDocument(new Uint8Array(bytes.slice(0)), password); } catch (e) { const lock = passwordTrouble(e); if (lock) throw new Locked(lock.wrong); throw e; }
  const sizes: Size[] = [];
  for (let i = 1; i <= doc.numPages; i++) { const v = (await doc.getPage(i)).getViewport({ scale: 1 }); sizes.push({ w: v.width, h: v.height }); }
  return { id: newId(), name: file.name, kind: 'pdf', type: 'application/pdf', bytes, password, sizes, fields: await fieldsOf(doc), doc };
}

const blobOf = (c: HTMLCanvasElement | OffscreenCanvas, type: string, quality?: number): Promise<Blob> => ('convertToBlob' in c ? c.convertToBlob({ type, quality }) : new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('canvas'))), type, quality)));
const canvasOf = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

async function photo(name: string, blob: Blob, w: number, h: number, from?: string): Promise<Source> {
  return { id: newId(), name, kind: 'photo', type: blob.type, bytes: await blob.arrayBuffer(), sizes: [{ w, h }], fields: [], url: URL.createObjectURL(blob), from };
}
export async function openPhoto(file: File): Promise<Source> {
  const { bitmap } = await decodeFile(file, 2000), { width, height } = bitmap, k = Math.min(1, PHOTO_MAX / Math.max(width, height)), c = canvasOf(width * k, height * k), g = c.getContext('2d')!;
  const png = /(png|svg|gif|webp|bmp)/i.test(file.type || file.name.split('.').at(-1)!) && width * height < 3e6; if (!png) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); } g.imageSmoothingQuality = 'high'; g.drawImage(bitmap, 0, 0, c.width, c.height); bitmap.close();
  return photo(file.name, await blobOf(c, png ? 'image/png' : 'image/jpeg', 0.92), width, height);
}
/** Evens out the light on a photographed page: white paper, dark ink, no shadow of the phone. */
export async function scanned(s: Source): Promise<Source> {
  const img = await createImageBitmap(new Blob([s.bytes], { type: s.type })), { width: w, height: h } = img, c = canvasOf(w, h), g = c.getContext('2d', { willReadFrequently: true })!; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0); img.close();
  const px = g.getImageData(0, 0, w, h), d = px.data, cell = Math.max(8, Math.round(Math.max(w, h) / 40)), cw = Math.ceil(w / cell), ch = Math.ceil(h / cell), paper = canvasOf(cw, ch), pg = paper.getContext('2d')!, light = pg.createImageData(cw, ch);
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const best = [0, 0, 0].map(() => new Uint32Array(64)); let n = 0; for (let y = j * cell; y < Math.min(h, (j + 1) * cell); y += 2) for (let x = i * cell; x < Math.min(w, (i + 1) * cell); x += 2) { const p = (y * w + x) * 4; for (let k = 0; k < 3; k++) best[k][d[p + k] >> 2]++; n++; } for (let k = 0; k < 3; k++) { let left = n * 0.12, v = 63; while (v > 0 && (left -= best[k][v]) > 0) v--; light.data[(j * cw + i) * 4 + k] = Math.max(48, v * 4 + 3); } light.data[(j * cw + i) * 4 + 3] = 255; }
  pg.putImageData(light, 0, 0); const wide = canvasOf(w, h), wg = wide.getContext('2d', { willReadFrequently: true })!; wg.imageSmoothingQuality = 'high'; wg.drawImage(paper, 0, 0, w, h); const l = wg.getImageData(0, 0, w, h).data;
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) { const v = Math.min(1, d[i + k] / l[i + k]); d[i + k] = 255 * Math.min(1, Math.max(0, (v - 0.18) / 0.72)) ** 1.15; }
  g.putImageData(px, 0, 0); return photo(s.name, await blobOf(c, 'image/jpeg', 0.88), s.sizes[0].w, s.sizes[0].h, s.id);
}

export type Paper = 'photo' | 'a4' | 'letter';
const PAPERS = { a4: { w: 595.28, h: 841.89 }, letter: { w: 612, h: 792 } };
/** A photo page is as wide as a normal sheet, or a whole sheet with the photo inside. */
export function photoSize({ w, h }: Size, paper: Paper): Size { if (paper === 'photo') { const k = PHOTO_WIDTH / Math.min(w, h); return { w: w * k, h: h * k }; } const p = PAPERS[paper]; return w > h ? { w: p.h, h: p.w } : p; }
export const sheetsOf = (s: Source, paper: Paper): Sheet[] => s.sizes.map((size, page) => ({ id: newId(), source: s.id, page, ...(s.kind === 'photo' ? photoSize(size, paper) : size), turn: 0, marks: [], cut: false }));

// ── Pictures of pages ────────────────────────────────────────────────────────
const cache = new Map<string, Promise<string>>(), waiting: (() => void)[] = []; let busy = 0;
const turnTaking = async () => { if (busy >= 2) await new Promise<void>(ok => waiting.unshift(ok)); busy++; };
const done = () => { busy--; waiting.shift()?.(); };

export async function paintPage(doc: PDFDocumentProxy, page: number, width: number): Promise<HTMLCanvasElement> {
  const p = await doc.getPage(page + 1), one = p.getViewport({ scale: 1 }), viewport = p.getViewport({ scale: width / one.width }), canvas = canvasOf(viewport.width, viewport.height);
  await p.render({ canvas, viewport, background: '#ffffff' }).promise; return canvas;
}
/** An address for the picture of a page at least `width` dots wide, remembered while the file is open. */
export function pageImage(s: Source, page: number, width: number): Promise<string> {
  if (s.kind === 'photo') return Promise.resolve(s.url!);
  const step = width <= 360 ? 360 : width <= 900 ? 900 : width <= 1600 ? 1600 : 2400, key = `${s.id}:${page}:${step}`;
  if (!cache.has(key)) cache.set(key, (async () => { await turnTaking(); try { const c = await paintPage(s.doc!, page, step), url = URL.createObjectURL(await blobOf(c, step > 900 ? 'image/png' : 'image/webp', 0.86)); c.width = 0; return url; } catch (e) { cache.delete(key); throw e; } finally { done(); } })());
  return cache.get(key)!;
}
export function forget(sources: Iterable<Source>): void {
  for (const s of sources) { if (s.url) URL.revokeObjectURL(s.url); void s.doc?.loadingTask.destroy(); for (const [key, url] of cache) if (key.startsWith(`${s.id}:`)) { void url.then(u => URL.revokeObjectURL(u), () => undefined); cache.delete(key); } }
}
/** True when there is practically nothing on the page. */
export async function isBlank(s: Source, page: number): Promise<boolean> {
  if (s.kind === 'photo') return false; const c = await paintPage(s.doc!, page, 160), d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let ink = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 690) ink++; return ink < c.width * c.height * 0.0012;
}
const words = new Map<string, Promise<string>>(), fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export async function pageHas(s: Source, page: number, what: string): Promise<boolean> {
  if (!s.doc) return false; const key = `${s.id}:${page}`; if (!words.has(key)) words.set(key, s.doc.getPage(page + 1).then(p => p.getTextContent()).then(c => fold(c.items.map(i => ('str' in i ? i.str + (i.hasEOL ? ' ' : '') : '')).join(''))));
  return (await words.get(key)!).includes(fold(what));
}
export { blobOf, canvasOf };
