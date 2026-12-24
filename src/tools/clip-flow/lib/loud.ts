import type { Moment } from './types';

/** People react after the thing happens, so more is kept from before the noise. */
const BEFORE = 18, AFTER = 12;

/** Picks the loudest stretches out of one level per second, compared with what surrounds them. */
export function peaks(levels: ArrayLike<number>, count = 8, before = BEFORE, after = AFTER): Moment[] {
  const n = levels.length, sums = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) sums[i + 1] = sums[i] + levels[i];
  const mean = (a: number, b: number) => { const x = Math.max(0, a), y = Math.min(n, b); return y > x ? (sums[y] - sums[x]) / (y - x) : 0; };
  const score = Array.from({ length: n }, (_, i) => mean(i - 1, i + 2) / (mean(i - 90, i + 90) + 0.01));
  const order = score.map((_, i) => i).sort((a, b) => score[b] - score[a]), found: number[] = [];
  for (const i of order) {
    if (found.length >= count || score[i] < 1.25) break;
    if (found.every(f => Math.abs(f - i) > before + after)) found.push(i);
  }
  const top = found.length ? score[found[0]] - 1 : 1;
  return found.map(i => ({ start: Math.max(0, i - before), end: Math.min(n, i + after), title: '', weight: Math.max(0.1, (score[i] - 1) / top) }));
}

/** Listens to a whole file and returns its loudest moments. */
export async function loudest(blob: Blob, onProgress: (f: number) => void, signal: AbortSignal): Promise<Moment[]> {
  const { ALL_FORMATS, AudioSampleSink, BlobSource, CanvasSink, Input } = await import('mediabunny');
  const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track || !(await track.canDecode())) return [];
    const seconds = Math.ceil(await track.computeDuration()), sum = new Float64Array(seconds + 1), count = new Float64Array(seconds + 1);
    let shown = 0;
    for await (const s of new AudioSampleSink(track).samples()) {
      const at = Math.max(0, Math.min(seconds, Math.floor(s.timestamp))), data = new Float32Array(s.allocationSize({ planeIndex: 0, format: 'f32-planar' }) / 4);
      s.copyTo(data, { planeIndex: 0, format: 'f32-planar' });
      s.close();
      signal.throwIfAborted();
      for (let i = 0; i < data.length; i += 8) { sum[at] += data[i] * data[i]; count[at]++; }
      if (performance.now() - shown > 100) { shown = performance.now(); onProgress(at / seconds); }
    }
    const found = peaks(Array.from({ length: seconds }, (_, i) => (count[i] ? Math.sqrt(sum[i] / count[i]) : 0)));
    const video = await input.getPrimaryVideoTrack();
    if (!video || !(await video.canDecode())) return found;
    // A look at the loud second itself, which is not the one the stretch starts with.
    const sink = new CanvasSink(video, { width: 320, height: 180, fit: 'cover' }), out: Moment[] = [];
    for (const m of found) { signal.throwIfAborted(); const c = (await sink.getCanvas(m.end - AFTER + 1))?.canvas; out.push(c instanceof HTMLCanvasElement ? { ...m, thumb: c.toDataURL('image/jpeg', 0.7) } : m); }
    return out;
  } finally {
    input.dispose();
  }
}
