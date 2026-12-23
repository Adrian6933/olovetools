/** Opens what people actually have (plain text, Word, OpenDocument, PDF) as plain text. */
export const TEXT_FILES = '.txt,.md,.markdown,.csv,.tsv,.log,.json,.xml,.html,.htm,.css,.scss,.js,.mjs,.jsx,.ts,.tsx,.vue,.svelte,.astro,.py,.rb,.php,.go,.rs,.java,.kt,.swift,.c,.h,.cpp,.hpp,.cs,.sql,.sh,.yml,.yaml,.toml,.ini,.conf,.srt,.vtt,.svg,.rtf,.docx,.odt,.pdf,text/*';
export class NotText extends Error {}

const office = async (file: File, inner: string, para: string): Promise<string> => {
  const { default: JSZip } = await import('jszip'), zip = await JSZip.loadAsync(await file.arrayBuffer()), entry = zip.file(inner); if (!entry) throw new NotText();
  const xml = new DOMParser().parseFromString(await entry.async('string'), 'application/xml'), out: string[] = [];
  const walk = (n: Node): string => { let s = ''; for (const c of Array.from(n.childNodes)) { const name = c.nodeName; if (c.nodeType === 3) s += name === '#text' && (inner !== 'word/document.xml' || c.parentNode?.nodeName === 'w:t') ? c.nodeValue : ''; else if (name === 'w:tab' || name === 'text:tab') s += '\t'; else if (name === 'w:br' || name === 'text:line-break') s += '\n'; else if (name === 'text:s') s += ' '; else if (name === 'w:del' || name === 'w:instrText') continue; else s += walk(c); } return s; };
  for (const p of Array.from(xml.getElementsByTagName('*'))) if (para.split(',').includes(p.nodeName)) out.push(walk(p));
  return out.join('\n').trim();
};
async function pdf(file: File): Promise<string> {
  const { openPdf } = await import('./pdfText'); return openPdf(new Uint8Array(await file.arrayBuffer()));
}
const rtf = (s: string) => s.replace(/\{\\(?:fonttbl|colortbl|stylesheet|info|\*)[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g, '').replace(/\\u(-?\d+)\??/g, (_, n) => String.fromCharCode((+n + 65536) % 65536)).replace(/\\'([0-9a-f]{2})/gi, (_, h) => new TextDecoder('windows-1252').decode(new Uint8Array([parseInt(h, 16)]))).replace(/\\par[d]?\b ?/g, m => (m.startsWith('\\pard') ? '' : '\n')).replace(/\\tab\b ?/g, '\t').replace(/\\[a-z]+-?\d* ?/gi, '').replace(/[{}]/g, '').trim();
function decode(b: Uint8Array): string {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b); if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  if (b.subarray(0, 4096).includes(0)) throw new NotText();
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
}
export async function readText(file: File): Promise<string> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'docx') return office(file, 'word/document.xml', 'w:p'); if (ext === 'odt') return office(file, 'content.xml', 'text:p,text:h'); if (ext === 'pdf' || file.type === 'application/pdf') return pdf(file);
  const s = decode(new Uint8Array(await file.arrayBuffer())).replace(/\r\n?/g, '\n'); return ext === 'rtf' || s.startsWith('{\\rtf') ? rtf(s) : s;
}
