import { rarLimit } from './rar';
import type { FileEntry } from '@zip.js/zip.js';
import { decodeFileName } from './cp437';
import { mimeOf } from './presets';

export interface Item { path: string; size: number; packed: number; date: number; locked: boolean }
export interface ReadOptions { password?: string; signal?: AbortSignal; onProgress?: (done: number) => void }
export type Trouble = 'password' | 'needsPassword' | 'sealed' | 'parts' | 'corrupt' | 'notArchive' | 'unknown';
export class BoxError extends Error { constructor(public why: Trouble, message = why as string) { super(message); } }
export interface Box {
  kind: string; items: Item[]; locked: boolean;
  /** Some names were written in an old alphabet that the file does not mention. */
  oddNames: boolean; rename?: (encoding: string) => Item[];
  read(path: string, o?: ReadOptions): Promise<Blob>;
  /** Takes everything out at once, when asking one by one would be slow. */
  prepare?(): Promise<void>;
  /** Everything in one pass, which is much faster in RAR and 7z. */
  each(paths: Set<string>, use: (path: string, blob: Blob) => Promise<void>, o?: ReadOptions): Promise<void>;
  unlock(password: string): Promise<boolean>; close(): void;
}
const typed = (b: Blob, path: string) => (b.type === mimeOf(path) ? b : b.slice(0, b.size, mimeOf(path)));

async function format(file: Blob): Promise<string> {
  const b = new Uint8Array(await file.slice(0, 520).arrayBuffer()), has = (at: number, ...x: number[]) => x.every((v, i) => b[at + i] === v);
  if (has(0, 0x50, 0x4b, 3, 4) || has(0, 0x50, 0x4b, 5, 6) || has(0, 0x50, 0x4b, 7, 8)) return 'zip'; if (has(0, 0x52, 0x61, 0x72, 0x21, 0x1a, 7)) return 'rar'; if (has(0, 0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c)) return '7z'; if (has(0, 0x1f, 0x8b)) return 'gz'; if (has(0, 0x42, 0x5a, 0x68)) return 'bz2'; if (has(0, 0xfd, 0x37, 0x7a, 0x58, 0x5a)) return 'xz'; if (has(257, 0x75, 0x73, 0x74, 0x61, 0x72)) return 'tar'; if (has(0, 0x4d, 0x53, 0x43, 0x46)) return 'cab'; return '';
}
export async function openBox(file: File): Promise<Box> {
  const kind = await format(file); if (kind === 'zip') return zip(file);
  if (kind === 'gz') { const inner = new File([await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).blob().catch(() => { throw new BoxError('corrupt'); })], file.name.replace(/\.tgz$/i, '.tar').replace(/\.gz$/i, '') || 'file', { lastModified: file.lastModified }); return (await format(inner)) === 'tar' ? other(inner, 'tar.gz') : single(inner, file, 'gz'); }
  if (!kind && !/\.(tar|iso|cpio|lzh|lha|ar)$/i.test(file.name)) { try { return await zip(file); } catch { throw new BoxError('notArchive'); } }
  if (kind === 'rar') { const limit = await rarLimit(file); if (limit) throw new BoxError(limit); }
  return other(file, kind || file.name.split('.').pop()!.toLowerCase());
}
const single = (inner: File, outer: File, kind: string): Box => ({ kind, locked: false, oddNames: false, items: [{ path: inner.name, size: inner.size, packed: outer.size, date: outer.lastModified, locked: false }], read: async () => typed(inner, inner.name), each: async (paths, use) => { if (paths.has(inner.name)) await use(inner.name, typed(inner, inner.name)); }, unlock: async () => true, close: () => {} });

