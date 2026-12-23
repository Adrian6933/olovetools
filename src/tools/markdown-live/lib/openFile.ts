import { readText } from '../../../lib/readText';
import { toMarkdown } from './fromHtml';
import { readTable, tableText, textToCell } from './table';

export const OPENS = '.md,.markdown,.mdx,.txt,.docx,.html,.htm,.csv,.tsv,.odt,.rtf,.pdf,text/*';
/** Any document as Markdown. */
export async function openFile(f: File): Promise<string> {
  const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'docx') return (await import('./fromDocx')).docxToMarkdown(f);
  const text = await readText(f); if (ext === 'html' || ext === 'htm') return toMarkdown(text);
  if (ext === 'csv' || ext === 'tsv') { const x = readTable(text); if (x) return `${tableText({ rows: x.rows.map(r => r.map(textToCell)), align: x.align })}\n`; }
  return text;
}
/** A picture small enough to travel inside the document. */
export async function shrink(f: Blob, side = 1400): Promise<string> {
  const read = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(b); });
  if ((f.type === 'image/gif' || f.type === 'image/svg+xml') && f.size < 1_500_000) return read(f);
  const b = await createImageBitmap(f), k = Math.min(1, side / Math.max(b.width, b.height)); if (k === 1 && f.size < 200_000 && /png|jpe?g|webp/.test(f.type)) { b.close(); return read(f); }
  const c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height); b.close();
  const small = c.toDataURL('image/webp', 0.86); return small.startsWith('data:image/webp') ? small : c.toDataURL('image/png');
}
