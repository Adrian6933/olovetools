import type { CapturedFrame } from '../types';
import { formatTimecode, seekExact } from './video';

/** Variance of the Laplacian on a small copy: the higher, the more fine detail survives the blur. */
function sharpness(video: HTMLVideoElement, ctx: CanvasRenderingContext2D, w: number, h: number): number {
  ctx.drawImage(video, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data, g = new Float32Array(w * h);
  for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
  let sum = 0, sq = 0, n = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w];
    sum += l; sq += l * l; n++;
  }
  return sq / n - (sum / n) ** 2;
}

/** Looks at the frames around the playhead and leaves the video on the least blurry one. */
export async function seekSharpest(video: HTMLVideoElement, fps: number, reach = 0.4): Promise<number> {
  const w = Math.min(480, video.videoWidth), h = Math.max(3, Math.round((w * video.videoHeight) / video.videoWidth));
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const origin = video.currentTime, step = Math.max(1 / fps, reach / 12);
  let best = origin, top = -1;
  for (let t = Math.max(0, origin - reach); t <= Math.min(video.duration, origin + reach); t += step) {
    await seekExact(video, t);
    const s = sharpness(video, ctx, w, h);
    if (s > top * 1.02) { top = s; best = video.currentTime; }
  }
  await seekExact(video, best);
  return best;
}

/** One image with every captured frame and its time, for storyboards and quick reviews. */
export async function contactSheet(frames: CapturedFrame[], columns: number, dark: boolean, fps: number | null): Promise<Blob> {
  const cell = 480, gap = 24, label = 44;
  const first = frames[0], ch = Math.round((cell * first.height) / first.width), rows = Math.ceil(frames.length / columns);
  const c = Object.assign(document.createElement('canvas'), { width: columns * (cell + gap) + gap, height: rows * (ch + label + gap) + gap });
  const x = c.getContext('2d')!;
  x.fillStyle = dark ? '#000' : '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.font = '500 22px system-ui, sans-serif'; x.textBaseline = 'middle';
  for (const [i, f] of frames.entries()) {
    const b = await createImageBitmap(f.blob), px = gap + (i % columns) * (cell + gap), py = gap + Math.floor(i / columns) * (ch + label + gap);
    x.drawImage(b, px, py, cell, ch); b.close();
    x.fillStyle = dark ? '#a1a1a6' : '#6e6e73'; x.fillText(formatTimecode(f.time, fps), px + 2, py + ch + label / 2);
  }
  return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('encode'))), 'image/png'));
}
