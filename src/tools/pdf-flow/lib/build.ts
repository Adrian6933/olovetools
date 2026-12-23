import {
  BlendMode, LineCapStyle, LineJoinStyle, PDFArray, PDFCheckBox, PDFDict, PDFDocument, PDFDropdown, PDFName, PDFOptionList, PDFPage, PDFPageLeaf, PDFRadioGroup, PDFTextField, StandardFonts,
  appendBezierCurve, concatTransformationMatrix, degrees, lineTo, moveTo, popGraphicsState, pushGraphicsState, rgb, setLineCap, setLineJoin, setLineWidth, setStrokingColor, stroke,
  type PDFFont, type PDFImage, type PDFRef,
} from '@cantoo/pdf-lib';
import type { Bytes, Face, Finish, Mark, Order, Place, Sheet } from '../types';
import { ASCENT, LEADING, SIGNS, invert, mul, placed, seen, smooth, toBase, toPaper, turned, type Matrix } from './geometry';
import { squeeze, sweep } from './squeeze';

const FACES: Record<Face, [StandardFonts, StandardFonts]> = { sans: [StandardFonts.Helvetica, StandardFonts.HelveticaBold], serif: [StandardFonts.TimesRoman, StandardFonts.TimesRomanBold], mono: [StandardFonts.Courier, StandardFonts.CourierBold] };
const CSS: Record<Face, string> = { sans: 'Helvetica, Arial, sans-serif', serif: '"Times New Roman", Times, serif', mono: '"Courier New", Courier, monospace' };
/** What the fonts every PDF reader carries can write. The library puts question marks for the rest. */
const LATIN = /^[\n\r\x20-\x7e\u00a0-\u00ff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]*$/;
const paint = (hex: string) => { const v = parseInt(hex.slice(1), 16); return rgb(((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255); };
const A4 = { w: 595.28, h: 841.89 }, INHERITED = ['Resources', 'MediaBox', 'CropBox', 'Rotate'].map(k => PDFName.of(k));

/** One finished document, and everything that is drawn on it. */
class Writer {
  private fonts = new Map<string, Promise<PDFFont>>(); private images = new Map<string, Promise<PDFImage>>();
  constructor(readonly doc: PDFDocument) {}
  font(face: Face, bold: boolean) { const key = FACES[face][bold ? 1 : 0]; if (!this.fonts.has(key)) this.fonts.set(key, this.doc.embedFont(key)); return this.fonts.get(key)!; }
  image(key: string, b: Bytes) { if (!this.images.has(key)) this.images.set(key, b.type === 'image/png' ? this.doc.embedPng(b.bytes) : this.doc.embedJpg(b.bytes)); return this.images.get(key)!; }
  /** Runs `draw` in a space measured downwards from the corner of the page as it is seen. */
  static async within(page: PDFPage, m: Matrix, draw: () => Promise<void> | void) { page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...m)); await draw(); page.pushOperators(popGraphicsState()); }
  /** A line of text ready to draw. Alphabets the built-in fonts lack are drawn as a sharp picture instead. */
  async line(text: string, face: Face, bold: boolean, size: number, color: string): Promise<{ width: number; draw(page: PDFPage, x: number, base: number, opacity?: number): Promise<void> }> {
    const font = await this.font(face, bold); let width = LATIN.test(text) ? font.widthOfTextAtSize(text, size) : 0;
    if (LATIN.test(text)) return { width, draw: (page, x, base, opacity) => Writer.within(page, [1, 0, 0, -1, x, base], () => page.drawText(text, { x: 0, y: 0, size, font, color: paint(color), opacity })) };
    const k = Math.min(6, Math.max(3, 60 / size)), css = `${bold ? 'bold ' : ''}${size * k}px ${CSS[face]}`, probe = new OffscreenCanvas(1, 1).getContext('2d')!; probe.font = css; width = probe.measureText(text).width / k;
    const c = new OffscreenCanvas(Math.max(1, Math.ceil(width * k) + 4), Math.ceil(size * 1.5 * k)), g = c.getContext('2d')!; g.font = css; g.fillStyle = color; g.fillText(text, 2, size * 1.1 * k); const img = await this.doc.embedPng(await (await c.convertToBlob()).arrayBuffer());
    return { width, draw: (page, x, base, opacity) => Writer.within(page, [1, 0, 0, -1, x - 2 / k, base + size * 0.4], () => page.drawImage(img, { x: 0, y: 0, width: c.width / k, height: c.height / k, opacity })) };
  }
  private strokes(page: PDFPage, lines: number[][], width: number, color: string, scale = 1) {
    page.pushOperators(pushGraphicsState(), setLineWidth(width), setLineCap(LineCapStyle.Round), setLineJoin(LineJoinStyle.Round), setStrokingColor(paint(color)));
    for (const raw of lines) { const { start, steps } = smooth(raw.map(v => v * scale)); let [x, y] = start; page.pushOperators(moveTo(x, y)); for (const s of steps) { const [tx, ty] = s.to; if ('bend' in s) { const [bx, by] = s.bend; page.pushOperators(appendBezierCurve(x + (bx - x) * 2 / 3, y + (by - y) * 2 / 3, tx + (bx - tx) * 2 / 3, ty + (by - ty) * 2 / 3, tx, ty)); } else page.pushOperators(lineTo(tx, ty)); x = tx; y = ty; } page.pushOperators(stroke()); }
    page.pushOperators(popGraphicsState());
  }
  async mark(page: PDFPage, frame: Matrix, m: Mark, images: Order['images']) {
    await Writer.within(page, mul(frame, placed(m.x, m.y, m.turn)), async () => {
      if (m.kind === 'text') for (const [i, text] of m.text.split('\n').entries()) { if (text.trim()) await (await this.line(text, m.face, m.bold, m.size, m.color)).draw(page, 0, m.size * (ASCENT + i * LEADING)); }
      else if (m.kind === 'ink') this.strokes(page, m.lines, m.width, m.color);
      else if (m.kind === 'sign') this.strokes(page, SIGNS[m.shape], m.size * 0.13, m.color, m.size);
      else if (m.kind === 'box') page.drawRectangle({ x: 0, y: 0, width: m.w, height: m.h, color: paint(m.color), ...(m.look === 'highlight' ? { blendMode: BlendMode.Multiply, opacity: 0.75 } : {}) });
      else { const img = await this.image(m.src, images[m.src]); await Writer.within(page, [1, 0, 0, -1, 0, m.h], () => page.drawImage(img, { x: 0, y: 0, width: m.w, height: m.h })); }
    });
  }
}

