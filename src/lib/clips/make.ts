import { SHAPE, type Shape } from '../film/types';
import { film, type Part } from '../film/film';
import { open, type Opened } from '../film/media';
import { get } from '../film/net';
import { fileSafe } from '../film/time';
import { drawLabel, type Label } from '../film/label';
import { encodeSound, resample } from '../sound';
import { loadFont } from '../studioFonts';
import type { ClipQuality } from './types';
import { lengthOf, type ReadyEntry } from './useClips';

/** 'best', 'sharp' (the HEVC copy) or the tallest picture wanted. */
export type Want = 'best' | 'sharp' | number;
export interface Look {
  want: Want;
  shape: Shape;
  /** How each channel was last framed: its camera is nearly always in the same corner. */
  known: Record<string, Shape>;
  sound: boolean;
  label: Label;
}

export function choose(all: ClipQuality[], want: Want): ClipQuality {
  const plain = all.filter(q => !q.hevc);
  if (want === 'sharp') return all.find(q => q.hevc) ?? plain[0];
  return want === 'best' ? plain[0] : plain.find(q => q.height <= want) ?? plain[plain.length - 1];
}

let hevc: Promise<boolean> | null = null;
const readsHevc = () => (hevc ??= 'VideoDecoder' in window ? VideoDecoder.isConfigSupported({ codec: 'hev1.1.6.L123.B0', codedWidth: 1920, codedHeight: 1080 }).then(r => !!r.supported, () => false) : Promise.resolve(false));

export const shapeOf = (e: ReadyEntry, look: Look): Shape => ({ ...(e.shape ?? look.known[e.clip.login] ?? look.shape), kind: look.shape.kind });
export const labelText = (e: ReadyEntry, l: Label): string => l.text.replace(/\{\w+\}/g, e.clip.who).trim();
export const nameOf = (e: ReadyEntry): string => fileSafe([e.clip.who, e.clip.title].filter(Boolean).join(' - ')) || e.id;
const isCut = (e: ReadyEntry) => e.start > 0.05 || (e.end !== null && e.end < e.clip.seconds - 0.05);
/** Whether the video is handed over just as the site serves it. */
export const untouched = (e: ReadyEntry, look: Look): boolean => !look.sound && look.shape.kind === 'full' && !isCut(e) && !(look.label.on && (labelText(e, look.label) || look.label.logo));

type Tell = (fraction: number) => void;

/** Downloads a clip as one MP4. Kick serves it in pieces, which are put together without encoding them again. */
async function download(q: ClipQuality, seconds: number, onProgress: Tell, signal: AbortSignal): Promise<Blob> {
  if (q.list) {
    const { BufferTarget } = await import('mediabunny'), from = await open({ list: q.url }), target = new BufferTarget();
    try {
      const end = (await from.input.computeDuration()) - from.zero || seconds;
      await film({ parts: [{ from, start: 0, end, shape: SHAPE }], exact: false, target, onProgress, signal });
      return new Blob([target.buffer!], { type: 'video/mp4' });
    } finally { from.input.dispose(); }
  }
  const r = await get(q.url, { signal });
  if (!r.ok || !r.body) throw new Error(`http-${r.status}`);
  const size = Number(r.headers.get('content-length')) || 0, bits: BlobPart[] = [], reader = r.body.getReader();
  for (let read = 0; ;) {
    const { done, value } = await reader.read();
    if (done) break;
    bits.push(value as BlobPart);
    if (size) onProgress(Math.min(1, (read += value.length) / size));
  }
  return new Blob(bits, { type: 'video/mp4' });
}

