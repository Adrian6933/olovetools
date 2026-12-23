import { imagesToPdf } from '../../../lib/pdfPages';
import { WorkerPool } from '../../../lib/workerPool';
import type { EncodeOutcome, RawPixels } from './encode';
import type { TraceJob } from './trace.worker';
import type { OutputId } from './types';

/** Wraps the pixels the worker returned into the formats that no browser writes by itself. */
export async function finishContainer(target: OutputId, r: EncodeOutcome, colors: number): Promise<Blob> {
  if (target === 'pdf') return imagesToPdf([r.blob]);
  if (target === 'tiff') return toTiff(need(r));
  if (target === 'gif') return toGif(need(r));
  if (target === 'bmp') return toBmp(need(r));
  if (target === 'svg') return toSvg(need(r), colors);
  return r.blob;
}
const need = (r: EncodeOutcome): RawPixels => { if (!r.rgba) throw new Error('pixels'); return r.rgba; };

async function toTiff({ data, width, height }: RawPixels): Promise<Blob> {
  const m = await import('utif'), UTIF = ((m as { default?: unknown }).default ?? m) as { encodeImage(d: Uint8ClampedArray, w: number, h: number): ArrayBuffer };
  return new Blob([UTIF.encodeImage(data, width, height)], { type: 'image/tiff' });
}
async function toGif({ data, width, height }: RawPixels): Promise<Blob> {
  const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
  let clear = false; for (let i = 3; i < data.length && !clear; i += 4) clear = data[i] < 128;
  const format = clear ? 'rgba4444' : 'rgb565', palette = quantize(data, 256, { format, oneBitAlpha: clear }), index = applyPalette(data, palette, format), hole = palette.findIndex((c: number[]) => c[3] === 0), g = GIFEncoder();
  g.writeFrame(index, width, height, { palette, transparent: clear && hole >= 0, transparentIndex: Math.max(0, hole) }); g.finish();
  return new Blob([g.bytes() as BlobPart], { type: 'image/gif' });
}
function toBmp({ data, width, height }: RawPixels): Blob {
  const row = Math.ceil((width * 3) / 4) * 4, buf = new ArrayBuffer(54 + row * height), v = new DataView(buf), out = new Uint8Array(buf);
  v.setUint16(0, 0x424d); v.setUint32(2, buf.byteLength, true); v.setUint32(10, 54, true); v.setUint32(14, 40, true); v.setInt32(18, width, true); v.setInt32(22, height, true); v.setUint16(26, 1, true); v.setUint16(28, 24, true); v.setUint32(34, row * height, true); v.setInt32(38, 2835, true); v.setInt32(42, 2835, true);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const s = (y * width + x) * 4, d = 54 + (height - 1 - y) * row + x * 3; out[d] = data[s + 2]; out[d + 1] = data[s + 1]; out[d + 2] = data[s]; }
  return new Blob([buf], { type: 'image/bmp' });
}
let tracer: WorkerPool<TraceJob, string> | null = null;
async function toSvg(p: RawPixels, colors: number): Promise<Blob> {
  tracer ??= new WorkerPool<TraceJob, string>(() => new Worker(new URL('./trace.worker.ts', import.meta.url), { type: 'module' }), 1);
  const svg = await tracer.run(async () => ({ job: { data: p.data, width: p.width, height: p.height, colors }, transfer: [p.data.buffer as ArrayBuffer] }));
  return new Blob([svg!], { type: 'image/svg+xml' });
}
