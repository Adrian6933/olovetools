import type { TagCategory, TagRisk } from './tags';

/** Documents, videos and audio: what they say about their owner, and the same file without it. */
export interface Fact { name: string; category: TagCategory; risk: TagRisk; value: string }
export interface FileReport { facts: Fact[]; gps: { latitude: number; longitude: number } | null }
export type FileKind = 'pdf' | 'office' | 'media';

export const OTHER_ACCEPT = '.pdf,.docx,.xlsx,.pptx,.odt,.ods,.odp,.mp4,.mov,.m4v,.webm,.mkv,.mp3,.m4a,.wav,.ogg,.flac,application/pdf,video/*,audio/*';
export function kindOf(f: File): FileKind | null {
  const n = f.name.toLowerCase();
  if (f.type === 'application/pdf' || n.endsWith('.pdf')) return 'pdf';
  if (/\.(docx|xlsx|pptx|odt|ods|odp)$/.test(n)) return 'office';
  if (/^(video|audio)\//.test(f.type) || /\.(mp4|mov|m4v|webm|mkv|mp3|m4a|wav|ogg|flac)$/.test(n)) return 'media';
  return null;
}
const fact = (name: string, value: unknown, category: TagCategory, risk: TagRisk): Fact[] => { const v = value instanceof Date ? (Number.isNaN(+value) ? '' : value.toLocaleString()) : String(value ?? '').trim(); return v ? [{ name, value: v.slice(0, 300), category, risk }] : []; };

async function readPdf(f: Blob): Promise<FileReport> {
  const { PDFDocument, PDFName } = await import('pdf-lib');
  const d = await PDFDocument.load(await f.arrayBuffer(), { updateMetadata: false, ignoreEncryption: false });
  const get = <T,>(fn: () => T): T | undefined => { try { return fn(); } catch { return undefined; } };
  return { gps: null, facts: [
    ...fact('Author', get(() => d.getAuthor()), 'identity', 'high'), ...fact('Title', get(() => d.getTitle()), 'identity', 'medium'), ...fact('Subject', get(() => d.getSubject()), 'identity', 'medium'), ...fact('Keywords', get(() => d.getKeywords()), 'identity', 'medium'),
    ...fact('Creator', get(() => d.getCreator()), 'software', 'medium'), ...fact('Producer', get(() => d.getProducer()), 'software', 'medium'), ...fact('CreationDate', get(() => d.getCreationDate()), 'time', 'medium'), ...fact('ModDate', get(() => d.getModificationDate()), 'time', 'medium'),
    ...(d.catalog.get(PDFName.of('Metadata')) ? fact('XMP', '✓', 'software', 'medium') : []),
  ] };
}
async function cleanPdf(f: Blob): Promise<Blob> {
  const { PDFDocument, PDFName } = await import('pdf-lib');
  const d = await PDFDocument.load(await f.arrayBuffer(), { updateMetadata: false });
  const drop = (ref: unknown) => { if (ref && typeof ref === 'object' && 'objectNumber' in ref) d.context.delete(ref as Parameters<typeof d.context.delete>[0]); };
  drop(d.catalog.get(PDFName.of('Metadata'))); d.catalog.delete(PDFName.of('Metadata'));
  for (const p of d.getPages()) { drop(p.node.get(PDFName.of('Metadata'))); p.node.delete(PDFName.of('Metadata')); p.node.delete(PDFName.of('PieceInfo')); }
  drop(d.context.trailerInfo.Info); d.context.trailerInfo.Info = undefined; d.context.trailerInfo.ID = undefined;
  return new Blob([(await d.save({ updateFieldAppearances: false })) as BlobPart], { type: 'application/pdf' });
}

const OFFICE: Array<[RegExp, string, TagCategory, TagRisk]> = [
  [/<dc:creator>([^<]+)/, 'Author', 'identity', 'high'], [/<cp:lastModifiedBy>([^<]+)/, 'Last modified by', 'identity', 'high'], [/<meta:initial-creator>([^<]+)/, 'Initial author', 'identity', 'high'], [/<Company>([^<]+)/, 'Company', 'identity', 'high'], [/<Manager>([^<]+)/, 'Manager', 'identity', 'high'],
  [/<dc:title>([^<]+)/, 'Title', 'identity', 'medium'], [/<dc:description>([^<]+)/, 'Comments', 'identity', 'medium'], [/<Template>([^<]+)/, 'Template', 'software', 'medium'], [/<Application>([^<]+)/, 'Application', 'software', 'medium'], [/<meta:generator>([^<]+)/, 'Generator', 'software', 'medium'],
  [/<dcterms:created[^>]*>([^<]+)/, 'Created', 'time', 'medium'], [/<meta:creation-date>([^<]+)/, 'Created', 'time', 'medium'], [/<dcterms:modified[^>]*>([^<]+)/, 'Modified', 'time', 'medium'], [/<TotalTime>([1-9]\d*)/, 'Minutes of editing', 'time', 'medium'], [/<cp:revision>(\d+)/, 'Revision', 'time', 'low'],
];
const officeParts = /^(docProps\/(core|app|custom)\.xml|meta\.xml|docProps\/thumbnail\.\w+|Thumbnails\/.+)$/;
async function openZip(f: Blob) { const { default: JSZip } = await import('jszip'); return JSZip.loadAsync(await f.arrayBuffer()); }
async function readOffice(f: Blob): Promise<FileReport> {
  const z = await openZip(f);
  let text = '', thumb = false;
  for (const n of Object.keys(z.files)) if (officeParts.test(n)) { if (n.endsWith('.xml')) text += await z.files[n].async('string'); else thumb = true; }
  return { gps: null, facts: [...OFFICE.flatMap(([re, name, c, r]) => fact(name, text.match(re)?.[1], c, r)), ...(thumb ? fact('Preview image', '✓', 'image', 'medium') : [])] };
}
async function cleanOffice(f: File): Promise<Blob> {
  const { default: JSZip } = await import('jszip'), z = await openZip(f), out = new JSZip(), epoch = new Date(1980, 0, 1);
  for (const [n, e] of Object.entries(z.files)) {
    if (e.dir) continue;
    let data: Uint8Array | string = await e.async('uint8array');
    if (officeParts.test(n)) {
      if (!n.endsWith('.xml')) data = new Uint8Array(0);
      else data = (await e.async('string')).replace(/<(dc:creator|cp:lastModifiedBy|dc:title|dc:subject|dc:description|cp:keywords|cp:category|Company|Manager|Template|Application|AppVersion|HyperlinkBase|meta:initial-creator|meta:generator|meta:printed-by|meta:editing-duration|meta:editing-cycles)>[^<]*</g, '<$1><')
        .replace(/<(TotalTime|cp:revision)>[^<]*</g, '<$1>1<').replace(/(<(?:dcterms:(?:created|modified)|cp:lastPrinted|meta:creation-date|dc:date|meta:print-date)[^>]*>)[^<]*/g, '$11980-01-01T00:00:00Z').replace(/<property [\s\S]*?<\/property>/g, '').replace(/<meta:user-defined[\s\S]*?<\/meta:user-defined>/g, '');
      if (!n.endsWith('.xml')) continue;
    }
    out.file(n, data, { date: epoch, ...(n === 'mimetype' ? { compression: 'STORE' as const } : {}) });
  }
  // A removed preview must also leave the relationship list, or Office offers to repair the file.
  const rels = out.file('_rels/.rels');
  if (rels) out.file('_rels/.rels', (await rels.async('string')).replace(/<Relationship [^>]*thumbnail[^>]*\/>/gi, ''), { date: epoch });
  return out.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: f.type || 'application/octet-stream' });
}

