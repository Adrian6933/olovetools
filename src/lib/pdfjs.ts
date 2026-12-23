import * as pdfjs from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import worker from 'pdfjs-dist/build/pdf.worker.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = worker;

/** Asian character maps, the fourteen standard fonts and the JPEG 2000 / JBIG2 decoders, each fetched only when a file needs it. */
const files = import.meta.glob<string>(
  ['/node_modules/pdfjs-dist/cmaps/*.bcmap', '/node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}', '/node_modules/pdfjs-dist/wasm/{jbig2,openjpeg,qcms_bg}.wasm'],
  { eager: true, query: '?url&no-inline', import: 'default' },
);
const urls = new Map(Object.entries(files).map(([path, url]) => [path.split('/').pop()!, url]));

class AssetFactory {
  async fetch({ filename }: { kind: string; filename: string }): Promise<Uint8Array> {
    const url = urls.get(filename) ?? urls.get(`${filename}.bcmap`);
    if (!url) throw new Error(`Missing PDF asset: ${filename}`);
    const answer = await fetch(url); if (!answer.ok) throw new Error(`Missing PDF asset: ${filename}`);
    return new Uint8Array(await answer.arrayBuffer());
  }
}

/** `data` is handed over to the worker, so pass a copy when it is needed afterwards. */
export async function openDocument(data: Uint8Array, password?: string): Promise<PDFDocumentProxy> {
  return pdfjs.getDocument({ data, password, BinaryDataFactory: AssetFactory, useWorkerFetch: false } as Parameters<typeof pdfjs.getDocument>[0]).promise;
}
/** Undefined when the error is not about a password; otherwise whether one was tried and failed. */
export const passwordTrouble = (e: unknown): { wrong: boolean } | undefined => (e instanceof pdfjs.PasswordException ? { wrong: e.code === pdfjs.PasswordResponses.INCORRECT_PASSWORD } : undefined);
