import { blobOf, canvasOf } from './sources';

/** A signature ready to place: strokes when it was drawn, a picture with a clear background otherwise. */
export type Signature = { id: string; w: number; h: number; color: string } & ({ kind: 'ink'; lines: number[][]; width: number } | { kind: 'image'; src: string });

const dataUrl = (b: Blob): Promise<string> => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => no(r.error); r.readAsDataURL(b); });

export async function written(text: string, font: string, color: string): Promise<{ src: string; w: number; h: number }> {
  const size = 160, css = `${size}px ${font}`; await document.fonts.load(css, text).catch(() => undefined); const probe = canvasOf(1, 1).getContext('2d')!; probe.font = css; const m = probe.measureText(text), pad = 12, left = Math.max(0, m.actualBoundingBoxLeft), c = canvasOf(left + m.actualBoundingBoxRight + pad * 2, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent + pad * 2), g = c.getContext('2d')!;
  g.font = css; g.fillStyle = color; g.fillText(text, left + pad, m.actualBoundingBoxAscent + pad); return { src: await dataUrl(await blobOf(c, 'image/png')), w: c.width, h: c.height };
}
/** Lifts the ink off a photo of a signature on paper. */
export async function lifted(file: Blob, color: string): Promise<{ src: string; w: number; h: number } | null> {
  const img = await createImageBitmap(file), k = Math.min(1, 1200 / Math.max(img.width, img.height)), c = canvasOf(img.width * k, img.height * k), g = c.getContext('2d', { willReadFrequently: true })!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); img.close();
  const { width: w, height: h } = c, px = g.getImageData(0, 0, w, h), d = px.data, lum = new Uint8Array(w * h), cell = 24, cw = Math.ceil(w / cell), light = new Float32Array(cw * Math.ceil(h / cell)); for (let i = 0; i < lum.length; i++) lum[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const at = Math.floor(y / cell) * cw + Math.floor(x / cell); light[at] = Math.max(light[at], lum[y * w + x]); }
  const rgb = parseInt(color.slice(1), 16); let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, paper = light[Math.floor(y / cell) * cw + Math.floor(x / cell)], a = Math.min(1, Math.max(0, (paper - lum[i]) / Math.max(40, paper * 0.55) - 0.28) * 2.2); d[i * 4] = rgb >> 16; d[i * 4 + 1] = (rgb >> 8) & 255; d[i * 4 + 2] = rgb & 255; d[i * 4 + 3] = a * 255; if (a > 0.5) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
  if (x1 - x0 < 8 || y1 - y0 < 4) return null; g.clearRect(0, 0, w, h); g.putImageData(px, 0, 0); const pad = 6, X = Math.max(0, x0 - pad), Y = Math.max(0, y0 - pad), W = Math.min(w, x1 + pad) - X, H = Math.min(h, y1 + pad) - Y, out = canvasOf(W, H); out.getContext('2d')!.drawImage(c, X, Y, W, H, 0, 0, W, H); return { src: await dataUrl(await blobOf(out, 'image/png')), w: W, h: H };
}
