export interface Box { x: number; y: number; w: number; h: number }
export type Mark = { id: number; kind: 'hide' | 'box' | 'arrow' } & Box;
export interface Look { bg: string; pad: number; radius: number; shadow: number; ratio: string }
export const PLAIN: Look = { bg: '', pad: 0, radius: 0, shadow: 0, ratio: '' };

/** Backgrounds are plain data so the same list draws the swatches and the canvas. */
export const BACKDROPS: Record<string, string[]> = {
  dusk: ['#2b3a67', '#b76e79', '#f2b880'], sea: ['#0f4c75', '#3fb8c5', '#d6f6f0'], plum: ['#3a1c4a', '#a14a8b', '#f7b0c4'], moss: ['#12372a', '#6fa287', '#f0ead2'],
  steel: ['#1c2430', '#5a6b80', '#c3cedb'], sun: ['#ff8a3d', '#ffc861', '#fff1cf'], white: ['#ffffff'], ink: ['#000000'],
};
export const backdropCss = (k: string): string => { const c = BACKDROPS[k]; return !c ? 'transparent' : c.length === 1 ? c[0] : `linear-gradient(135deg, ${c.join(', ')})`; };

export interface Layout { width: number; height: number; x: number; y: number; w: number; h: number }
export function layoutOf(w: number, h: number, look: Look): Layout {
  if (!look.bg) return { width: w, height: h, x: 0, y: 0, w, h };
  const pad = Math.round((Math.max(w, h) * look.pad) / 100);
  let width = w + pad * 2, height = h + pad * 2;
  const [a, b] = look.ratio.split(':').map(Number);
  if (a && b) { if (width / height < a / b) width = Math.round((height * a) / b); else height = Math.round((width * b) / a); }
  return { width, height, x: Math.round((width - w) / 2), y: Math.round((height - h) / 2), w, h };
}

/** Averages an area into a tiny canvas by halving, so that every pixel counts. */
function shrink(src: CanvasImageSource, x: number, y: number, w: number, h: number, to: HTMLCanvasElement) {
  let cw = Math.max(to.width, Math.ceil(w)), ch = Math.max(to.height, Math.ceil(h)), from: CanvasImageSource = src, box = [x, y, w, h];
  while (cw > to.width || ch > to.height) {
    cw = Math.max(to.width, Math.ceil(cw / 2)); ch = Math.max(to.height, Math.ceil(ch / 2));
    const next = Object.assign(document.createElement('canvas'), { width: cw, height: ch });
    next.getContext('2d')!.drawImage(from, box[0], box[1], box[2], box[3], 0, 0, cw, ch);
    from = next; box = [0, 0, cw, ch];
  }
  to.getContext('2d')!.drawImage(from, box[0], box[1], box[2], box[3], 0, 0, to.width, to.height);
}

function mosaic(g: CanvasRenderingContext2D, src: CanvasImageSource, m: Box, c: Box, at: { x: number; y: number }) {
  const x = Math.max(c.x, Math.min(m.x, m.x + m.w)), y = Math.max(c.y, Math.min(m.y, m.y + m.h)), w = Math.min(c.x + c.w, Math.max(m.x, m.x + m.w)) - x, h = Math.min(c.y + c.h, Math.max(m.y, m.y + m.h)) - y;
  if (w < 1 || h < 1) return;
  // The blocks are noise around four averaged colours: they look like a mosaic but say nothing about the text below,
  // so letters and digits cannot be worked out from them. The noise hangs on the block's place, so preview and file match.
  const cell = Math.max(8, Math.min(w, h) / 3), cols = Math.max(1, Math.round(w / cell)), rows = Math.max(1, Math.round(h / cell));
  const tiny = Object.assign(document.createElement('canvas'), { width: cols, height: rows }), tg = tiny.getContext('2d', { willReadFrequently: true })!;
  const four = Object.assign(document.createElement('canvas'), { width: 2, height: 2 });
  shrink(src, x, y, w, h, four);
  tg.drawImage(four, 0, 0, cols, rows);
  const px = tg.getImageData(0, 0, cols, rows);
  for (let i = 0; i < cols * rows; i++) { const n = Math.sin((i + 1) * 78.233 + cols * 12.9898) * 43758.5453, d = (n - Math.floor(n) - 0.5) * 90; for (let k = 0; k < 3; k++) px.data[i * 4 + k] += d; }
  tg.putImageData(px, 0, 0);
  g.save(); g.imageSmoothingEnabled = false; g.drawImage(tiny, at.x + x - c.x, at.y + y - c.y, w, h); g.restore();
}

