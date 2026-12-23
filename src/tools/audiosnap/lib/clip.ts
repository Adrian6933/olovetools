/** The edit is a list of pieces of the sources, so undo is free and the originals are never touched. */
export interface Piece { src: number; from: number; to: number; mute?: boolean }
export const lengthOf = (p: Piece[]): number => p.reduce((s, x) => s + x.to - x.from, 0);

/** Splits the list at [a, b] and maps what falls inside; return null to drop it. */
function inside(pieces: Piece[], a: number, b: number, map: (p: Piece) => Piece | null, outside: (p: Piece) => Piece | null): Piece[] {
  const out: Piece[] = [];
  let t = 0;
  for (const p of pieces) {
    const len = p.to - p.from, s = Math.max(0, a - t), e = Math.min(len, b - t);
    const push = (from: number, to: number, f: (p: Piece) => Piece | null) => { if (to - from > 0.0005) { const r = f({ ...p, from: p.from + from, to: p.from + to }); if (r) out.push(r); } };
    if (e <= s) push(0, len, outside);
    else { push(0, s, outside); push(s, e, map); push(e, len, outside); }
    t += len;
  }
  return out;
}
const same = (p: Piece) => p, none = () => null;
export const keepRange = (p: Piece[], a: number, b: number) => inside(p, a, b, same, none);
export const cutRange = (p: Piece[], a: number, b: number) => inside(p, a, b, none, same);
export const muteRange = (p: Piece[], a: number, b: number) => inside(p, a, b, x => ({ ...x, mute: true }), same);

/** Joins the pieces into one buffer, with 4 ms ramps on the seams so cuts never click. */
export function compose(sources: AudioBuffer[], pieces: Piece[]): AudioBuffer {
  const rate = sources[0].sampleRate, channels = Math.min(2, Math.max(...sources.map(s => s.numberOfChannels)));
  const out = new AudioBuffer({ length: Math.max(1, Math.round(lengthOf(pieces) * rate)), numberOfChannels: channels, sampleRate: rate });
  const ramp = Math.round(rate * 0.004);
  for (let c = 0; c < channels; c++) {
    const d = out.getChannelData(c);
    let at = 0;
    pieces.forEach((p, i) => {
      const s = sources[p.src].getChannelData(Math.min(c, sources[p.src].numberOfChannels - 1));
      const from = Math.round(p.from * rate), n = Math.min(Math.round((p.to - p.from) * rate), s.length - from, d.length - at);
      if (!p.mute && n > 0) {
        d.set(s.subarray(from, from + n), at);
        const r = Math.min(ramp, n >> 1);
        for (let k = 0; k < r; k++) { if (i > 0) d[at + k] *= k / r; if (i < pieces.length - 1) d[at + n - 1 - k] *= k / r; }
      }
      at += Math.max(0, n);
    });
  }
  return out;
}

/** Loud parts of the clip, padded. Everything between them is a pause worth removing. */
export function loudParts(b: AudioBuffer, minPause: number, pad = 0.12): Array<[number, number]> {
  const d = b.getChannelData(0), hop = Math.round(b.sampleRate * 0.02), n = Math.floor(d.length / hop), e = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let k = i * hop; k < (i + 1) * hop; k++) s += d[k] * d[k]; e[i] = Math.sqrt(s / hop); }
  // The threshold follows the recording: a bit above its own noise floor, never above speech level.
  const sorted = Float32Array.from(e).sort(), floor = sorted[Math.floor(n * 0.1)] ?? 0, loud = sorted[Math.floor(n * 0.95)] ?? 0;
  const limit = Math.max(0.0012, Math.min(floor * 3, loud * 0.12), loud * 0.03);
  const parts: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) if (e[i] > limit) {
    const t = i * 0.02, last = parts[parts.length - 1];
    if (last && t - last[1] < minPause) last[1] = t + 0.02; else parts.push([t, t + 0.02]);
  }
  return parts.map(([a, z]) => [Math.max(0, a - pad), Math.min(b.duration, z + pad)]);
}

export interface Fx { volume: number; fadeIn: number; fadeOut: number; speed: number; pitch: number; even: boolean; voice: boolean; reverse: boolean; mono: boolean }
export const NO_FX: Fx = { volume: 0, fadeIn: 0, fadeOut: 0, speed: 1, pitch: 0, even: false, voice: false, reverse: false, mono: false };

