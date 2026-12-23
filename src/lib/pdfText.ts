import * as pdfjs from 'pdfjs-dist';
import worker from 'pdfjs-dist/build/pdf.worker.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = worker;
/** The text of a PDF, line by line; pages are separated by a blank line. */
export async function openPdf(data: Uint8Array): Promise<string> {
  const task = pdfjs.getDocument({ data }), doc = await task.promise, pages: string[] = [];
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      const { items } = await (await doc.getPage(i)).getTextContent(); let text = '', y: number | null = null, end = 0;
      for (const it of items) { if (!('str' in it)) continue; const [, , , , x, at] = it.transform as number[]; if (y !== null && Math.abs(at - y) > 2) text += '\n'; else if (text && x - end > 1 && !/\s$/.test(text) && !/^\s/.test(it.str)) text += ' '; text += it.str; if (it.str) { y = at; end = x + it.width; } }
      pages.push(text.replace(/\n{2,}/g, '\n').trim());
    }
  } finally { await task.destroy(); }
  return pages.join('\n\n').trim();
}