const frameOf = (page: PDFPage) => { const box = page.getCropBox(); const own = turned(page.getRotation().angle); return { own, base: seen({ w: box.width, h: box.height }, own), matrix: toPaper(box, own) }; };
function detach(node: PDFPageLeaf) { for (const key of INHERITED) if (!node.has(key)) { const v = node.getInheritableAttribute(key); if (v) node.set(key, v); } }
/** A second copy of a page that shares its content but can be drawn on separately. */
function twin(doc: PDFDocument, node: PDFPageLeaf): PDFPage { const copy = node.clone(doc.context); for (const key of ['Contents', 'Annots']) { const v = copy.lookup(PDFName.of(key)); if (v instanceof PDFArray) copy.set(PDFName.of(key), v.clone(doc.context)); } const res = copy.lookup(PDFName.of('Resources')); if (res instanceof PDFDict) copy.set(PDFName.of('Resources'), res.clone(doc.context)); return PDFPage.of(copy, doc.context.register(copy), doc); }

async function openSource(s: Order['sources'][number]): Promise<PDFDocument> {
  const go = (password?: string) => PDFDocument.load(s.bytes, { password, updateMetadata: false });
  try { return await go(s.password); } catch (e) { if (s.password === undefined && /encrypt/i.test(`${(e as Error).name} ${(e as Error).message}`)) return go(''); throw e; }
}
/** Writes the answers into the form and fixes them to the page. Returns what the form's own font could not write. */
function answer(doc: PDFDocument, s: Order['sources'][number], given: Record<string, string | boolean>): Map<number, Mark[]> {
  const extra = new Map<number, Mark[]>(), form = doc.getForm();
  for (const [name, value] of Object.entries(given)) {
    const f = form.getFieldMaybe(name); if (!f) continue;
    try {
      if (f instanceof PDFTextField) {
        const text = String(value), latin = LATIN.test(text); if (f.isRichFormatted()) f.disableRichFormatting(); f.setMaxLength(undefined); f.setText(latin ? text : '');
        if (!latin) for (const at of s.fields.filter(x => x.name === name)) { const size = at.size || (at.lines ? 11 : Math.min(12, at.h * 0.66)); extra.set(at.page, [...(extra.get(at.page) ?? []), { id: name, kind: 'text', x: at.x + 2, y: at.y + (at.lines ? 2 : (at.h - size * LEADING) / 2), turn: 0, text, size, color: '#000000', face: 'sans', bold: false }]); }
      } else if (f instanceof PDFCheckBox) { if (value) f.check(); else f.uncheck(); } else if (f instanceof PDFRadioGroup) { if (value) f.select(String(value)); else f.clear(); } else if (f instanceof PDFDropdown || f instanceof PDFOptionList) { if (value) f.select(String(value)); else f.clear(); }
    } catch (e) { console.warn(`Field ${name}`, e); }
  }
  form.flatten(); return extra;
}

