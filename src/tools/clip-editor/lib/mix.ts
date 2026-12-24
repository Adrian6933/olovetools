import type { Opened } from '../../../lib/film/media';
import { stretch } from '../../../lib/sound';
import type { Sound } from './model';

export const RATE = 48_000;
type Open = (src: string) => Promise<Opened>;

/** The sound of a stretch of a file, in its own rate. Null when it is silent there. */
export async function heard(from: Opened, start: number, end: number): Promise<AudioBuffer | null> {
  const { audio, zero } = from;
  if (!audio || !(await audio.canDecode())) return null;
  const { AudioBufferSink } = await import('mediabunny');
  let out: AudioBuffer | null = null;
  for await (const { buffer, timestamp } of new AudioBufferSink(audio).buffers(start + zero, end + zero)) {
    out ??= new AudioBuffer({ length: Math.max(1, Math.ceil((end - start) * buffer.sampleRate)), numberOfChannels: Math.min(2, buffer.numberOfChannels), sampleRate: buffer.sampleRate });
    const at = Math.round((timestamp - zero - start) * out.sampleRate), skip = Math.max(0, -at), room = out.length - Math.max(0, at);
    if (skip < buffer.length && room > 0) for (let c = 0; c < out.numberOfChannels; c++) out.copyToChannel(buffer.getChannelData(c).subarray(skip, skip + room), c, Math.max(0, at));
  }
  return out;
}

/** Mixes the film by windows, so an hour of music never has to fit in memory at once. */
export function mixer(sounds: Sound[], open: Open): (a: number, b: number) => Promise<AudioBuffer> {
  const slowed = new Map<string, Promise<AudioBuffer | null>>();
  return async (a, b) => {
    const ctx = new OfflineAudioContext(2, Math.max(1, Math.round((b - a) * RATE)), RATE);
    for (const s of sounds) {
      if (s.end <= a) slowed.delete(s.id);
      const from = Math.max(a, s.at), to = Math.min(b, s.end);
      if (to - from < 0.001) continue;
      const node = ctx.createBufferSource(), level = ctx.createGain(), n = Math.max(2, Math.ceil((to - from) * 50) + 1);
      let offset = 0;
      if (s.speed === 1) node.buffer = await heard(await open(s.src), s.from + from - s.at, s.from + to - s.at);
      else {
        // Changing the pace needs the whole stretch, or each window would start with a click.
        if (!slowed.has(s.id)) slowed.set(s.id, open(s.src).then(o => heard(o, s.from, s.from + (s.end - s.at) * s.speed)).then(x => x && stretch(x, 1 / s.speed)));
        node.buffer = await slowed.get(s.id)!;
        offset = from - s.at;
      }
      if (!node.buffer) continue;
      level.gain.setValueCurveAtTime(Float32Array.from({ length: n }, (_, i) => s.gain(from + ((to - from) * i) / (n - 1))), from - a, to - from);
      node.connect(level).connect(ctx.destination);
      node.start(from - a, offset, to - from);
    }
    return ctx.startRendering();
  };
}
