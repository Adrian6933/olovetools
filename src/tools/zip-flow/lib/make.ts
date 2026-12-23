import { isPacked } from './presets';

export interface Piece { id: string; path: string; size: number; date: number; blob: () => Promise<Blob> }
export interface Recipe {
  name: string; level: number; password: string;
  /** AES-256, or the old cipher, which is weak but opens in Windows without installing anything. */
  cipher: 'strong' | 'windows'; hideNames: boolean;
  /** Largest size of each ZIP, in bytes. 0 for just one. */
  limit: number;
}
export interface Made { parts: { name: string; blob: Blob; files: number }[]; before: number; after: number; seconds: number; /** Files that are bigger than the limit by themselves. */ oversized: string[] }
type Tell = (done: number, name: string) => void;

const library = async () => { const z = await import('@zip.js/zip.js'); z.configure({ maxWorkers: Math.min(4, navigator.hardwareConcurrency || 2) }); return z; };
/** One ZIP. Several files travel at once, but always land in the order given. */
async function pack(pieces: Piece[], r: Recipe, signal: AbortSignal, tell: Tell): Promise<Blob> {
  const z = await library(), out = new z.ZipWriter(new z.BlobWriter('application/zip'), { keepOrder: true, useUnicodeFileNames: true }), done = new Map<string, number>(), lock = r.password ? { password: r.password, ...(r.cipher === 'windows' ? { zipCrypto: true } : { encryptionStrength: 3 as const }) } : {};
  const say = (p: Piece, n: number) => { done.set(p.id, n); let s = 0; for (const v of done.values()) s += v; tell(s, p.path); };
  let next = 0; const lane = async () => { while (next < pieces.length) { const p = pieces[next++]; signal.throwIfAborted(); await out.add(p.path, new z.BlobReader(await p.blob()), { level: r.level === 0 || isPacked(p.path) ? 0 : r.level, lastModDate: new Date(p.date || Date.now()), signal, onprogress: async n => say(p, n), ...lock }); say(p, p.size); } };
  await Promise.all(Array.from({ length: Math.min(4, pieces.length) }, lane)); return out.close();
}
/** How much a file will take up once inside. */
async function weigh(p: Piece, level: number): Promise<number> {
  const extra = 180 + p.path.length * 6; if (!level || isPacked(p.path)) return p.size + extra; let n = 0;
  await (await p.blob()).stream().pipeThrough(new CompressionStream('deflate-raw')).pipeTo(new WritableStream({ write: (c: Uint8Array) => { n += c.length; } })); return Math.ceil(n * 1.03) + extra;
}
export async function make(pieces: Piece[], r: Recipe, signal: AbortSignal, onProgress: (share: number, name: string) => void): Promise<Made> {
  const from = performance.now(), before = pieces.reduce((s, p) => s + p.size, 0), oversized: string[] = [], base = r.name.replace(/\.zip$/i, '') || 'archive'; let groups: Piece[][] = [pieces];
  if (r.limit) {
    // Biggest first, each into the first ZIP with room for it: fewer parts, and every one opens by itself.
    const sized: { p: Piece; n: number }[] = []; let seen = 0; for (const p of pieces) { signal.throwIfAborted(); sized.push({ p, n: await weigh(p, r.level) }); seen += p.size; onProgress((seen / Math.max(1, before)) * 0.4, p.path); }
    const bins: { left: number; all: Piece[] }[] = [], room = r.limit - 400; for (const { p, n } of [...sized].sort((a, b) => b.n - a.n)) { if (n > room) oversized.push(p.path); const bin = bins.find(b => b.left >= n); if (bin) { bin.left -= n; bin.all.push(p); } else bins.push({ left: room - n, all: [p] }); }
    groups = bins.map(b => b.all);
  }
  const parts: Made['parts'] = [], start = r.limit ? 0.4 : 0; let past = 0, all = Math.max(1, before);
  for (const [i, group] of groups.entries()) {
    const name = `${base}${groups.length > 1 ? `-${i + 1}` : ''}.zip`, tell: Tell = (n, path) => onProgress(start + (1 - start) * Math.min(1, (past + n) / all), path);
    let blob = r.password && r.hideNames ? await pack(group, { ...r, password: '' }, signal, tell) : await pack(group, r, signal, tell);
    // Names are never encrypted in a ZIP, so hiding them takes a second one around the first.
    if (r.password && r.hideNames) { const inner = blob; blob = await pack([{ id: 'inner', path: `${base}.zip`, size: inner.size, date: Date.now(), blob: async () => inner }], r, signal, () => {}); }
    parts.push({ name, blob, files: group.length }); past += group.reduce((s, p) => s + p.size, 0);
  }
  return { parts, before, after: parts.reduce((s, p) => s + p.blob.size, 0), seconds: (performance.now() - from) / 1000, oversized };
}
