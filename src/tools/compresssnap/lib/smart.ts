import { encode, supportedFormats } from './encode';
import type { CompressSettings, EncodeResponse, OutputFormat } from './types';

/** `best` writes every format the browser can and keeps the lightest file. */
export type SmartSettings = CompressSettings & { best?: boolean };

const hasAlpha = (bitmap: ImageBitmap): boolean => {
  const c = new OffscreenCanvas(64, 64), g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(bitmap, 0, 0, 64, 64);
  const { data } = g.getImageData(0, 0, 64, 64);
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true;
  return false;
};

/** Reaches the byte budget even when quality alone cannot: fewer colours for PNG, then fewer pixels. */
async function fit(bitmap: ImageBitmap, s: SmartSettings, mime: string): Promise<EncodeResponse> {
  const budget = s.targetBytes, png = (s.format === 'original' ? mime : s.format) === 'image/png';
  if (!budget) return encode(bitmap, s, mime);
  let r = await encode(bitmap, { ...s, pngColors: png ? 256 : 0 }, mime), attempts = r.attempts;
  if (png) for (const pngColors of [128, 64, 32]) { if (r.blob.size <= budget) break; r = await encode(bitmap, { ...s, pngColors }, mime); attempts++; }
  for (let i = 0; i < 6 && r.blob.size > budget && Math.max(r.width, r.height) > 48; i++) {
    const k = Math.max(0.35, Math.min(0.93, Math.sqrt(budget / r.blob.size) * 0.95));
    r = await encode(bitmap, { ...s, pngColors: png ? 64 : 0, resizeMode: 'dimensions', width: Math.max(1, Math.round(r.width * k)), height: Math.max(1, Math.round(r.height * k)), maintainAspectRatio: true }, mime); attempts += r.attempts;
  }
  return { ...r, attempts };
}

export async function smartEncode(bitmap: ImageBitmap, s: SmartSettings, mime: string): Promise<EncodeResponse> {
  if (!s.best) return fit(bitmap, s, mime);
  const can = await supportedFormats(), wanted: OutputFormat[] = ['image/avif', 'image/webp', ...(hasAlpha(bitmap) ? [] : ['image/jpeg' as const])];
  let best: EncodeResponse | null = null;
  // The same number means less loss in AVIF than in the others, so it is asked for a little less.
  for (const format of wanted) if (can.includes(format)) { const r = await fit(bitmap, { ...s, format, quality: format === 'image/avif' ? Math.max(10, s.quality - 18) : s.quality }, mime); if (!best || r.blob.size < best.blob.size) best = r; }
  return best ?? fit(bitmap, { ...s, format: 'image/jpeg' }, mime);
}