async function finishPage(w: Writer, page: PDFPage, sheet: Sheet, n: number, total: number, f: Finish) {
  if (!f.numbers && !f.stamp) return; const { base, matrix } = frameOf(page), size = seen(base, sheet.turn), view = mul(matrix, toBase(base, sheet.turn));
  if (f.stamp?.text.trim()) {
    const s = f.stamp, diagonal = Math.hypot(size.w, size.h), probe = await w.line(s.text, 'sans', true, 100, s.color), pt = s.tiled ? Math.min(size.w, size.h) / 18 : Math.min(size.h * 0.22, (diagonal * 0.68 / probe.width) * 100), l = await w.line(s.text, 'sans', true, pt, s.color), a = -Math.atan2(size.h, size.w) * (s.tiled ? 0.6 : 1), cos = Math.cos(a), sin = Math.sin(a);
    await Writer.within(page, mul(view, [cos, sin, -sin, cos, size.w / 2, size.h / 2]), async () => { if (!s.tiled) return l.draw(page, -l.width / 2, pt * 0.35, s.strength); const dx = l.width + pt * 3, dy = pt * 4.5, nx = Math.ceil(diagonal / 2 / dx), ny = Math.ceil(diagonal / 2 / dy); for (let j = -ny; j <= ny; j++) for (let i = -nx; i <= nx; i++) await l.draw(page, i * dx + (j % 2 ? dx / 2 : 0) - l.width / 2, j * dy, s.strength); });
  }
  if (f.numbers && !(f.numbers.skipFirst && n === 0)) {
    const { place, from, total: withTotal, skipFirst } = f.numbers, shift = skipFirst ? 1 : 0, no = n - shift + from, pt = 10.5, l = await w.line(withTotal ? `${no} / ${total - shift + from - 1}` : `${no}`, 'sans', false, pt, '#333333'), side = place[1] as 'l' | 'c' | 'r', edge = Math.max(22, size.h * 0.034);
    await Writer.within(page, view, () => l.draw(page, side === 'l' ? edge * 1.4 : side === 'r' ? size.w - edge * 1.4 - l.width : (size.w - l.width) / 2, (place as Place)[0] === 't' ? edge + pt * 0.7 : size.h - edge));
  }
}
/** Two or four pages on each sheet of paper, for printing. */
async function gather(doc: PDFDocument, per: 2 | 4): Promise<PDFDocument> {
  if (doc.catalog.getAcroForm()) try { doc.getForm().flatten(); } catch { /* the page still shows */ }
  const out = await PDFDocument.create(), pages = doc.getPages(), cols = per === 2 ? 2 : 2, rows = per === 2 ? 1 : 2, paper = per === 2 ? { w: A4.h, h: A4.w } : A4, gap = 14, cell = { w: (paper.w - gap * (cols + 1)) / cols, h: (paper.h - gap * (rows + 1)) / rows };
  const inside = await out.embedPages(pages, pages.map(p => { const b = p.getCropBox(); return { left: b.x, bottom: b.y, right: b.x + b.width, top: b.y + b.height }; }), pages.map(() => [1, 0, 0, 1, 0, 0]));
  for (const [i, form] of inside.entries()) {
    const slot = i % per, page = slot ? out.getPages().at(-1)! : out.addPage([paper.w, paper.h]), { base, matrix } = frameOf(pages[i]), k = Math.min(cell.w / base.w, cell.h / base.h), x = gap + (slot % cols) * (cell.w + gap) + (cell.w - base.w * k) / 2, y = gap + Math.floor(slot / cols) * (cell.h + gap) + (cell.h - base.h * k) / 2;
    await Writer.within(page, mul([1, 0, 0, -1, 0, paper.h], mul([k, 0, 0, k, x, y], invert(matrix))), () => page.drawPage(form, { x: 0, y: 0, xScale: 1, yScale: 1 }));
  }
  return out;
}

