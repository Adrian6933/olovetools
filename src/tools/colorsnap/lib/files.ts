import { rgbToHex, readableInk, deltaEOk, rgbToOklab, type Lab, type RGB } from './color';

const hex = (c: RGB) => rgbToHex(c.r, c.g, c.b);
/** Adobe Swatch Exchange, for Photoshop, Illustrator, InDesign and Affinity. */
export function toAse(colors: RGB[], names: string[]): Blob {
  const blocks = colors.map((c, i) => { const n = names[i], b = new DataView(new ArrayBuffer(6 + 2 + (n.length + 1) * 2 + 4 + 12 + 2)); let o = 0; b.setUint16(o, 1); b.setUint32(o + 2, b.byteLength - 6); b.setUint16(o + 6, n.length + 1); o = 8; for (const ch of n) { b.setUint16(o, ch.charCodeAt(0)); o += 2; } o += 2; for (const ch of 'RGB ') b.setUint8(o++, ch.charCodeAt(0)); for (const v of [c.r, c.g, c.b]) { b.setFloat32(o, v / 255); o += 4; } b.setUint16(o, 2); return b.buffer; });
  const head = new DataView(new ArrayBuffer(12)); [...'ASEF'].forEach((ch, i) => head.setUint8(i, ch.charCodeAt(0))); head.setUint16(4, 1); head.setUint32(8, colors.length);
  return new Blob([head.buffer, ...blocks]);
}
/** Procreate reads a ZIP with one JSON inside. */
export async function toProcreate(colors: RGB[], name: string): Promise<Blob> {
  const { default: JSZip } = await import('jszip'), z = new JSZip();
  const swatches = colors.map(({ r, g, b }) => { const [R, G, B] = [r / 255, g / 255, b / 255], max = Math.max(R, G, B), d = max - Math.min(R, G, B), h = !d ? 0 : max === R ? ((G - B) / d + 6) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4; return { hue: h / 6, saturation: max ? d / max : 0, brightness: max, alpha: 1, colorSpace: 0 }; });
  z.file('Swatches.json', JSON.stringify([{ name, swatches }])); return z.generateAsync({ type: 'blob' });
}
/** The mean of a small square, so one noisy pixel does not decide the colour. */
export function colorAt(d: ImageData, x: number, y: number, r = 2): RGB {
  const cx = Math.round(x * (d.width - 1)), cy = Math.round(y * (d.height - 1)); let n = 0, R = 0, G = 0, B = 0;
  for (let j = Math.max(0, cy - r); j <= Math.min(d.height - 1, cy + r); j++) for (let i = Math.max(0, cx - r); i <= Math.min(d.width - 1, cx + r); i++) { const k = (j * d.width + i) * 4; if (d.data[k + 3] < 128) continue; n++; R += d.data[k]; G += d.data[k + 1]; B += d.data[k + 2]; }
  return n ? { r: Math.round(R / n), g: Math.round(G / n), b: Math.round(B / n) } : { r: 255, g: 255, b: 255 };
}
/** Where in the picture each colour can be seen best. Dots keep a distance from each other. */
export function locate(d: ImageData, colors: RGB[]): Array<{ x: number; y: number }> {
  const spots: Array<{ x: number; y: number; lab: Lab }> = [], cols = 64, rows = Math.max(8, Math.round((cols * d.height) / d.width));
  for (let j = 1; j < rows; j++) for (let i = 1; i < cols; i++) { const x = i / cols, y = j / rows, c = colorAt(d, x, y, 3); spots.push({ x, y, lab: rgbToOklab(c.r, c.g, c.b) }); }
  const used: Array<{ x: number; y: number }> = [];
  return colors.map(c => { const lab = rgbToOklab(c.r, c.g, c.b); let best = spots[0], low = Infinity; for (const s of spots) { const near = used.some(u => Math.hypot(u.x - s.x, u.y - s.y) < 0.07) ? 0.25 : 0, v = deltaEOk(lab, s.lab) + near; if (v < low) { low = v; best = s; } } const p = { x: best.x, y: best.y }; used.push(p); return p; });
}
export type CardStyle = 'strip' | 'dots' | 'polaroid';
/** The picture with its colours underneath, ready to post. */
export function drawCard(photo: CanvasImageSource & { width: number; height: number }, colors: RGB[], style: CardStyle): HTMLCanvasElement {
  const W = 1200, pad = style === 'polaroid' ? 70 : 0, w = W - pad * 2, h = Math.round(Math.min(1500, (w * photo.height) / photo.width)), foot = style === 'strip' ? 300 : 260, c = document.createElement('canvas'); c.width = W; c.height = h + pad + foot;
  const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, W, c.height);
  const k = Math.max(w / photo.width, h / photo.height), sw = w / k, sh = h / k; g.imageSmoothingQuality = 'high'; g.drawImage(photo, (photo.width - sw) / 2, (photo.height - sh) / 2, sw, sh, pad, pad, w, h);
  const top = h + pad, n = colors.length, size = Math.min(26, 190 / n + 6); g.textAlign = 'center'; g.font = `600 ${size}px Inter, system-ui, sans-serif`;
  colors.forEach((q, i) => {
    g.fillStyle = hex(q);
    if (style === 'strip') { const x = Math.round((i * W) / n), x2 = Math.round(((i + 1) * W) / n); g.fillRect(x, top, x2 - x, foot); g.fillStyle = hex(readableInk(q)); g.fillText(hex(q), (x + x2) / 2, top + foot - 36); }
    else { const cell = w / n, x = pad + cell * (i + 0.5), r = Math.min(70, cell * 0.38); g.beginPath(); if (style === 'dots') g.arc(x, top + 105, r, 0, 7); else g.roundRect(x - r, top + 105 - r, r * 2, r * 2, 12); g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,.1)'; g.stroke(); g.fillStyle = '#1c1c1e'; g.fillText(hex(q), x, top + 215); }
  });
  return c;
}