/** Draws one image with its crop, marks and backdrop. Used for the preview and for every export. */
export function drawFrame(canvas: HTMLCanvasElement, src: ImageBitmap, crop: Box, marks: Mark[], look: Look, ink: string): Layout {
  const l = layoutOf(crop.w, crop.h, look), g = canvas.getContext('2d')!;
  canvas.width = l.width; canvas.height = l.height;
  const r = look.bg ? (Math.min(l.w, l.h) * look.radius) / 100 : 0;
  if (look.bg) {
    const c = BACKDROPS[look.bg] ?? [look.bg], grad = g.createLinearGradient(0, 0, l.width, l.height);
    c.forEach((k, i) => grad.addColorStop(c.length === 1 ? 0 : i / (c.length - 1), k));
    g.fillStyle = grad; g.fillRect(0, 0, l.width, l.height);
    if (look.shadow) { const s = (Math.max(l.w, l.h) * look.shadow) / 1000; g.save(); g.shadowColor = 'rgba(0,0,0,.42)'; g.shadowBlur = s; g.shadowOffsetY = s * 0.4; g.fillStyle = '#000'; g.beginPath(); g.roundRect(l.x, l.y, l.w, l.h, r); g.fill(); g.restore(); }
  }
  g.save(); g.beginPath(); g.roundRect(l.x, l.y, l.w, l.h, r); g.clip();
  if (look.bg) g.clearRect(l.x, l.y, l.w, l.h);
  g.drawImage(src, crop.x, crop.y, crop.w, crop.h, l.x, l.y, l.w, l.h);
  for (const m of marks) if (m.kind === 'hide') mosaic(g, src, m, crop, l);
  const lw = Math.max(3, Math.max(crop.w, crop.h) / 260);
  g.lineWidth = lw; g.strokeStyle = g.fillStyle = ink; g.lineJoin = g.lineCap = 'round';
  g.translate(l.x - crop.x, l.y - crop.y);
  for (const m of marks) {
    if (m.kind === 'box') { g.beginPath(); g.roundRect(Math.min(m.x, m.x + m.w), Math.min(m.y, m.y + m.h), Math.abs(m.w), Math.abs(m.h), lw * 2); g.stroke(); }
    if (m.kind === 'arrow') {
      const ex = m.x + m.w, ey = m.y + m.h, a = Math.atan2(m.h, m.w), k = Math.min(lw * 5.5, Math.hypot(m.w, m.h) * 0.5);
      g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(ex - Math.cos(a) * k * 0.7, ey - Math.sin(a) * k * 0.7); g.stroke();
      g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex - Math.cos(a - 0.5) * k, ey - Math.sin(a - 0.5) * k); g.lineTo(ex - Math.cos(a + 0.5) * k, ey - Math.sin(a + 0.5) * k); g.closePath(); g.fill();
    }
  }
  g.restore();
  return l;
}

/** Stacks several images into one, scaled to a common side so the edges line up. */
export function stitch(list: HTMLCanvasElement[], vertical: boolean, gap = 0): HTMLCanvasElement {
  const side = Math.max(...list.map(c => (vertical ? c.width : c.height))), sizes = list.map(c => { const k = side / (vertical ? c.width : c.height); return { w: Math.round(c.width * k), h: Math.round(c.height * k) }; });
  const total = sizes.reduce((s, z) => s + (vertical ? z.h : z.w), 0) + gap * (list.length - 1), out = Object.assign(document.createElement('canvas'), vertical ? { width: side, height: total } : { width: total, height: side }), g = out.getContext('2d')!;
  let at = 0;
  list.forEach((c, i) => { const { w, h } = sizes[i]; g.drawImage(c, vertical ? 0 : at, vertical ? at : 0, w, h); at += (vertical ? h : w) + gap; });
  return out;
}

export async function toPdf(list: HTMLCanvasElement[]): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib'), doc = await PDFDocument.create();
  for (const c of list) {
    const png = await new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('encode'))), 'image/png')), img = await doc.embedPng(await png.arrayBuffer());
    const k = Math.min(1, 1190 / Math.max(c.width, c.height)), page = doc.addPage([c.width * k, c.height * k]);
    page.drawImage(img, { x: 0, y: 0, width: c.width * k, height: c.height * k });
  }
  return new Blob([(await doc.save()) as BlobPart], { type: 'application/pdf' });
}