export async function build(order: Order, onProgress: (share: number) => void): Promise<Uint8Array[]> {
  const { sources, pieces, answers, finish, flat, images } = order, out: Uint8Array[] = [], sheets = pieces.flat(), used = sources.filter(s => s.kind === 'pdf' && sheets.some(x => x.source === s.id)), docs = new Map<string, PDFDocument>(), extras = new Map<string, Map<number, Mark[]>>(); let done = 0;
  for (const s of used) { const d = await openSource(s); if (Object.keys(answers[s.id] ?? {}).length) extras.set(s.id, answer(d, s, answers[s.id])); docs.set(s.id, d); }
  const drawn = finish.weight === 'original' ? 0.9 : 0.4;
  for (const piece of pieces) {
    // A single document keeps its bookmarks, links and form, because it is changed in place instead of copied.
    const alone = pieces.length === 1 && used.length === 1 ? used[0].id : null, doc = alone ? docs.get(alone)! : await PDFDocument.create(), w = new Writer(doc), ready = new Map<string, PDFPage>(), taken = new Set<string>(), pages: PDFPage[] = [];
    if (alone) doc.getPages().forEach((p, i) => { detach(p.node); ready.set(`${alone}:${i}`, p); });
    else for (const s of used) { const wanted = [...new Set(piece.filter(x => x.source === s.id).map(x => x.page))]; (await doc.copyPages(docs.get(s.id)!, wanted)).forEach((p, i) => { detach(p.node); ready.set(`${s.id}:${wanted[i]}`, p); }); }
    // Repeated pages are cloned before anything is drawn on the first one.
    for (const sheet of piece) {
      const key = `${sheet.source}:${sheet.page}`, first = ready.get(key), picture = flat[sheet.id] ?? (sources.find(s => s.id === sheet.source)?.kind === 'photo' ? sources.find(s => s.id === sheet.source)! : null);
      if (first && !picture) { pages.push(taken.has(key) ? twin(doc, first.node) : first); taken.add(key); continue; }
      const page = PDFPage.create(doc); page.setSize(sheet.w, sheet.h); if (picture) { const img = await w.image(flat[sheet.id] ? sheet.id : sheet.source!, { bytes: picture.bytes, type: picture.type }), k = Math.min(sheet.w / img.width, sheet.h / img.height); page.drawImage(img, { x: (sheet.w - img.width * k) / 2, y: (sheet.h - img.height * k) / 2, width: img.width * k, height: img.height * k }); } pages.push(page);
    }
    for (const [n, sheet] of piece.entries()) {
      const page = pages[n], { matrix, own } = frameOf(page), extra = flat[sheet.id] ? [] : (sheet.source && extras.get(sheet.source)?.get(sheet.page)) || [];
      for (const m of [...extra, ...sheet.marks]) if (!(m.kind === 'box' && m.look === 'redact' && flat[sheet.id])) await w.mark(page, matrix, m, images);
      await finishPage(w, page, sheet, n, piece.length, finish); if (sheet.turn) page.setRotation(degrees((own + sheet.turn) % 360)); onProgress((++done / sheets.length) * drawn);
    }
    if (alone) { const kept = new Set(pages.map(p => p.ref.toString())); let gone = false; for (const p of ready.values()) if (!kept.has(p.ref.toString())) { gone = true; const annots = p.node.Annots(); annots?.asArray().forEach(a => { if ('objectNumber' in a) doc.context.delete(a as PDFRef); }); doc.context.delete(p.ref); } if (gone) { doc.catalog.delete(PDFName.of('StructTreeRoot')); doc.catalog.delete(PDFName.of('MarkInfo')); doc.catalog.delete(PDFName.of('PageLabels')); } }
    await doc.flush(); const tree = doc.context.obj({ Type: 'Pages', Kids: pages.map(p => p.ref), Count: pages.length }), root = doc.context.register(tree); pages.forEach(p => p.node.set(PDFName.of('Parent'), root)); doc.catalog.set(PDFName.of('Pages'), root);
    if (alone) { const fields = (doc.catalog.lookup(PDFName.of('AcroForm')) as PDFDict | undefined)?.lookup(PDFName.of('Fields')); if (fields instanceof PDFArray) for (let i = fields.size() - 1; i >= 0; i--) if (!fields.lookup(i)) fields.remove(i); }
    sweep(doc.context); let bytes = await doc.save({ updateFieldAppearances: false, addDefaultPage: false });
    if (finish.perSheet > 1 || finish.weight !== 'original' || finish.password || !alone) {
      let last = await PDFDocument.load(bytes, { updateMetadata: false }); if (finish.perSheet > 1) last = await gather(last, finish.perSheet as 2 | 4);
      if (finish.weight !== 'original') { const from = done / sheets.length; await squeeze(last, finish.weight, share => onProgress(Math.min(0.98, drawn + (0.98 - drawn) * (from - (1 - share) * (piece.length / sheets.length))))); }
      if (!alone && finish.title) last.setTitle(finish.title); last.setProducer('PDFFlow'); if (finish.password) last.encrypt({ userPassword: finish.password, ownerPassword: finish.password });
      bytes = await last.save({ updateFieldAppearances: false, addDefaultPage: false });
    }
    out.push(bytes);
  }
  onProgress(1); return out;
}
