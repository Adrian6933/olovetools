import type { AudioSample, EncodedPacket, Target } from 'mediabunny';
import type { Shape } from './types';
import type { Opened } from './media';
import { TALL, layout, type Ctx } from './frame';

/** A stretch of a video, in its own seconds. */
export interface Part { from: Opened; start: number; end: number; shape: Shape }

export interface FilmJob {
  /** Played one after another. They may come from different videos. */
  parts: Part[];
  /** Starts on the very frame instead of on the closest full picture before it. */
  exact: boolean;
  /** Draws on top of every picture. */
  over?: (ctx: Ctx, W: number, H: number, part: number) => void;
  target: Target;
  /** Writing on disk cannot go back and move the index to the front. */
  streamed?: boolean;
  onProgress: (fraction: number) => void;
  signal: AbortSignal;
}

type Out = InstanceType<typeof import('mediabunny').Output>;
const total = (parts: Part[]) => parts.reduce((n, p) => n + p.end - p.start, 0);
const even = (n: number) => Math.round(n / 2) * 2;

/**
 * One video out of one or more stretches. As it is, its packets are copied
 * without touching them: seconds of work and not a bit of quality lost. When
 * the picture changes, the start has to be exact or the stretches come from
 * different videos, it is encoded again.
 */
export async function film(job: FilmJob): Promise<void> {
  const { Mp4OutputFormat, Output } = await import('mediabunny');
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: job.streamed ? false : 'in-memory' }), target: job.target });
  const untouched = !job.exact && !job.over && job.parts.every(p => p.shape.kind === 'full' && p.from === job.parts[0].from);
  try {
    await (untouched ? copy : render)(job, output);
    job.signal.throwIfAborted();
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => undefined);
    throw e;
  }
}

async function copy(job: FilmJob, output: Out): Promise<void> {
  const { EncodedAudioPacketSource, EncodedPacketSink, EncodedVideoPacketSource } = await import('mediabunny');
  const { video, audio, zero } = job.parts[0].from;
  const [vCodec, aCodec] = [await video.getCodec(), await audio?.getCodec()];
  if (!vCodec) throw new Error('unsupported');
  const vOut = new EncodedVideoPacketSource(vCodec), aOut = aCodec ? new EncodedAudioPacketSource(aCodec) : null;
  output.addVideoTrack(vOut, { rotation: await video.getRotation() });
  if (aOut) output.addAudioTrack(aOut);
  await output.start();
  const vIn = new EncodedPacketSink(video), aIn = audio && aOut ? new EncodedPacketSink(audio) : null;
  const vConfig = (await video.getDecoderConfig()) ?? undefined, aConfig = (await audio?.getDecoderConfig()) ?? undefined, whole = total(job.parts);
  let at = 0, first = true;
  for (const part of job.parts) {
    const start = part.start + zero, end = part.end + zero;
    const key = (await vIn.getKeyPacket(start)) ?? (await vIn.getFirstKeyPacket());
    if (!key) throw new Error('unsupported');
    const base = at, shift = base - key.timestamp;
    let last = base;
    const move = (p: EncodedPacket) => { const t = p.timestamp + shift; last = Math.max(last, t + p.duration); return p.clone({ timestamp: Math.max(0, t) }); };
    const pictures = async () => {
      let meta = first ? { decoderConfig: vConfig } : undefined;
      for await (const p of vIn.packets(key)) {
        job.signal.throwIfAborted();
        if (p.timestamp >= end) break;
        await vOut.add(move(p), meta);
        meta = undefined;
        job.onProgress(Math.min(1, (base + Math.max(0, p.timestamp - start)) / whole));
      }
    };
    const sound = async () => {
      if (!aIn || !aOut) return;
      let meta = first ? { decoderConfig: aConfig } : undefined;
      const begin = (await aIn.getPacket(key.timestamp)) ?? (await aIn.getFirstPacket());
      if (!begin) return;
      for await (const p of aIn.packets(begin)) {
        job.signal.throwIfAborted();
        if (p.timestamp >= end) break;
        if (p.timestamp < key.timestamp - 0.001) continue;
        await aOut.add(move(p), meta);
        meta = undefined;
      }
    };
    await Promise.all([pictures(), sound()]);
    at = last;
    first = false;
  }
}

