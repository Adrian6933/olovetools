/**
 * Canvas frames to GIF or MP4, shared by the tools that export animation.
 * `draw(i)` paints frame `i` on the canvas; the encoder reads it back.
 */
export interface FrameJob {
  canvas: HTMLCanvasElement;
  frames: number;
  fps: number;
  draw: (i: number) => void | Promise<void>;
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

const breathe = () => new Promise<void>((r) => setTimeout(r, 0));

export async function encodeGif(job: FrameJob & { colors?: number; transparent?: boolean; loop?: boolean; /** Milliseconds each frame stays, instead of a steady `fps`. */ delays?: number[] }): Promise<Blob> {
  const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
  const { canvas, frames, fps, draw, onProgress, signal, colors = 256, transparent = false, loop = true, delays } = job;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const gif = GIFEncoder();
  const format = transparent ? 'rgba4444' : 'rgb565';
  // GIF delays are whole hundredths of a second: carry the rounding error so long clips keep their length.
  let clock = 0;
  let last = performance.now();
  for (let i = 0; i < frames; i++) {
    signal?.throwIfAborted();
    await draw(i);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const palette = quantize(data, colors, { format, oneBitAlpha: transparent });
    const index = applyPalette(data, palette, format);
    const clear = transparent ? palette.findIndex((c) => c[3] === 0) : -1;
    const next = delays ? clock + Math.round(delays[i] / 10) : Math.round(((i + 1) * 100) / fps);
    gif.writeFrame(index, canvas.width, canvas.height, { palette, delay: Math.max(2, next - clock) * 10, repeat: loop ? 0 : -1, ...(clear >= 0 ? { transparent: true, transparentIndex: clear, dispose: 2 } : {}) });
    clock = next;
    onProgress?.((i + 1) / frames);
    if (performance.now() - last > 60) { await breathe(); last = performance.now(); }
  }
  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}

/** H.264 needs WebCodecs; Firefox on Android and old Safari do not have it. */
export const canEncodeMp4 = (): boolean => typeof window !== 'undefined' && 'VideoEncoder' in window;

/** The canvas must have even sides (H.264 refuses odd ones). */
export async function encodeMp4(job: FrameJob & { bitrate?: number; audio?: AudioBuffer }): Promise<Blob> {
  const { Output, Mp4OutputFormat, BufferTarget, CanvasSource, AudioBufferSource, QUALITY_HIGH, canEncodeVideo, canEncodeAudio } = await import('mediabunny');
  const { canvas, frames, fps, draw, onProgress, signal, bitrate, audio } = job;
  const size = { width: canvas.width, height: canvas.height };
  const codec = (await canEncodeVideo('avc', size)) ? 'avc' : (await canEncodeVideo('vp9', size)) ? 'vp9' : 'av1';
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const source = new CanvasSource(canvas, { codec, bitrate: bitrate ?? QUALITY_HIGH });
  output.addVideoTrack(source, { frameRate: fps });
  // Every phone plays AAC; Opus is there for the browsers that cannot write it.
  const sound = audio && new AudioBufferSource({ codec: (await canEncodeAudio('aac', { numberOfChannels: audio.numberOfChannels, sampleRate: audio.sampleRate, bitrate: 160_000 })) ? 'aac' : 'opus', bitrate: 160_000 });
  if (sound) output.addAudioTrack(sound);
  await output.start();
  try {
    if (sound) await sound.add(audio);
    for (let i = 0; i < frames; i++) {
      signal?.throwIfAborted();
      await draw(i);
      await source.add(i / fps, 1 / fps);
      onProgress?.((i + 1) / frames);
    }
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => undefined);
    throw e;
  }
  return new Blob([output.target.buffer!], { type: 'video/mp4' });
}
