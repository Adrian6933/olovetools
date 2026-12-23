import { PDFArray, PDFDict, PDFName, PDFNumber, PDFRawStream, PDFRef, decodePDFRawStream, type PDFContext, type PDFDocument } from '@cantoo/pdf-lib';

const n = (d: PDFDict, key: string) => { const v = d.lookup(PDFName.of(key)); return v instanceof PDFNumber ? v.asNumber() : 0; };
const name = (v: unknown) => (v instanceof PDFName ? v.decodeText() : '');
const filters = (d: PDFDict) => { const f = d.lookup(PDFName.of('Filter')); return f instanceof PDFArray ? f.asArray().map(name) : f ? [name(f)] : []; };

/** How many colours per dot, or 0 when it is a space this does not touch (inks, palettes, spot colours). */
function channels(d: PDFDict): number {
  const cs = d.lookup(PDFName.of('ColorSpace')), plain = (s: string) => (s === 'DeviceRGB' || s === 'CalRGB' ? 3 : s === 'DeviceGray' || s === 'CalGray' ? 1 : 0);
  if (cs instanceof PDFName) return plain(name(cs)); if (!(cs instanceof PDFArray)) return 0;
  const kind = name(cs.lookup(0)); if (kind !== 'ICCBased') return plain(kind);
  const profile = cs.lookup(1) as { dict?: PDFDict } | undefined, many = profile?.dict ? n(profile.dict, 'N') : 0; return many === 1 || many === 3 ? many : 0;
}
function jpegChannels(b: Uint8Array): number { for (let i = 2; i < b.length - 9;) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1]; if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return b[i + 9]; if (m === 0xff || (m >= 0xd0 && m <= 0xd8)) { i += m === 0xff ? 1 : 2; continue; } i += 2 + (b[i + 2] << 8) + b[i + 3]; } return 0; }

/** Undoes the row filters of PNG that a PDF may leave in place. */
function rows(data: Uint8Array, d: PDFDict, width: number, height: number, per: number): Uint8Array | null {
  const parms = d.lookup(PDFName.of('DecodeParms')), p = parms instanceof PDFArray ? parms.lookup(parms.size() - 1) : parms, kind = p instanceof PDFDict ? n(p, 'Predictor') || 1 : 1, stride = width * per;
  if (kind === 1) return data.length >= stride * height ? data : null; if (kind < 10 || !(p instanceof PDFDict) || n(p, 'Columns') !== width || (n(p, 'Colors') || 1) !== per || data.length < (stride + 1) * height) return null;
  const out = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) { const at = y * (stride + 1), how = data[at], row = y * stride; for (let x = 0; x < stride; x++) { const a = x >= per ? out[row + x - per] : 0, b = y ? out[row + x - stride] : 0, c = y && x >= per ? out[row + x - stride - per] : 0; let add = 0; if (how === 1) add = a; else if (how === 2) add = b; else if (how === 3) add = (a + b) >> 1; else if (how === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; } out[row + x] = data[at + 1 + x] + add; } }
  return out;
}

const PLAIN = new Set(['FlateDecode', 'LZWDecode', 'ASCII85Decode', 'ASCIIHexDecode', 'RunLengthDecode']);
/** Takes a JPEG out of whatever text encoding it was wrapped in. */
function unwrap(o: PDFRawStream, f: string[]): Uint8Array | null {
  if (f.length === 1) return o.contents; if (!f.slice(0, -1).every(x => PLAIN.has(x))) return null;
  const dict = o.dict.clone(o.dict.context); dict.set(PDFName.of('Filter'), o.dict.context.obj(f.slice(0, -1))); dict.delete(PDFName.of('DecodeParms')); try { return decodePDFRawStream(PDFRawStream.of(dict, o.contents)).decode(); } catch { return null; }
}