/** The sheet everything fits on, and how smooth it has to be. */
async function sheet(parts: Part[]): Promise<{ width: number; height: number; fps: number }> {
  let width = 0, height = 0, fps = 0;
  for (const { video } of new Set(parts.map(p => p.from))) {
    const w = even(await video.getDisplayWidth()), h = even(await video.getDisplayHeight());
    if (w * h > width * height) [width, height] = [w, h];
    fps = Math.max(fps, (await video.computePacketStats(120)).averagePacketRate || 30);
  }
  return parts.some(p => p.shape.kind !== 'full') ? { width: TALL.w, height: TALL.h, fps: Math.min(60, fps) } : { width, height, fps: Math.min(60, fps) };
}

async function render(job: FilmJob, output: Out): Promise<void> {
  const { AudioSampleSink, AudioSampleSource, CanvasSource, VideoSampleSink, canEncodeAudio, canEncodeVideo } = await import('mediabunny');
  const { width, height, fps } = await sheet(job.parts), size = { width, height };
  const canvas = new OffscreenCanvas(width, height), ctx = canvas.getContext('2d', { alpha: false })!;
  const codec = (await canEncodeVideo('avc', size)) ? 'avc' : (await canEncodeVideo('vp9', size)) ? 'vp9' : 'av1';
  const vOut = new CanvasSource(canvas, { codec, bitrate: Math.round((width * height * fps) / 1920 / 1080 / 60 * 12_000_000 + 2_000_000), keyFrameInterval: 2 });
  output.addVideoTrack(vOut);
  const heard = await Promise.all(job.parts.map(async ({ from: { audio } }) => !!audio && (await audio.canDecode())));
  // Two videos may not sound alike inside: every one is brought to the same rate.
  const mixed = new Set(job.parts.map(p => p.from)).size > 1;
  const aOut = heard.some(Boolean) ? new AudioSampleSource({ codec: (await canEncodeAudio('aac')) ? 'aac' : 'opus', bitrate: 160_000, transform: mixed ? { numberOfChannels: 2, sampleRate: 48_000 } : undefined }) : null;
  if (aOut) output.addAudioTrack(aOut);
  await output.start();
  const whole = total(job.parts);
  let at = 0;
  for (const [i, part] of job.parts.entries()) {
    const { video, audio, zero } = part.from, w = await video.getDisplayWidth(), h = await video.getDisplayHeight();
    const start = part.start + zero, end = part.end + zero, base = at;
    const pictures = async () => {
      let done = base;
      for await (const s of new VideoSampleSink(video).samples(start, end)) {
        const t = Math.max(done, base + s.timestamp - start), length = s.duration || 1 / fps;
        layout(ctx, (c, ...box) => s.draw(c, ...box), w, h, width, height, part.shape);
        s.close();
        job.over?.(ctx, width, height, i);
        job.signal.throwIfAborted();
        await vOut.add(t, length);
        done = t;
        job.onProgress(Math.min(1, t / whole));
      }
    };
    const sound = async () => {
      if (!audio || !aOut || !heard[i]) return;
      let done = base;
      for await (const s of new AudioSampleSink(audio).samples(start, end)) {
        const own: AudioSample = s;
        own.setTimestamp(Math.max(done, base + s.timestamp - start));
        done = own.timestamp + own.duration;
        try { job.signal.throwIfAborted(); await aOut.add(own); } finally { own.close(); }
      }
    };
    await Promise.all([pictures(), sound()]);
    at = base + part.end - part.start;
  }
}
