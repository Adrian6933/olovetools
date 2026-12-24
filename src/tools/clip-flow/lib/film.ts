import type { AudioSample, EncodedPacket, Target } from 'mediabunny';
import type { Cut, Shape } from './types';
import type { Opened } from './media';
import { TALL, layout } from './frame';

export interface FilmJob {
  cuts: Pick<Cut, 'start' | 'end'>[];
  shape: Shape;
  /** Starts on the very frame instead of on the closest full picture before it. */
  exact: boolean;
  target: Target;
  /** Writing on disk cannot go back and move the index to the front. */
  streamed?: boolean;
  onProgress: (fraction: number) => void;
  signal: AbortSignal;
}

/**
 * One video out of one or more stretches. As it is, its packets are copied
 * without touching them: seconds of work and not a bit of quality lost. When
 * the picture changes or the start has to be exact, it is encoded again.
 */
export async function film(from: Opened, job: FilmJob): Promise<void> {
  const { Mp4OutputFormat, Output } = await import('mediabunny');
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: job.streamed ? false : 'in-memory' }), target: job.target });
  try {
    await (job.shape.kind === 'full' && !job.exact ? copy : render)(from, job, output);
    job.signal.throwIfAborted();
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => undefined);
    throw e;
  }
}

type Out = InstanceType<typeof import('mediabunny').Output>;
const total = (cuts: FilmJob['cuts']) => cuts.reduce((n, c) => n + c.end - c.start, 0);

async function copy({ video, audio, zero }: Opened, job: FilmJob, output: Out): Promise<void> {
  const { EncodedAudioPacketSource, EncodedPacketSink, EncodedVideoPacketSource } = await import('mediabunny');
  const [vCodec, aCodec] = [await video.getCodec(), await audio?.getCodec()];
  if (!vCodec) throw new Error('unsupported');
  const vOut = new EncodedVideoPacketSource(vCodec), aOut = aCodec ? new EncodedAudioPacketSource(aCodec) : null;
  output.addVideoTrack(vOut, { rotation: await video.getRotation() });
  if (aOut) output.addAudioTrack(aOut);
  await output.start();
  const vIn = new EncodedPacketSink(video), aIn = audio && aOut ? new EncodedPacketSink(audio) : null;
  const vConfig = (await video.getDecoderConfig()) ?? undefined, aConfig = (await audio?.getDecoderConfig()) ?? undefined, whole = total(job.cuts);
  let at = 0, first = true;
  for (const cut of job.cuts) {
    const start = cut.start + zero, end = cut.end + zero;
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

async function render({ video, audio, zero }: Opened, job: FilmJob, output: Out): Promise<void> {
  const { AudioSampleSink, AudioSampleSource, CanvasSource, VideoSampleSink, canEncodeAudio, canEncodeVideo } = await import('mediabunny');
  const tall = job.shape.kind !== 'full', w = await video.getDisplayWidth(), h = await video.getDisplayHeight();
  const even = (n: number) => Math.round(n / 2) * 2, size = tall ? { width: TALL.w, height: TALL.h } : { width: even(w), height: even(h) };
  const canvas = new OffscreenCanvas(size.width, size.height), ctx = canvas.getContext('2d', { alpha: false })!;
  const fps = Math.min(60, (await video.computePacketStats(120)).averagePacketRate || 30);
  const codec = (await canEncodeVideo('avc', size)) ? 'avc' : (await canEncodeVideo('vp9', size)) ? 'vp9' : 'av1';
  const vOut = new CanvasSource(canvas, { codec, bitrate: Math.round((size.width * size.height * fps) / 1920 / 1080 / 60 * 12_000_000 + 2_000_000), keyFrameInterval: 2 });
  output.addVideoTrack(vOut);
  const hears = !!audio && (await audio.canDecode()), aOut = hears ? new AudioSampleSource({ codec: (await canEncodeAudio('aac')) ? 'aac' : 'opus', bitrate: 160_000 }) : null;
  if (aOut) output.addAudioTrack(aOut);
  await output.start();
  const vIn = new VideoSampleSink(video), aIn = audio && aOut ? new AudioSampleSink(audio) : null, whole = total(job.cuts);
  let at = 0;
  for (const cut of job.cuts) {
    const start = cut.start + zero, end = cut.end + zero, base = at;
    const pictures = async () => {
      let done = base;
      for await (const s of vIn.samples(start, end)) {
        const t = Math.max(done, base + s.timestamp - start), length = s.duration || 1 / fps;
        if (tall) layout(ctx, (c, ...box) => s.draw(c, ...box), w, h, size.width, size.height, job.shape);
        else s.draw(ctx, 0, 0, size.width, size.height);
        s.close();
        job.signal.throwIfAborted();
        await vOut.add(t, length);
        done = t;
        job.onProgress(Math.min(1, t / whole));
      }
    };
    const sound = async () => {
      if (!aIn || !aOut) return;
      let done = base;
      for await (const s of aIn.samples(start, end)) {
        const own: AudioSample = s;
        own.setTimestamp(Math.max(done, base + s.timestamp - start));
        done = own.timestamp + own.duration;
        try { job.signal.throwIfAborted(); await aOut.add(own); } finally { own.close(); }
      }
    };
    await Promise.all([pictures(), sound()]);
    at = base + cut.end - cut.start;
  }
}
