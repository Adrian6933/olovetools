import { convertVideo, videoFrames, type Cut } from '../../../lib/video';
import { encodeGif, encodeMp4 } from '../../../lib/encode';
import { encodeSound } from '../../../lib/sound';
import { decodeFile } from '../../../lib/decodeImage';

export type CutFormat = 'mp4' | 'gif' | 'mp3';
type Report = (fraction: number) => void;

const decodeAudio = async (blob: Blob): Promise<AudioBuffer> => new OfflineAudioContext(2, 1, 44100).decodeAudioData(await blob.arrayBuffer());

/** A stretch of a video as video, GIF or sound only. */
export async function cutVideo(blob: Blob, cut: Cut, format: CutFormat, title: string, onProgress: Report, signal: AbortSignal): Promise<Blob> {
  if (format === 'mp4') return convertVideo(blob, { format: 'mp4', cut, onProgress, signal });
  if (format === 'gif') return encodeGif({ ...(await videoFrames(blob, { cut, width: 480, fps: 12, willRead: true })), onProgress, signal, loop: true });
  const sound = await convertVideo(blob, { format: 'wav', cut, onProgress: p => onProgress(p * 0.6), signal });
  return encodeSound(await decodeAudio(sound), 'mp3', 192, { title });
}

const SECONDS = 3, FPS = 30, FADE = 0.4;

/** Photos as a vertical video, each one sliding over a blurred copy of itself, with the song under them. */
export async function photosToVideo(photos: Blob[], song: Blob | null, onProgress: Report, signal: AbortSignal): Promise<Blob> {
  const pics = await Promise.all(photos.map(async (b, i) => (await decodeFile(new File([b], `${i}.jpg`, { type: b.type }))).bitmap));
  const tall = pics.filter(p => p.height >= p.width).length * 2 >= pics.length;
  const canvas = Object.assign(document.createElement('canvas'), tall ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 });
  const ctx = canvas.getContext('2d')!;
  const place = (p: ImageBitmap, cover: boolean) => {
    const k = (cover ? Math.max : Math.min)(canvas.width / p.width, canvas.height / p.height);
    ctx.drawImage(p, (canvas.width - p.width * k) / 2, (canvas.height - p.height * k) / 2, p.width * k, p.height * k);
  };
  const sheets = pics.map(p => {
    ctx.filter = 'blur(40px) brightness(.6)'; place(p, true);
    ctx.filter = 'none'; place(p, false);
    const copy = new OffscreenCanvas(canvas.width, canvas.height);
    copy.getContext('2d')!.drawImage(canvas, 0, 0);
    p.close();
    return copy;
  });
  const seconds = sheets.length * SECONDS;
  return encodeMp4({
    canvas, fps: FPS, frames: seconds * FPS, onProgress, signal, bitrate: 8_000_000,
    audio: song ? await loopSong(await decodeAudio(song), seconds) : undefined,
    draw: i => {
      const at = i / FPS, n = Math.floor(at / SECONDS), into = at - n * SECONDS;
      const slide = n > 0 && into < FADE ? 1 - (1 - into / FADE) ** 3 : 1;
      if (slide < 1) ctx.drawImage(sheets[n - 1], -slide * canvas.width, 0);
      ctx.drawImage(sheets[n], (1 - slide) * canvas.width, 0);
    },
  });
}

/** The song repeated or cut to `seconds`, fading out at the end. */
async function loopSong(song: AudioBuffer, seconds: number): Promise<AudioBuffer> {
  const room = new OfflineAudioContext(2, Math.round(seconds * 44100), 44100);
  const source = new AudioBufferSourceNode(room, { buffer: song, loop: true }), gain = room.createGain();
  gain.gain.setValueAtTime(1, Math.max(0, seconds - 1.2));
  gain.gain.linearRampToValueAtTime(0, seconds);
  source.connect(gain).connect(room.destination);
  source.start();
  return room.startRendering();
}
