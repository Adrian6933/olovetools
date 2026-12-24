import type { VideoSample } from 'mediabunny';
import { baseNameOf, seekExact, timecodeSlug } from './video';

export const WANTS = ['all', 'nth', 'every', 'spread', 'scenes', 'keys'] as const;
export type Want = (typeof WANTS)[number];
export interface Plan { want: Want; nth: number; every: number; spread: number; /** Best of its neighbours instead of the exact one. */ sharp: boolean; skipSame: boolean; skipBlank: boolean }
export type Shape = 'full' | '1:1' | '4:5' | '9:16' | '16:9';
export interface Look { format: 'jpeg' | 'png' | 'webp'; quality: number; /** Longest side; 0 keeps the original. */ side: number; shape: Shape; stamp: boolean }
export const PLAN: Plan = { want: 'every', nth: 5, every: 1, spread: 24, sharp: false, skipSame: false, skipBlank: false };
export const LOOK: Look = { format: 'jpeg', quality: 92, side: 0, shape: 'full', stamp: false };
export interface Info { duration: number; width: number; height: number; fps: number; /** The browser can decode it frame by frame; if not, it goes jumping. */ direct: boolean; keys: number | null }
export interface Range { from: number; to: number }
export interface Out { add: (name: string, bytes: Uint8Array) => Promise<void>; finish: () => Promise<Blob | null>; abort: () => Promise<void> }
export interface Tick { seen: number; written: number; skipped: number; bytes: number; at: number; thumb?: string }

type Ctx = OffscreenCanvasRenderingContext2D;
interface Shot { time: number; draw: (c: Ctx, sx: number, sy: number, sw: number, sh: number, dw: number, dh: number) => void }
const open = async (file: Blob) => { const { Input, BlobSource, ALL_FORMATS } = await import('mediabunny'); return new Input({ source: new BlobSource(file), formats: ALL_FORMATS }); };
const element = async (file: Blob): Promise<HTMLVideoElement> => { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = URL.createObjectURL(file); await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('decode')); }); return v; };

export async function readInfo(file: File): Promise<Info> {
  try { const input = await open(file), v = await input.getPrimaryVideoTrack(); if (v) { const duration = await v.computeDuration(), fps = (await v.computePacketStats(120)).averagePacketRate; if (await v.canDecode()) return { duration, width: v.displayWidth, height: v.displayHeight, fps, direct: true, keys: null }; } } catch { /* the element may still know it */ }
  const v = await element(file), out = { duration: Number.isFinite(v.duration) ? v.duration : 0, width: v.videoWidth, height: v.videoHeight, fps: 30, direct: false, keys: null }; URL.revokeObjectURL(v.src); if (!out.width) throw new Error('decode'); return out;
}
/** Where the whole images are inside the file: the only ones that were not calculated from others. */
export async function keyTimes(file: Blob, r?: Range): Promise<number[]> { const { EncodedPacketSink } = await import('mediabunny'), v = await (await open(file)).getPrimaryVideoTrack(); if (!v) return []; const sink = new EncodedPacketSink(v), out: number[] = []; let p = r?.from ? await sink.getKeyPacket(r.from, { metadataOnly: true }) ?? await sink.getFirstKeyPacket({ metadataOnly: true }) : await sink.getFirstKeyPacket({ metadataOnly: true }); while (p && (!r || p.timestamp <= r.to)) { if (!r || p.timestamp >= r.from - 1e-3) out.push(p.timestamp); p = await sink.getNextKeyPacket(p, { metadataOnly: true }); } return out; }

export const timesOf = (p: Plan, r: Range): number[] => { const span = Math.max(0, r.to - r.from), end = r.to - 0.001; if (p.want === 'spread') { const n = Math.max(1, Math.round(p.spread)); return Array.from({ length: n }, (_, i) => Math.min(end, n < 2 ? r.from + span / 2 : r.from + (span * i) / (n - 1))); } const step = Math.max(0.01, p.every); return Array.from({ length: Math.floor((span - 1e-6) / step) + 1 }, (_, i) => r.from + i * step); };
/** How many images will come out, or null when only looking at the video can tell. */
export const count = (p: Plan, i: Info, r: Range): number | null => { const n = Math.max(1, Math.round((r.to - r.from) * i.fps)); return p.want === 'all' ? n : p.want === 'nth' ? Math.ceil(n / Math.max(1, p.nth)) : p.want === 'keys' ? i.keys : p.want === 'scenes' ? null : timesOf(p, r).length; };