const latin = new TextDecoder('latin1');
async function readMedia(f: Blob): Promise<FileReport> {
  const mb = await import('mediabunny'), input = new mb.Input({ source: new mb.BlobSource(f), formats: mb.ALL_FORMATS }), tags = await input.getMetadataTags();
  const raw = Object.entries(tags.raw ?? {}).map(([k, v]) => [k, typeof v === 'string' ? v : v instanceof Uint8Array ? latin.decode(v.subarray(0, 200)).replace(/[^\x20-\x7e]/g, '') : ''] as const);
  const find = (re: RegExp) => raw.find(([k]) => re.test(k))?.[1];
  const place = raw.map(([, v]) => v.match(/([+-]\d{1,3}\.\d+)([+-]\d{1,3}\.\d+)/)).find(Boolean);
  const known = /location|xyz|make|model|software|creationdate/i;
  return {
    gps: place ? { latitude: Number(place[1]), longitude: Number(place[2]) } : null,
    facts: [
      ...(place ? fact('Location', `${place[1]}, ${place[2]}`, 'location', 'high') : []), ...fact('Make', find(/make/i), 'device', 'medium'), ...fact('Model', find(/model/i), 'device', 'medium'), ...fact('Software', find(/software|©too|encoder/i), 'software', 'medium'),
      ...fact('Date', tags.date ?? find(/creationdate/i), 'time', 'medium'), ...fact('Title', tags.title, 'identity', 'medium'), ...fact('Artist', tags.artist, 'identity', 'medium'), ...fact('Album', tags.album, 'identity', 'low'), ...fact('Comment', tags.comment ?? tags.description, 'identity', 'medium'),
      ...(tags.images?.length ? fact('Cover image', `${tags.images.length}`, 'image', 'low') : []), ...raw.filter(([k, v]) => v && !known.test(k) && /quicktime|author|owner|name/i.test(k)).flatMap(([k, v]) => fact(k.replace('com.apple.quicktime.', ''), v, 'software', 'medium')),
    ],
  };
}
/** Copies the sound and picture packets as they are into a new container: no quality is lost. */
async function cleanMedia(f: File, onProgress?: (n: number) => void): Promise<Blob> {
  const mb = await import('mediabunny'), input = new mb.Input({ source: new mb.BlobSource(f), formats: mb.ALL_FORMATS }), kind = await input.getFormat(), target = new mb.BufferTarget();
  const format = kind === mb.QTFF ? new mb.MovOutputFormat({ fastStart: 'in-memory' }) : kind === mb.MP4 ? new mb.Mp4OutputFormat({ fastStart: 'in-memory' }) : kind === mb.WEBM ? new mb.WebMOutputFormat() : kind === mb.MATROSKA ? new mb.MkvOutputFormat() : kind === mb.MP3 ? new mb.Mp3OutputFormat() : kind === mb.WAVE ? new mb.WavOutputFormat() : kind === mb.OGG ? new mb.OggOutputFormat() : kind === mb.FLAC ? new mb.FlacOutputFormat() : new mb.Mp4OutputFormat({ fastStart: 'in-memory' });
  const job = await mb.Conversion.init({ input, output: new mb.Output({ format, target }), tags: {}, showWarnings: false });
  if (!job.isValid) throw new Error('unsupported');
  job.onProgress = p => onProgress?.(p);
  await job.execute();
  return new Blob([target.buffer!], { type: f.type });
}
export const readFacts = (f: File, k: FileKind): Promise<FileReport> => (k === 'pdf' ? readPdf(f) : k === 'office' ? readOffice(f) : readMedia(f));
export const cleanFile = (f: File, k: FileKind, onProgress?: (n: number) => void): Promise<Blob> => (k === 'pdf' ? cleanPdf(f) : k === 'office' ? cleanOffice(f) : cleanMedia(f, onProgress));