async function zip(file: File): Promise<Box> {
  const z = await import('@zip.js/zip.js'); z.configure({ maxWorkers: Math.min(4, navigator.hardwareConcurrency || 2) });
  const reader = new z.ZipReader(new z.BlobReader(file)), found = (await reader.getEntries().catch((e: Error) => { throw new BoxError(/split/i.test(e.message) ? 'unknown' : 'corrupt', e.message); })).filter((e): e is FileEntry => !e.directory); let byPath = new Map<string, FileEntry>();
  const old = (e: FileEntry) => !e.filenameUTF8 && e.rawFilename.some(b => b > 127), utf = (b: Uint8Array) => { try { new TextDecoder('utf-8', { fatal: true }).decode(b); return true; } catch { return false; } };
  const list = (encoding = ''): Item[] => { byPath = new Map(); const at = encoding ? new TextDecoder(encoding) : null; return found.map(e => { const path = (old(e) ? (at ? at.decode(e.rawFilename) : decodeFileName(e.rawFilename)) : e.filename).replace(/\\/g, '/'); byPath.set(path, e); return { path, size: e.uncompressedSize, packed: e.compressedSize, date: e.lastModDate?.getTime() ?? 0, locked: e.encrypted }; }); };
  const fail = (e: unknown): never => { const m = e instanceof Error ? e.message : ''; if (e instanceof DOMException && e.name === 'AbortError') throw e; throw new BoxError(m === z.ERR_INVALID_PASSWORD ? 'password' : m === z.ERR_ENCRYPTED ? 'needsPassword' : /signature|crc|invalid|corrupt/i.test(m) ? 'corrupt' : 'unknown', m); };
  const read = async (path: string, o: ReadOptions = {}): Promise<Blob> => { const e = byPath.get(path); if (!e) throw new BoxError('unknown'); try { return await e.getData(new z.BlobWriter(mimeOf(path)), { password: o.password || undefined, signal: o.signal, checkSignature: true, onprogress: o.onProgress ? async n => o.onProgress!(n) : undefined }); } catch (x) { return fail(x); } };
  return {
    kind: 'zip', items: list(), locked: found.some(e => e.encrypted), oddNames: found.some(e => old(e) && !utf(e.rawFilename)), rename: list, read,
    each: async (paths, use, o = {}) => { let done = 0; for (const [path, e] of byPath) { if (!paths.has(path)) continue; o.signal?.throwIfAborted(); await use(path, await read(path, { ...o, onProgress: n => o.onProgress?.(done + n) })); done += e.uncompressedSize; o.onProgress?.(done); } },
    unlock: async password => { const e = found.filter(x => x.encrypted).sort((a, b) => a.compressedSize - b.compressedSize)[0]; if (!e) return true; try { await e.getData(new z.BlobWriter(), { password }); return true; } catch { return false; } },
    close: () => void reader.close(),
  };
}

interface Packed { file: { name: string; size: number; lastModified: number; extract(): Promise<File> }; path: string }
async function other(file: File, kind: string): Promise<Box> {
  // Browsers from before 2024 lack this one, and the library counts on it.
  (Promise as { withResolvers?: unknown }).withResolvers ??= function <T>() { let resolve!: (v: T) => void, reject!: (e: unknown) => void; const promise = new Promise<T>((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
  const { Archive } = await import('libarchive.js'); let worker: Worker | undefined; Archive.init({ getWorker: () => (worker = new Worker(new URL('./archive.worker.ts', import.meta.url), { type: 'module' })) });
  let box: Awaited<ReturnType<typeof Archive.open>>, all: Packed[]; const stop = () => worker?.terminate();
  const why = (e: unknown) => new BoxError(/encrypt|passphrase|password/i.test(String(e)) ? 'sealed' : 'corrupt', String(e));
  try { box = await Archive.open(file); const sealed = await box.hasEncryptedData().catch(() => null); all = await box.getFilesArray(); if (sealed || !all.length) throw new BoxError(sealed ? 'sealed' : 'corrupt'); } catch (e) { stop(); throw e instanceof BoxError ? e : why(e); }
  const full = (p: Packed) => `${p.path}${p.file.name}`.replace(/^\.?\//, ''), by = new Map(all.map(p => [full(p), p])), ready = new Map<string, File>();
  // Asking file by file starts again from the beginning each time, so for many it pays to take them all.
  let taking: Promise<void> | undefined; const takeAll = () => (taking ??= (async () => { const walk = (o: Record<string, unknown>, at: string) => { for (const [k, v] of Object.entries(o)) if (v instanceof File) ready.set(`${at}${k}`.replace(/^\.?\//, ''), v); else if (v && typeof v === 'object') walk(v as Record<string, unknown>, `${at}${k}/`); }; try { walk(await box.extractFiles() as Record<string, unknown>, ''); } catch (e) { throw why(e); } })());
  const read = async (path: string): Promise<Blob> => { const f = ready.get(path); if (f) return typed(f, path); try { return typed(await by.get(path)!.file.extract(), path); } catch (e) { throw why(e); } };
  return {
    kind, locked: false, oddNames: false, items: [...by].map(([path, p]) => ({ path, size: p.file.size, packed: 0, date: p.file.lastModified > 1e14 ? p.file.lastModified / 1e6 : p.file.lastModified, locked: false })), read, prepare: async () => { if (by.size > 6) await takeAll(); },
    each: async (paths, use, o = {}) => { let done = 0; if (paths.size > 6) await takeAll(); for (const [path, p] of by) { if (!paths.has(path)) continue; o.signal?.throwIfAborted(); await use(path, await read(path)); done += p.file.size; o.onProgress?.(done); } },
    unlock: async () => true, close: stop,
  };
}
