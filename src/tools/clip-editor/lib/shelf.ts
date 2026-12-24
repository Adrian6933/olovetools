import { decodeFile } from '../../../lib/decodeImage';
import { keep, kept } from '../../../lib/keep';
import { probeMedia, thumbnails } from '../../../lib/video';
import type { Film } from './model';

/** A file of the person's, ready to be used in any number of pieces. */
export interface Source { id: string; kind: 'video' | 'image' | 'audio'; name: string; blob: Blob; url: string; seconds: number; w: number; h: number; fps: number; sound: boolean; image?: ImageBitmap; strip: string[]; /** Loudness along a song, 0–1. */ wave?: number[] }
export type Shelf = Record<string, Source>;

const STILLS = 12, KEY = 'clip-editor:';
const plain = (name: string) => name.replace(/\.\w+$/, '').replace(/[_]+/g, ' ');

async function still(bitmap: ImageBitmap): Promise<string> {
  const h = 72, c = Object.assign(document.createElement('canvas'), { height: h, width: Math.max(1, Math.round((bitmap.width / bitmap.height) * h)) });
  c.getContext('2d')!.drawImage(bitmap, 0, 0, c.width, h);
  return c.toDataURL('image/jpeg', 0.7);
}

export async function read(file: Blob, name: string, id: string): Promise<Source> {
  const base = { id, name: plain(name), blob: file, url: URL.createObjectURL(file) };
  if (/^image\//.test(file.type) || /\.(png|jpe?g|webp|gif|avif|bmp|svg|heic|heif|tiff?)$/i.test(name)) {
    const { bitmap } = await decodeFile(file instanceof File ? file : new File([file], name, { type: file.type }), 1920);
    return { ...base, kind: 'image', seconds: 0, w: bitmap.width, h: bitmap.height, fps: 30, sound: false, image: bitmap, strip: [await still(bitmap)] };
  }
  const i = await probeMedia(file);
  if (!i.video && !i.audio) throw new Error('unsupported');
  return { ...base, kind: i.video ? 'video' : 'audio', seconds: i.duration, w: i.width, h: i.height, fps: Math.round(i.fps) || 30, sound: i.audio, strip: [] };
}
/** Stills for the timeline. They arrive later, so the video can be used straight away. */
export const stills = (s: Source): Promise<string[]> => thumbnails(s.blob, STILLS, 72).catch(() => []);

/** The shape of a song, for its bar on the timeline. */
export async function wave(s: Source, bars = 600): Promise<number[]> {
  try {
    const { ALL_FORMATS, AudioBufferSink, BlobSource, Input } = await import('mediabunny'), input = new Input({ source: new BlobSource(s.blob), formats: ALL_FORMATS }), audio = await input.getPrimaryAudioTrack(), out = new Array<number>(bars).fill(0);
    if (!audio || !(await audio.canDecode())) return [];
    for await (const { buffer, timestamp } of new AudioBufferSink(audio).buffers()) {
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 16) { const k = Math.floor(((timestamp + i / buffer.sampleRate) / s.seconds) * bars), v = Math.abs(data[i]); if (k >= 0 && k < bars && v > out[k]) out[k] = v; }
    }
    input.dispose();
    const top = Math.max(0.05, ...out);
    return out.map(v => v / top);
  } catch { return []; }
}

interface Kept { film: Film; files: { id: string; name: string }[] }
const stored = new Set<string>();
/** Saves the project in this browser: the files once, the rest on every change. */
export async function store(film: Film, shelf: Shelf): Promise<void> {
  const used = [...new Set([...film.pieces, ...film.tracks].map(x => x.src))].filter(id => shelf[id]);
  for (const id of used) if (!stored.has(id)) { stored.add(id); await keep(`${KEY}${id}`, shelf[id].blob).catch(() => stored.delete(id)); }
  await keep(`${KEY}film`, { film, files: used.map(id => ({ id, name: shelf[id].name })) } satisfies Kept);
}
export async function restore(): Promise<{ film: unknown; sources: Source[] } | null> {
  const k = await kept<Kept>(`${KEY}film`);
  if (!k?.files?.length) return null;
  const sources = (await Promise.all(k.files.map(async ({ id, name }) => { const blob = await kept<Blob>(`${KEY}${id}`); stored.add(id); return blob ? read(blob, name, id).catch(() => null) : null; }))).filter(s => s !== null);
  return { film: k.film, sources };
}
/** Frees the space of the files. */
export async function forget(): Promise<void> {
  const k = await kept<Kept>(`${KEY}film`);
  for (const id of new Set([...stored, ...(k?.files ?? []).map(f => f.id)])) await keep(`${KEY}${id}`, undefined);
  stored.clear();
  await keep(`${KEY}film`, undefined);
}
