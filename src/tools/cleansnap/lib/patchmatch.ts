/**
 * Fills a hole with pieces of the rest of the picture (PatchMatch over an image pyramid).
 * It starts tiny, where the hole is only a few pixels wide, so the overall shapes continue
 * across it, and then repeats the search at every size up to the real one to bring back detail.
 */
const H = 3; // patches are 7 × 7

interface Level { w: number; h: number; rgb: Float32Array; hole: Uint8Array }

function half(l: Level): Level {
  const w = l.w >> 1, h = l.h >> 1, rgb = new Float32Array(w * h * 3), hole = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let n = 0, r = 0, g = 0, b = 0;
    for (let k = 0; k < 4; k++) { const i = (y * 2 + (k >> 1)) * l.w + x * 2 + (k & 1); if (l.hole[i]) continue; n++; r += l.rgb[i * 3]; g += l.rgb[i * 3 + 1]; b += l.rgb[i * 3 + 2]; }
    const o = y * w + x; if (n < 4) hole[o] = 1; if (n) { rgb[o * 3] = r / n; rgb[o * 3 + 1] = g / n; rgb[o * 3 + 2] = b / n; }
  }
  return { w, h, rgb, hole };
}
/** Spreads the hole by `n` pixels in a square. */
function dilate(m: Uint8Array, w: number, h: number, n: number): Uint8Array {
  const a = new Uint8Array(w * h), o = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) { let last = -1e9; for (let x = 0; x < w; x++) { if (m[y * w + x]) last = x; if (x - last <= n) a[y * w + x] = 1; } last = 1e9; for (let x = w - 1; x >= 0; x--) { if (m[y * w + x]) last = x; if (last - x <= n) a[y * w + x] = 1; } }
  for (let x = 0; x < w; x++) { let last = -1e9; for (let y = 0; y < h; y++) { if (a[y * w + x]) last = y; if (y - last <= n) o[y * w + x] = 1; } last = 1e9; for (let y = h - 1; y >= 0; y--) { if (a[y * w + x]) last = y; if (last - y <= n) o[y * w + x] = 1; } }
  return o;
}
/** Distance from each hole pixel to the edge of the hole, counted in steps. */
function depth(l: Level): { d: Uint16Array; max: number } {
  const { w, h, hole } = l, d = new Uint16Array(w * h); let max = 0;
  for (let i = 0; i < d.length; i++) if (hole[i]) d[i] = 65535;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 65534 : d[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (d[i]) d[i] = Math.min(d[i], at(x - 1, y) + 1, at(x, y - 1) + 1); }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (d[i]) { d[i] = Math.min(d[i], at(x + 1, y) + 1, at(x, y + 1) + 1); if (d[i] < 65000 && d[i] > max) max = d[i]; } }
  return { d, max };
}
/** First guess for the smallest size: colours bleed inwards from the edge. */
function bleed(l: Level) {
  const { w, h, rgb } = l, left = new Uint8Array(l.hole); let todo: number[] = []; for (let i = 0; i < left.length; i++) if (left[i]) todo.push(i);
  while (todo.length) {
    const next: number[] = [], set: number[] = [];
    for (const i of todo) { const x = i % w, y = (i / w) | 0; let n = 0, r = 0, g = 0, b = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (left[j]) continue; n++; r += rgb[j * 3]; g += rgb[j * 3 + 1]; b += rgb[j * 3 + 2]; } if (n) { set.push(i, r / n, g / n, b / n); } else next.push(i); }
    if (!set.length) return;
    for (let k = 0; k < set.length; k += 4) { const i = set[k]; rgb[i * 3] = set[k + 1]; rgb[i * 3 + 1] = set[k + 2]; rgb[i * 3 + 2] = set[k + 3]; left[i] = 0; }
    todo = next;
  }
}