/** Changes the length without changing the pitch (WSOLA: overlapping grains placed where they line up best). */
function stretch(b: AudioBuffer, factor: number): AudioBuffer {
  const rate = b.sampleRate, win = Math.round(rate * 0.06) & ~1, hop = win / 2, seek = Math.round(rate * 0.012), n = Math.round(b.length * factor);
  const out = new AudioBuffer({ length: Math.max(1, n), numberOfChannels: b.numberOfChannels, sampleRate: rate });
  const chans = Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c)), lead = chans[0];
  const w = Float32Array.from({ length: win }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / win));
  let prev = 0;
  for (let o = 0; o < n; o += hop) {
    const ideal = Math.round(o / factor);
    let best = ideal;
    if (o > 0) {
      const natural = prev + hop;
      let top = -Infinity;
      for (let k = -seek; k <= seek; k += 4) {
        const s = ideal + k;
        if (s < 0 || s + hop >= lead.length || natural + hop >= lead.length) continue;
        let r = 0;
        for (let i = 0; i < hop; i += 8) r += lead[s + i] * lead[natural + i];
        if (r > top) { top = r; best = s; }
      }
    }
    best = Math.max(0, best);
    chans.forEach((s, c) => { const d = out.getChannelData(c); for (let i = 0; i < win && o + i < n && best + i < s.length; i++) d[o + i] += s[best + i] * (o === 0 && i < hop ? 1 : w[i]); });
    prev = best;
  }
  return out;
}

/** Same chain for listening and for exporting, so what is heard is what is saved. */
export async function applyFx(input: AudioBuffer, fx: Fx): Promise<AudioBuffer> {
  let b = input;
  if (fx.reverse) {
    const r = new AudioBuffer({ length: b.length, numberOfChannels: b.numberOfChannels, sampleRate: b.sampleRate });
    for (let c = 0; c < b.numberOfChannels; c++) r.getChannelData(c).set(Float32Array.from(b.getChannelData(c)).reverse());
    b = r;
  }
  const tone = 2 ** (fx.pitch / 12); // resampling by `tone` shifts the pitch, the stretch gives the length back
  if (Math.abs(tone / fx.speed - 1) > 0.001) b = stretch(b, tone / fx.speed);
  const seconds = b.duration / tone, ctx = new OfflineAudioContext(fx.mono ? 1 : b.numberOfChannels, Math.max(1, Math.round(seconds * b.sampleRate)), b.sampleRate);
  const src = ctx.createBufferSource();
  src.buffer = b; src.playbackRate.value = tone;
  let node: AudioNode = src;
  const chain = (n: AudioNode) => { node.connect(n); node = n; };
  if (fx.voice) {
    const eq = (type: BiquadFilterType, f: number, g: number, q = 0.7) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.gain.value = g; x.Q.value = q; return x; };
    chain(eq('highpass', 85, 0)); chain(eq('peaking', 300, -2.5, 1)); chain(eq('peaking', 3200, 3.5, 0.9)); chain(eq('highshelf', 9000, 1.5));
  }
  if (fx.voice || fx.even) {
    const k = ctx.createDynamicsCompressor();
    k.threshold.value = -28; k.knee.value = 12; k.ratio.value = fx.even ? 5 : 3; k.attack.value = 0.004; k.release.value = 0.2;
    chain(k);
  }
  node.connect(ctx.destination); src.start();
  const out = await ctx.startRendering();
  let peak = 0;
  if (fx.voice || fx.even) for (let c = 0; c < out.numberOfChannels; c++) for (const v of out.getChannelData(c)) peak = Math.max(peak, Math.abs(v));
  const gain = (peak ? 0.89 / peak : 1) * 10 ** (fx.volume / 20), n = out.length, a = Math.min(n, fx.fadeIn * out.sampleRate), z = Math.min(n, fx.fadeOut * out.sampleRate);
  for (let c = 0; c < out.numberOfChannels; c++) {
    const d = out.getChannelData(c);
    for (let i = 0; i < n; i++) {
      let v = d[i] * gain;
      if (i < a) v *= Math.sin((i / a) * Math.PI / 2);
      if (i > n - z) v *= Math.sin(((n - i) / z) * Math.PI / 2);
      d[i] = Math.abs(v) > 0.95 ? Math.sign(v) * (0.95 + 0.05 * Math.tanh((Math.abs(v) - 0.95) / 0.05)) : v; // soft ceiling instead of harsh clipping
    }
  }
  return out;
}

export interface Peaks { max: Float32Array; bucket: number }
/** One loudness value every `bucket` samples, enough to draw at any zoom without touching the audio again. */
export function peaksOf(b: AudioBuffer, bucket = 128): Peaks {
  const n = Math.ceil(b.length / bucket), max = new Float32Array(n);
  for (let c = 0; c < b.numberOfChannels; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < n; i++) { let m = max[i]; for (let k = i * bucket, e = Math.min(d.length, k + bucket); k < e; k++) { const v = Math.abs(d[k]); if (v > m) m = v; } max[i] = m; }
  }
  return { max, bucket };
}
