/** Reads an animated GIF into finished frames, with no help from the browser, so it works the same everywhere. */
export interface GifFrame { image: ImageData; delay: number }
export interface Gif { width: number; height: number; frames: GifFrame[]; duration: number }

export const isGif = (b: Uint8Array): boolean => b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46;

function unpack(data: Uint8Array, bits: number, count: number): Uint8Array {
  const clear = 1 << bits, end = clear + 1, out = new Uint8Array(count), prefix = new Uint16Array(4096), suffix = new Uint8Array(4096), stack = new Uint8Array(4097);
  for (let i = 0; i < clear; i++) suffix[i] = i;
  let size = bits + 1, next = end + 1, old = -1, first = 0, acc = 0, have = 0, o = 0;
  for (let i = 0; i < data.length && o < count; ) {
    while (have < size && i < data.length) { acc |= data[i++] << have; have += 8; }
    while (have >= size && o < count) {
      let code = acc & ((1 << size) - 1); acc >>>= size; have -= size;
      if (code === clear) { size = bits + 1; next = end + 1; old = -1; continue; }
      if (code === end) return out;
      if (old < 0) { out[o++] = first = suffix[code]; old = code; continue; }
      const now = code; let n = 0;
      if (code >= next) { stack[n++] = first; code = old; }
      while (code >= clear) { stack[n++] = suffix[code]; code = prefix[code]; }
      first = suffix[code]; stack[n++] = first;
      while (n && o < count) out[o++] = stack[--n];
      if (next < 4096) { prefix[next] = old; suffix[next++] = first; if (next === 1 << size && size < 12) size++; }
      old = now;
    }
  }
  return out;
}

export function decodeGif(b: Uint8Array, most = 1200): Gif {
  if (!isGif(b)) throw new Error('not-gif');
  let p = 6; const u16 = () => { const v = b[p] | (b[p + 1] << 8); p += 2; return v; };
  const width = u16(), height = u16(), flags = b[p]; p += 3; let global: Uint8Array | null = null;
  if (flags & 0x80) { const n = 3 << ((flags & 7) + 1); global = b.subarray(p, p + n); p += n; }
  const screen = new Uint8ClampedArray(width * height * 4), frames: GifFrame[] = []; let delay = 100, clear = -1, dispose = 0, duration = 0;
  while (p < b.length && frames.length < most) {
    const kind = b[p++];
    if (kind === 0x3b) break;
    if (kind === 0x21) {
      const label = b[p++]; if (label === 0xf9) { const f = b[p + 1], cs = b[p + 2] | (b[p + 3] << 8); dispose = (f >> 2) & 7; clear = f & 1 ? b[p + 4] : -1; delay = cs <= 1 ? 100 : cs * 10; }
      while (p < b.length && b[p]) p += b[p] + 1; p++; continue;
    }
    if (kind !== 0x2c) continue;
    const x = u16(), y = u16(), w = u16(), h = u16(), f = b[p++]; let table = global; if (f & 0x80) { const n = 3 << ((f & 7) + 1); table = b.subarray(p, p + n); p += n; }
    const bits = b[p++], parts: Uint8Array[] = []; let total = 0; while (p < b.length && b[p]) { parts.push(b.subarray(p + 1, p + 1 + b[p])); total += b[p]; p += b[p] + 1; } p++;
    const data = new Uint8Array(total); let o = 0; for (const s of parts) { data.set(s, o); o += s.length; }
    const px = unpack(data, bits, w * h), before = dispose === 3 ? screen.slice() : null;
    const rows: number[] = []; if (f & 0x40) for (const [start, step] of [[0, 8], [4, 8], [2, 4], [1, 2]]) for (let r = start; r < h; r += step) rows.push(r);
    if (table) for (let r = 0; r < h; r++) { const Y = y + (rows.length ? rows[r] : r); if (Y >= height) continue; for (let c = 0; c < w; c++) { const v = px[r * w + c], X = x + c; if (v === clear || X >= width) continue; const d = (Y * width + X) * 4; screen[d] = table[v * 3]; screen[d + 1] = table[v * 3 + 1]; screen[d + 2] = table[v * 3 + 2]; screen[d + 3] = 255; } }
    frames.push({ image: new ImageData(screen.slice(), width, height), delay }); duration += delay;
    if (dispose === 2) for (let r = y; r < Math.min(height, y + h); r++) screen.fill(0, (r * width + x) * 4, (r * width + Math.min(width, x + w)) * 4); else if (before) screen.set(before);
    clear = -1; dispose = 0; delay = 100;
  }
  if (!frames.length) throw new Error('empty');
  return { width, height, frames, duration };
}
