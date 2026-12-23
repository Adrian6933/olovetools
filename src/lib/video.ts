import type { FrameJob } from './encode';

/** Cuts, resizes and converts media in the browser. Everything loads on first use. */
import type { VideoSample } from 'mediabunny';

export interface Cut { start: number; end: number }
export type VideoFormat = 'mp4' | 'webm' | 'm4a' | 'wav';
export interface MediaInfo { duration: number; width: number; height: number; fps: number; video: boolean; audio: boolean }

const lib = () => import('mediabunny');
async function open(blob: Blob) {
  const { Input, BlobSource, ALL_FORMATS } = await lib();
  return new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
}

export async function probeMedia(blob: Blob): Promise<MediaInfo> {
  const input = await open(blob);
  const [v, a, duration] = [await input.getPrimaryVideoTrack(), await input.getPrimaryAudioTrack(), await input.computeDuration()];
  const fps = v ? (await v.computePacketStats(60)).averagePacketRate : 0;
  return { duration, width: v?.displayWidth ?? 0, height: v?.displayHeight ?? 0, fps, video: !!v, audio: !!a };
}

export async function convertVideo(blob: Blob, o: ConvertOptions): Promise<Blob> {
  const cut = o.cut && { start: Math.round(o.cut.start * 1000) / 1000, end: Math.round(o.cut.end * 1000) / 1000 };
  try {
    return await convertOnce(blob, { ...o, cut });
  } catch (e) {
    // A cut that lands a hair before an audio packet boundary leaves it with zero samples: nudge it.
    if (!(e instanceof RangeError) || !cut) throw e;
    return convertOnce(blob, { ...o, cut: { start: cut.start + 0.004, end: cut.end - 0.004 } });
  }
}

interface ConvertOptions { format: VideoFormat; cut?: Cut; width?: number; fps?: number; mute?: boolean; bitrate?: number; /** Draws over every frame, already at its final size. */ paint?: (ctx: OffscreenCanvasRenderingContext2D, w: number, h: number, seconds: number) => void; /** Puts every frame on a sheet of another size, for borders and captions around the picture. */ sheet?: { width: number; height: number; draw: (ctx: OffscreenCanvasRenderingContext2D, frame: OffscreenCanvas) => void }; onProgress?: (fraction: number) => void; signal?: AbortSignal }

async function convertOnce(blob: Blob, o: ConvertOptions): Promise<Blob> {
  const { Output, BufferTarget, Mp4OutputFormat, WebMOutputFormat, WavOutputFormat, Conversion } = await lib();
  const input = await open(blob);
  const target = new BufferTarget();
  const soundOnly = o.format === 'm4a' || o.format === 'wav';
  const format = o.format === 'webm' ? new WebMOutputFormat() : o.format === 'wav' ? new WavOutputFormat() : new Mp4OutputFormat({ fastStart: 'in-memory' });
  let sheet: OffscreenCanvas | null = null;
  let page: OffscreenCanvas | null = null;
  const process = (o.paint || o.sheet) && ((sample: VideoSample) => {
    const w = sample.displayWidth, h = sample.displayHeight;
    if (sheet?.width !== w || sheet.height !== h) sheet = new OffscreenCanvas(w, h);
    const ctx = sheet.getContext('2d')!;
    sample.draw(ctx, 0, 0, w, h); ctx.save(); o.paint?.(ctx, w, h, sample.timestamp); ctx.restore();
    if (!o.sheet) return sheet;
    page ??= new OffscreenCanvas(o.sheet.width, o.sheet.height); o.sheet.draw(page.getContext('2d')!, sheet);
    return page;
  });
  const job = await Conversion.init({
    input,
    output: new Output({ format, target }),
    tracks: 'primary',
    trim: o.cut,
    showWarnings: false,
    video: soundOnly ? { discard: true } : { width: o.width ? Math.round(o.width / 2) * 2 : undefined, frameRate: o.fps, bitrate: o.bitrate, ...(process ? { process, forceTranscode: true, ...(o.sheet ? { processedWidth: o.sheet.width, processedHeight: o.sheet.height } : {}) } : {}) },
    audio: o.mute ? { discard: true } : {},
  });
  if (!job.isValid) throw new Error(job.discardedTracks.map((d) => d.reason).join(', ') || 'unsupported');
  job.onProgress = (p) => o.onProgress?.(p);
  o.signal?.addEventListener('abort', () => void job.cancel(), { once: true });
  await job.execute();
  o.signal?.throwIfAborted();
  return new Blob([target.buffer!], { type: { mp4: 'video/mp4', webm: 'video/webm', m4a: 'audio/mp4', wav: 'audio/wav' }[o.format] });
}

/** Decoded frames at even intervals, drawn on one canvas. `paint` can add captions or crop. */
export async function videoFrames(blob: Blob, o: { cut: Cut; width: number; fps: number; speed?: number; paint?: (ctx: CanvasRenderingContext2D, frame: CanvasImageSource, w: number, h: number, t: number) => void; height?: number; willRead?: boolean }): Promise<Omit<FrameJob, 'onProgress' | 'signal'>> {
  const { CanvasSink } = await lib();
  const input = await open(blob);
  const track = await input.getPrimaryVideoTrack();
  if (!track) throw new Error('no-video');
  const speed = o.speed ?? 1;
  const w = Math.round(o.width / 2) * 2, h = o.height ?? Math.round((w * track.displayHeight) / track.displayWidth / 2) * 2;
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const first = await track.getFirstTimestamp();
  const frames = Math.max(1, Math.round(((o.cut.end - o.cut.start) / speed) * o.fps));
  const at = (i: number) => Math.max(first, o.cut.start + (i / o.fps) * speed);
  const sink = new CanvasSink(track, { poolSize: 2, ...(o.paint ? {} : { width: w, height: h, fit: 'cover' as const }) });
  const stream = sink.canvasesAtTimestamps((function* () { for (let i = 0; i < frames; i++) yield at(i); })());
  return {
    canvas, frames, fps: o.fps,
    // Frames are requested in order, so the decoder never has to seek backwards.
    draw: async (i) => {
      const { value } = await stream.next();
      if (!value) return;
      if (o.paint) o.paint(ctx, value.canvas, w, h, at(i)); else ctx.drawImage(value.canvas, 0, 0, w, h);
    },
  };
}

/** Small stills spread over the clip, for timelines and pickers. */
export async function thumbnails(blob: Blob, count: number, height = 72): Promise<string[]> {
  const { CanvasSink } = await lib();
  const input = await open(blob);
  const track = await input.getPrimaryVideoTrack();
  if (!track) return [];
  const duration = await input.computeDuration(), first = await track.getFirstTimestamp();
  const sink = new CanvasSink(track, { height, poolSize: 1 });
  const out: string[] = [];
  for await (const f of sink.canvasesAtTimestamps(Array.from({ length: count }, (_, i) => Math.max(first, ((i + 0.5) / count) * duration)))) {
    const c = f?.canvas;
    out.push(!c ? '' : c instanceof HTMLCanvasElement ? c.toDataURL('image/jpeg', 0.7) : URL.createObjectURL(await c.convertToBlob({ type: 'image/jpeg', quality: 0.7 })));
  }
  return out;
}