/** Keeps the last downloads, so changing the look does not download them again. */
const ROOM = 500e6, shelf = new Map<string, Promise<Blob>>();
export async function fetchClip(e: ReadyEntry, look: Look, onProgress: Tell, signal: AbortSignal): Promise<Blob> {
  const want: Want = look.want === 'best' && !untouched(e, look) && !look.sound && (await readsHevc()) ? 'sharp' : look.want;
  const q = choose(e.clip.qualities, want), key = `${e.id}/${q.name}`, had = shelf.get(key);
  if (had) { const b = await had; onProgress(1); return b; }
  const job = download(q, e.clip.seconds, onProgress, signal);
  shelf.set(key, job);
  try {
    const blob = await job;
    let sum = 0;
    for (const [k, b] of [...shelf].reverse()) { const other = k === key ? blob : await Promise.race([b, Promise.resolve(null)]).catch(() => null); if (other && (sum += other.size) > ROOM && k !== key) shelf.delete(k); }
    return blob;
  } catch (err) { shelf.delete(key); throw err; }
}

const partOf = (e: ReadyEntry, from: Opened, seconds: number, look: Look): Part => ({ from, start: Math.min(e.start, seconds - 0.1), end: Math.min(e.end ?? seconds, seconds), shape: shapeOf(e, look) });

/** One video out of one or several clips, with the cuts, the shape and the name on top. */
export async function filmClips(list: ReadyEntry[], blobs: Blob[], look: Look, onProgress: Tell, signal: AbortSignal): Promise<Blob> {
  const { BufferTarget } = await import('mediabunny'), target = new BufferTarget(), opened: Opened[] = [];
  try {
    const parts: Part[] = [];
    for (const [i, e] of list.entries()) { const from = await open(blobs[i]); opened.push(from); parts.push(partOf(e, from, await from.input.computeDuration(), look)); }
    const texts = list.map(e => labelText(e, look.label)), marked = look.label.on && (!!look.label.logo || texts.some(Boolean));
    if (marked) await loadFont(look.label.font, 700, texts.join(''));
    await film({ parts, exact: parts.some(p => p.start > 0.05), over: marked ? (ctx, W, H, i) => drawLabel(ctx, W, H, look.label, texts[i]) : undefined, target, onProgress, signal });
    return new Blob([target.buffer!], { type: 'video/mp4' });
  } finally { opened.forEach(o => o.input.dispose()); }
}

async function heard(e: ReadyEntry, blob: Blob): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, 1, 48_000), all = await ctx.decodeAudioData(await blob.arrayBuffer());
  const a = Math.floor(e.start * all.sampleRate), b = Math.min(all.length, Math.ceil((e.end ?? all.duration) * all.sampleRate));
  if (!a && b === all.length) return all;
  const out = new AudioBuffer({ length: Math.max(1, b - a), numberOfChannels: all.numberOfChannels, sampleRate: all.sampleRate });
  for (let c = 0; c < all.numberOfChannels; c++) out.copyToChannel(all.getChannelData(c).subarray(a, b), c);
  return out;
}

/** The sound of one or several clips in one MP3. */
export async function soundClips(list: ReadyEntry[], blobs: Blob[], onProgress: Tell, signal: AbortSignal): Promise<Blob> {
  const buffers: AudioBuffer[] = [];
  for (const [i, e] of list.entries()) { signal.throwIfAborted(); buffers.push(await resample(await heard(e, blobs[i]), 48_000, 2)); onProgress(((i + 1) / list.length) * 0.5); }
  let whole = buffers[0];
  if (buffers.length > 1) {
    whole = new AudioBuffer({ length: buffers.reduce((n, b) => n + b.length, 0), numberOfChannels: 2, sampleRate: 48_000 });
    let at = 0;
    for (const b of buffers) { for (let c = 0; c < 2; c++) whole.copyToChannel(b.getChannelData(c), c, at); at += b.length; }
  }
  signal.throwIfAborted();
  const mp3 = await encodeSound(whole, 'mp3', 192, { title: list.length === 1 ? list[0].clip.title : undefined, artist: list[0].clip.who });
  onProgress(1);
  return mp3;
}

/** "0:00 Marta - Título" for each clip, ready for a description. */
export function chapters(list: ReadyEntry[], stamp: (s: number) => string): string {
  let at = 0;
  return list.map(e => { const line = `${stamp(at)} ${e.clip.who} - ${e.clip.title}`; at += lengthOf(e); return line; }).join('\n');
}