export function patchFill(pixels: Uint8ClampedArray, mask: Uint8Array, width: number, height: number, variant = 0, onProgress?: (done: number) => void): boolean {
  const base: Level = { w: width, h: height, rgb: new Float32Array(width * height * 3), hole: mask.slice() };
  for (let i = 0; i < width * height; i++) { base.rgb[i * 3] = pixels[i * 4]; base.rgb[i * 3 + 1] = pixels[i * 4 + 1]; base.rgb[i * 3 + 2] = pixels[i * 4 + 2]; }
  const thick = depth(base).max; if (!thick) return false;
  const levels = [base], want = Math.max(1, Math.ceil(Math.log2(thick / 2.5)));
  while (levels.length <= want && Math.min(levels[levels.length - 1].w, levels[levels.length - 1].h) >= 40) levels.push(half(levels[levels.length - 1]));
  let seed = variant * 7919 + 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) | 0; return (seed >>> 0) / 4294967296; };
  let work = 0, total = 0; const loops = levels.map((l, i) => { let n = 0; for (const v of l.hole) n += v; const it = Math.min(i === levels.length - 1 ? 12 : i >= 2 ? 6 : i === 1 ? 4 : 3, Math.floor(500000 / Math.max(1, n))); total += it * n; return { n, it }; });

  let prev: { map: Int32Array; w: number; rgb: Float32Array; cost: Float32Array } | null = null;
  for (let li = levels.length - 1; li >= 0; li--) {
    const l = levels[li], { w, h, rgb, hole } = l, near = dilate(hole, w, h, H), ok: number[] = [], source = new Uint8Array(w * h);
    for (let y = H; y < h - H; y++) for (let x = H; x < w - H; x++) { const i = y * w + x; if (!near[i]) { source[i] = 1; ok.push(i); } }
    if (!ok.length) { if (li === 0) return false; prev = null; continue; }
    const targets: number[] = [], holes: number[] = []; for (let i = 0; i < near.length; i++) { if (near[i]) targets.push(i); if (hole[i]) holes.push(i); }
    const map = new Int32Array(w * h).fill(-1), cost = new Float32Array(w * h), deep = depth(l).d;
    for (const i of targets) {
      let q = -1; if (prev) { const x = i % w, y = (i / w) | 0, p = prev.map[Math.min((h >> 1) - 1, y >> 1) * prev.w + Math.min(prev.w - 1, x >> 1)]; if (p >= 0) { const qx = (p % prev.w) * 2 + (x & 1), qy = ((p / prev.w) | 0) * 2 + (y & 1); if (qx < w && qy < h && source[qy * w + qx]) { q = qy * w + qx; cost[i] = prev.cost[p]; } } }
      map[i] = q;
    }
    // What is known counts more than what was guessed, or a bad first guess would keep choosing itself.
    const trust = new Float32Array(w * h).fill(1); for (const i of holes) trust[i] = 1 / (1 + (deep[i] / (thick >> li || 1)) * 2);
    const sum = new Float32Array(w * h); for (const i of targets) { const x = i % w, y = (i / w) | 0; let v = 0; for (let Y = Math.max(0, y - H); Y <= Math.min(h - 1, y + H); Y++) for (let X = Math.max(0, x - H); X <= Math.min(w - 1, x + H); X++) v += trust[Y * w + X]; sum[i] = v; }
    // A gentle pull towards nearby pieces: without it, flat and blurry corners of the picture win everywhere.
    const pull = (thick < 14 ? 400 : 100) / Math.max(24, (thick >> li) * 4);
    /** Squared colour difference between two patches, abandoned once it cannot win. */
    const diff = (i: number, q: number, limit: number): number => {
      const x = i % w, y = (i / w) | 0, away = Math.hypot((q % w) - x, ((q / w) | 0) - y) * pull, stop = (limit - away) * sum[i]; let s = 0; if (stop <= 0) return Infinity;
      for (let dy = -H; dy <= H; dy++) { const Y = y + dy; if (Y < 0 || Y >= h) continue; const a0 = Math.max(-H, -x), a1 = Math.min(H, w - 1 - x); let k = Y * w + x + a0, a = k * 3, b = (q + dy * w + a0) * 3; for (let dx = a0; dx <= a1; dx++, k++, a += 3, b += 3) { const r = rgb[a] - rgb[b], g = rgb[a + 1] - rgb[b + 1], c = rgb[a + 2] - rgb[b + 2]; s += (r * r + g * g + c * c) * trust[k]; } if (s > stop) return Infinity; }
      return s / sum[i] + away;
    };
    const vote = (sharp: number) => {
      let all = 0; for (const i of targets) all += cost[i]; const spread = Math.max(20, (all / targets.length) * sharp), out = new Float32Array(holes.length * 3);
      holes.forEach((i, k) => { const x = i % w, y = (i / w) | 0; let W = 0, r = 0, g = 0, b = 0; for (let dy = -H; dy <= H; dy++) for (let dx = -H; dx <= H; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const t = Y * w + X; if (map[t] < 0) continue; const s = (map[t] - dy * w - dx) * 3, v = Math.exp(-cost[t] / spread) * (hole[t] ? 1 / (1 + deep[t] * 0.15) : 1.6) * (1 / (1 + (dx * dx + dy * dy) * 0.12)) + 1e-9; W += v; r += v * rgb[s]; g += v * rgb[s + 1]; b += v * rgb[s + 2]; } if (W < 1e-6 && prev) { const p = Math.min((h >> 1) - 1, y >> 1) * prev.w + Math.min(prev.w - 1, x >> 1); r = prev.rgb[p * 3]; g = prev.rgb[p * 3 + 1]; b = prev.rgb[p * 3 + 2]; W = 1; } out[k * 3] = r / W; out[k * 3 + 1] = g / W; out[k * 3 + 2] = b / W; });
      holes.forEach((i, k) => { rgb[i * 3] = out[k * 3]; rgb[i * 3 + 1] = out[k * 3 + 1]; rgb[i * 3 + 2] = out[k * 3 + 2]; });
    };
    if (prev) vote(1); else bleed(l);
    for (const i of targets) if (map[i] < 0) map[i] = ok[(rnd() * ok.length) | 0];
    const { it, n } = loops[li], reach = Math.max(w, h);
    for (let step = 0; step < it; step++) {
      for (const i of targets) cost[i] = diff(i, map[i], Infinity);
      for (let pass = 0; pass < (li ? 3 : 2); pass++) {
        const back = (pass + step) & 1, d = back ? 1 : -1;
        for (let k = 0; k < targets.length; k++) {
          const i = targets[back ? targets.length - 1 - k : k], x = i % w; let best = map[i], low = cost[i];
          const test = (q: number) => { if (q < 0 || q >= source.length || !source[q] || q === best) return; const c = diff(i, q, low); if (c < low) { low = c; best = q; } };
          if (x + d >= 0 && x + d < w && map[i + d] >= 0) test(map[i + d] - d);
          const v = i + d * w; if (v >= 0 && v < map.length && map[v] >= 0) test(map[v] - d * w);
          for (let R = li === 0 && prev ? 24 : reach; R >= 1; R /= 2) { const X = (best % w) + Math.round((rnd() * 2 - 1) * R), Y = ((best / w) | 0) + Math.round((rnd() * 2 - 1) * R); if (X >= H && Y >= H && X < w - H && Y < h - H) test(Y * w + X); }
          map[i] = best; cost[i] = low;
        }
      }
      vote(li === 0 && step === it - 1 ? 0.12 : 0.6);
      work += n; onProgress?.(work / total);
    }
    prev = { map, w, rgb, cost };
  }
  for (let i = 0; i < mask.length; i++) if (mask[i]) { pixels[i * 4] = base.rgb[i * 3]; pixels[i * 4 + 1] = base.rgb[i * 3 + 1]; pixels[i * 4 + 2] = base.rgb[i * 3 + 2]; pixels[i * 4 + 3] = 255; }
  return true;
}
