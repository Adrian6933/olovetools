import type { Bytes, Deck, Finish, Order, Sheet, Source } from '../types';
import { blobOf, canvasOf, paintPage } from './sources';

export interface Output { name: string; blob: Blob }
/** The pages of the deck, separated wherever there is a cut. */
export function piecesOf(sheets: Sheet[]): Sheet[][] { const all: Sheet[][] = [[]]; for (const s of sheets) { all.at(-1)!.push(s); if (s.cut) all.push([]); } return all.filter(p => p.length); }
export const isStruck = (s: Sheet) => s.marks.some(m => m.kind === 'box' && m.look === 'redact');

/** The struck out page as a picture: what was under the black is gone, not covered. */
async function flatten(sheet: Sheet, s: Source | undefined): Promise<Bytes> {
  const width = Math.min(2600, Math.max(1240, sheet.w * 2.8)), k = width / sheet.w; let c: HTMLCanvasElement;
  if (s?.kind === 'pdf') c = await paintPage(s.doc!, sheet.page, width); else { c = canvasOf(width, sheet.h * k); const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); if (s) { const img = await createImageBitmap(new Blob([s.bytes], { type: s.type })), f = Math.min(c.width / img.width, c.height / img.height); g.drawImage(img, (c.width - img.width * f) / 2, (c.height - img.height * f) / 2, img.width * f, img.height * f); } }
  const g = c.getContext('2d')!; for (const m of sheet.marks) if (m.kind === 'box' && m.look === 'redact') { g.save(); g.scale(k, k); g.translate(m.x, m.y); g.rotate((-m.turn * Math.PI) / 180); g.fillStyle = '#000'; g.fillRect(0, 0, m.w, m.h); g.restore(); }
  return { bytes: await (await blobOf(c, 'image/jpeg', 0.9)).arrayBuffer(), type: 'image/jpeg' };
}

type Reply = { share?: number; files?: Uint8Array[]; pictures?: { bytes: Uint8Array; type: string }[]; error?: string };
function ask(message: unknown, signal: AbortSignal, onProgress?: (share: number) => void): Promise<Reply> {
  const worker = new Worker(new URL('./build.worker.ts', import.meta.url), { type: 'module' });
  return new Promise<Reply>((ok, no) => {
    const stop = () => no(new DOMException('Stopped', 'AbortError')); if (signal.aborted) return stop(); signal.addEventListener('abort', stop, { once: true });
    worker.onmessage = ({ data }: MessageEvent<Reply>) => { if (data.share !== undefined) onProgress?.(data.share); else if (data.error) no(new Error(data.error)); else ok(data); }; worker.onerror = e => no(new Error(e.message)); worker.postMessage(message);
  }).finally(() => worker.terminate());
}

export async function makePdfs(deck: Deck, pieces: Sheet[][], sources: Map<string, Source>, finish: Finish, signal: AbortSignal, onProgress: (share: number) => void): Promise<Uint8Array[]> {
  const sheets = pieces.flat(), flat: Record<string, Bytes> = {}, images: Record<string, Bytes> = {}, used = new Set(sheets.map(s => s.source)); const struck = sheets.filter(isStruck);
  for (const [i, s] of struck.entries()) { signal.throwIfAborted(); flat[s.id] = await flatten(s, sources.get(s.source ?? '')); onProgress((i / struck.length) * 0.2); }
  for (const s of sheets) for (const m of s.marks) if (m.kind === 'image' && !images[m.src]) { const b = await (await fetch(m.src)).blob(); images[m.src] = { bytes: await b.arrayBuffer(), type: b.type }; }
  const order: Order = { pieces, answers: deck.answers, finish, flat, images, sources: [...sources.values()].filter(s => used.has(s.id)).map(({ id, kind, type, bytes, password, fields }) => ({ id, kind, type, bytes, password, fields })) }, from = struck.length ? 0.2 : 0;
  return (await ask({ job: 'build', order }, signal, share => onProgress(from + share * (1 - from)))).files!;
}
export async function innerPhotos(pdf: Uint8Array, signal: AbortSignal): Promise<Blob[]> { return (await ask({ job: 'pictures', pdf: pdf.buffer }, signal)).pictures!.map(p => new Blob([p.bytes as BlobPart], { type: p.type })); }

export async function pagesToPictures(pdf: Uint8Array, type: 'image/jpeg' | 'image/png', dpi: number, signal: AbortSignal, onProgress: (share: number) => void): Promise<Blob[]> {
  const { openDocument } = await import('../../../lib/pdfjs'), doc = await openDocument(pdf), out: Blob[] = [];
  try { for (let i = 0; i < doc.numPages; i++) { signal.throwIfAborted(); const v = (await doc.getPage(i + 1)).getViewport({ scale: 1 }), width = Math.min((v.width / 72) * dpi, Math.sqrt((3.2e7 * v.width) / v.height)), c = await paintPage(doc, i, width); out.push(await blobOf(c, type, 0.9)); c.width = 0; onProgress((i + 1) / doc.numPages); } } finally { await doc.loadingTask.destroy(); }
  return out;
}