const SMALL = [48, 27] as const, sheet = (w: number, h: number) => { const c = new OffscreenCanvas(w, h); return c.getContext('2d', { willReadFrequently: true })!; };
/** A tiny grey copy, enough to know whether two images are the same and whether there is anything in them. */
const grey = (c: Ctx): Uint8Array => { const [w, h] = SMALL, d = c.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h); for (let i = 0; i < g.length; i++) g[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 151 + d[i * 4 + 2] * 28) >> 8; return g; };
const apart = (a: Uint8Array, b: Uint8Array): number => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length / 255; };
const flat = (g: Uint8Array): boolean => { let s = 0; for (const v of g) s += v; const m = s / g.length; let d = 0; for (const v of g) d += Math.abs(v - m); return (m < 10 || m > 245) && d / g.length < 5; };
const SHARP = [320, 180] as const;
const edges = (c: Ctx): number => { const [w, h] = SHARP, d = c.getImageData(0, 0, w, h).data; let s = 0, q = 0, n = 0; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = (y * w + x) * 4 + 1, l = 4 * d[i] - d[i - 4] - d[i + 4] - d[i - w * 4] - d[i + w * 4]; s += l; q += l * l; n++; } return q / n - (s / n) ** 2; };

/** The images that were asked for, one by one and in order. */
async function* walk(file: Blob, info: Info, plan: Plan, r: Range, signal: AbortSignal): AsyncGenerator<Shot> {
  const from = (s: VideoSample): Shot => ({ time: Math.max(0, s.timestamp), draw: (c, sx, sy, sw, sh, dw, dh) => s.draw(c, sx, sy, sw, sh, 0, 0, dw, dh) });
  if (!info.direct) { const v = await element(file); try { const step = plan.want === 'nth' ? plan.nth / info.fps : 1 / info.fps, times = plan.want === 'every' || plan.want === 'spread' ? timesOf(plan, r) : timesOf({ ...plan, want: 'every', every: step }, r); for (const x of times) { if (signal.aborted) return; const time = await seekExact(v, x); yield { time, draw: (c, sx, sy, sw, sh, dw, dh) => c.drawImage(v, sx, sy, sw, sh, 0, 0, dw, dh) }; } } finally { URL.revokeObjectURL(v.src); v.removeAttribute('src'); } return; }
  const { VideoSampleSink } = await import('mediabunny'), track = (await (await open(file)).getPrimaryVideoTrack())!, sink = new VideoSampleSink(track), start = Math.max(r.from, await track.getFirstTimestamp()), near = plan.sharp && /^(nth|every|spread)$/.test(plan.want);
  if (plan.want === 'keys' || (!near && (plan.want === 'every' || plan.want === 'spread'))) { const times = plan.want === 'keys' ? await keyTimes(file, r) : timesOf(plan, r).map(x => Math.max(start, x)); let last = -1; for await (const s of sink.samplesAtTimestamps(times)) { if (!s) continue; try { if (signal.aborted) return; if (s.timestamp === last) continue; last = s.timestamp; yield from(s); } finally { s.close(); } } return; }
  if (near) {
    // Every image of the stretch is looked at, and the one with the clearest edges stays.
    const times = plan.want === 'nth' ? timesOf({ ...plan, want: 'every', every: plan.nth / info.fps }, r) : timesOf(plan, r), half = times.length > 1 ? (times[1] - times[0]) / 2 : 0.5, c = sheet(...SHARP); let k = 0, best: VideoSample | null = null, top = -1;
    try { for await (const s of sink.samples(start, r.to)) { if (signal.aborted) { s.close(); return; } while (k < times.length - 1 && s.timestamp >= times[k] + half) { if (best) { yield from(best); best.close(); best = null; } top = -1; k++; } s.draw(c, 0, 0, SHARP[0], SHARP[1]); const e = edges(c); if (e > top) { best?.close(); best = s; top = e; } else s.close(); } if (best) yield from(best); } finally { best?.close(); } return;
  }
  const c = sheet(...SMALL); let i = 0, before: Uint8Array | null = null, since = -1; for await (const s of sink.samples(start, r.to)) try { if (signal.aborted) return; if (plan.want === 'scenes') { s.draw(c, 0, 0, SMALL[0], SMALL[1]); const g = grey(c), cut = !before || (apart(g, before) > 0.09 && s.timestamp - since > 0.35); before = g; if (cut) { since = s.timestamp; yield from(s); } } else if (plan.want === 'all' || i % Math.max(1, Math.round(plan.nth)) === 0) yield from(s); i++; } finally { s.close(); }
}