interface Picture { ref: PDFRef; dict: PDFDict; width: number; height: number; colours: number; bytes: Uint8Array; jpeg: boolean }
function* pictures(context: PDFContext): Generator<Picture> {
  const masks = new Set<string>(), all = context.enumerateIndirectObjects();
  for (const [, o] of all) if (o instanceof PDFRawStream) for (const key of ['SMask', 'Mask']) { const m = o.dict.get(PDFName.of(key)); if (m instanceof PDFRef) masks.add(m.toString()); }
  for (const [ref, o] of all) {
    if (!(o instanceof PDFRawStream) || name(o.dict.lookup(PDFName.of('Subtype'))) !== 'Image' || masks.has(ref.toString()) || o.dict.has(PDFName.of('Decode')) || String(o.dict.lookup(PDFName.of('ImageMask'))) === 'true') continue;
    const f = filters(o.dict), jpeg = f.at(-1) === 'DCTDecode', plain = f.length > 0 && f.every(x => PLAIN.has(x)) && n(o.dict, 'BitsPerComponent') === 8; if (!jpeg && !plain) continue;
    const colours = channels(o.dict); if (!colours) continue; const bytes = jpeg ? unwrap(o, f) : o.contents; if (!bytes || (jpeg && jpegChannels(bytes) !== colours)) continue;
    yield { ref, dict: o.dict, width: n(o.dict, 'Width'), height: n(o.dict, 'Height'), colours, bytes, jpeg };
  }
}
async function bitmap(p: Picture, context: PDFContext): Promise<ImageBitmap | null> {
  if (p.jpeg) return createImageBitmap(new Blob([p.bytes as BlobPart], { type: 'image/jpeg' }), { colorSpaceConversion: 'none', imageOrientation: 'none' as ImageOrientation }).catch(() => null);
  const raw = rows(decodePDFRawStream(context.lookup(p.ref) as PDFRawStream).decode(), p.dict, p.width, p.height, p.colours); if (!raw) return null;
  const px = new Uint8ClampedArray(p.width * p.height * 4); for (let i = 0, k = 0; k < px.length; k += 4, i += p.colours) { px[k] = raw[i]; px[k + 1] = raw[p.colours === 3 ? i + 1 : i]; px[k + 2] = raw[p.colours === 3 ? i + 2 : i]; px[k + 3] = 255; }
  return createImageBitmap(new ImageData(px, p.width, p.height));
}

const LEVELS = { light: { dpi: 150, quality: 0.76 }, tiny: { dpi: 96, quality: 0.55 } } as const;
/** Makes the pictures inside lighter and leaves the text alone, so it can still be selected and searched. */
export async function squeeze(doc: PDFDocument, level: keyof typeof LEVELS, onStep?: (share: number) => void): Promise<void> {
  const { dpi, quality } = LEVELS[level], long = Math.min(17, Math.max(8, ...doc.getPages().map(p => Math.max(p.getWidth(), p.getHeight()) / 72))), most = long * dpi, all = [...pictures(doc.context)];
  for (const [i, p] of all.entries()) {
    onStep?.(i / all.length); if (p.bytes.length < 12_000) continue;
    const image = await bitmap(p, doc.context).catch(() => null); if (!image) continue;
    const k = Math.min(1, most / Math.max(image.width, image.height)), w = Math.max(1, Math.round(image.width * k)), h = Math.max(1, Math.round(image.height * k)), canvas = new OffscreenCanvas(w, h), g = canvas.getContext('2d')!;
    g.imageSmoothingQuality = 'high'; g.drawImage(image, 0, 0, w, h); image.close();
    const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/jpeg', quality })).arrayBuffer()); if (bytes.length > p.bytes.length * 0.92) continue;
    const dict = p.dict.clone(doc.context); dict.delete(PDFName.of('DecodeParms')); dict.set(PDFName.of('Filter'), PDFName.of('DCTDecode')); dict.set(PDFName.of('Width'), PDFNumber.of(w)); dict.set(PDFName.of('Height'), PDFNumber.of(h)); dict.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8)); dict.set(PDFName.of('Length'), PDFNumber.of(bytes.length));
    if (p.colours === 1) dict.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'));
    doc.context.assign(p.ref, PDFRawStream.of(dict, bytes));
  }
}
/** The pictures inside, as files: photos exactly as they were stored, the rest as PNG. */
export async function insidePictures(doc: PDFDocument): Promise<{ bytes: Uint8Array; type: string }[]> {
  const out: { bytes: Uint8Array; type: string }[] = [];
  for (const p of pictures(doc.context)) {
    if (p.width < 48 || p.height < 48) continue; if (p.jpeg) { out.push({ bytes: p.bytes.slice(), type: 'image/jpeg' }); continue; }
    const image = await bitmap(p, doc.context).catch(() => null); if (!image) continue; const canvas = new OffscreenCanvas(image.width, image.height); canvas.getContext('2d')!.drawImage(image, 0, 0); image.close(); out.push({ bytes: new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer()), type: 'image/png' });
  }
  return out;
}
/** Drops whatever nothing points to any more, such as the content of deleted pages. */
export function sweep(context: PDFContext): void {
  const live = new Set<string>(), queue: unknown[] = [context.trailerInfo.Root, context.trailerInfo.Info];
  while (queue.length) { const o = queue.pop(); if (o instanceof PDFRef) { const id = o.toString(); if (!live.has(id)) { live.add(id); queue.push(context.lookup(o)); } } else if (o instanceof PDFDict) queue.push(...o.values()); else if (o instanceof PDFArray) queue.push(...o.asArray()); else if (o && typeof o === 'object' && 'dict' in o && (o as { dict: unknown }).dict instanceof PDFDict) queue.push(...(o as { dict: PDFDict }).dict.values()); }
  for (const [ref] of context.enumerateIndirectObjects()) if (!live.has(ref.toString())) context.delete(ref);
}