export const crop = (w: number, h: number, shape: Shape): [number, number, number, number] => { if (shape === 'full') return [0, 0, w, h]; const [a, b] = shape.split(':').map(Number), k = a / b, sw = Math.min(w, h * k), sh = Math.min(h, w / k); return [(w - sw) / 2, (h - sh) / 2, sw, sh]; };
export const outSize = (i: Pick<Info, 'width' | 'height'>, l: Look): [number, number] => { const [, , sw, sh] = crop(i.width, i.height, l.shape), k = l.side ? Math.min(1, l.side / Math.max(sw, sh)) : 1; return [Math.max(2, Math.round(sw * k)), Math.max(2, Math.round(sh * k))]; };
const stamp = (c: Ctx, w: number, h: number, time: number) => { const px = Math.max(12, Math.min(w, h) * 0.045), text = timecodeSlug(time).replace(/-/g, ':').replace(/^00:/, ''); c.font = `600 ${px}px system-ui, sans-serif`; c.textBaseline = 'middle'; const m = c.measureText(text).width; c.fillStyle = 'rgb(0 0 0 / .65)'; c.beginPath(); c.roundRect(px * 0.6, h - px * 2.3, m + px * 1.1, px * 1.7, px * 0.4); c.fill(); c.fillStyle = '#fff'; c.fillText(text, px * 1.15, h - px * 1.43); };

export async function extract(file: File, info: Info, plan: Plan, look: Look, range: Range, out: Out, o: { folder?: string; onTick: (t: Tick) => void; signal: AbortSignal }): Promise<Tick> {
  const [w, h] = outSize(info, look), cut = crop(info.width, info.height, look.shape), pool = Array.from({ length: 4 }, () => ({ c: new OffscreenCanvas(w, h), free: Promise.resolve() as Promise<unknown> })), small = sheet(...SMALL), base = baseNameOf(file.name), tick: Tick = { seen: 0, written: 0, skipped: 0, bytes: 0, at: range.from }, check = plan.skipSame || plan.skipBlank; let kept: Uint8Array | null = null, chain = Promise.resolve(), k = 0, shown = 0, n = 0;
  for await (const s of walk(file, info, plan, range, o.signal)) {
    if (o.signal.aborted) break; tick.seen++; tick.at = s.time;
    if (check) { s.draw(small, 0, 0, info.width, info.height, SMALL[0], SMALL[1]); const g = grey(small); if ((plan.skipBlank && flat(g)) || (plan.skipSame && kept && apart(g, kept) < 0.012)) { tick.skipped++; o.onTick({ ...tick }); continue; } kept = g; }
    const slot = pool[k++ % pool.length]; await slot.free; const x = slot.c.getContext('2d')!; x.imageSmoothingQuality = 'high'; s.draw(x, ...cut, w, h); if (look.stamp) stamp(x, w, h, s.time);
    let thumb: string | undefined; if (performance.now() - shown > 140) { shown = performance.now(); const p = document.createElement('canvas'), q = Math.min(1, 220 / w); p.width = Math.max(2, w * q); p.height = Math.max(2, h * q); p.getContext('2d')!.drawImage(slot.c, 0, 0, p.width, p.height); thumb = p.toDataURL('image/jpeg', 0.7); }
    const time = s.time, id = String(++n).padStart(6, '0'), job = slot.c.convertToBlob({ type: `image/${look.format}`, quality: look.quality / 100 }).then(async b => ({ bytes: new Uint8Array(await b.arrayBuffer()), ext: b.type === 'image/jpeg' ? 'jpg' : b.type.slice(6) })); slot.free = job;
    chain = Promise.all([job, chain]).then(async ([b]) => { if (o.signal.aborted) return; await out.add(`${o.folder ? `${o.folder}/` : ''}${base}_${id}_${timecodeSlug(time)}.${b.ext}`, b.bytes); tick.written++; tick.bytes += b.bytes.length; o.onTick({ ...tick, thumb }); }); if (k % 8 === 0) await chain;
  }
  await chain; return tick;
}
/** What one image will weigh with these settings. */
export async function weigh(file: Blob, info: Info, look: Look, at: number): Promise<number> { if (!info.direct) return 0; const { VideoSampleSink } = await import('mediabunny'), v = (await (await open(file)).getPrimaryVideoTrack())!, s = await new VideoSampleSink(v).getSample(Math.max(at, await v.getFirstTimestamp())); if (!s) return 0; const [w, h] = outSize(info, look), c = new OffscreenCanvas(w, h); s.draw(c.getContext('2d')!, ...crop(info.width, info.height, look.shape), 0, 0, w, h); s.close(); return (await c.convertToBlob({ type: `image/${look.format}`, quality: look.quality / 100 })).size; }
