import { canSaveToDisk, createDiskSink, createMemorySink, type ZipSink } from './sink';
import { ZipStreamWriter } from './zipstream';

/** Somewhere to put files one by one: a ZIP or a folder. */
export interface Out { add: (name: string, bytes: Uint8Array) => Promise<void>; finish: () => Promise<Blob | null>; abort: () => Promise<void> }

const zipped = (sink: ZipSink): Out => { const zip = new ZipStreamWriter(c => sink.write(c)); return { add: (n, b) => zip.add(n, b), finish: async () => { await zip.finish(); return sink.close(); }, abort: () => sink.abort() }; };
/** Small jobs go to memory and download as usual; a big one is written to the disk as it comes. Null: the person closed the dialog. */
export async function zipOut(name: string, expected: number): Promise<Out | null> { if (expected < 400e6 || !canSaveToDisk()) return zipped(createMemorySink()); const s = await createDiskSink(name); return s && zipped(s); }

type Dir = FileSystemDirectoryHandle;
const picker = () => (window as Window & { showDirectoryPicker?: (o: { mode: 'readwrite' }) => Promise<Dir> }).showDirectoryPicker;
export const canFolder = (): boolean => typeof window !== 'undefined' && !!picker();
/** Loose files inside a folder that the person chooses. */
export async function folderOut(name: string): Promise<Out | null> {
  let root: Dir; try { root = await (await picker()!.call(window, { mode: 'readwrite' })).getDirectoryHandle(name, { create: true }); } catch { return null; } const dirs = new Map<string, Dir>();
  return { add: async (path, bytes) => { const i = path.lastIndexOf('/'), sub = path.slice(0, Math.max(0, i)); let d = root; if (sub) { d = dirs.get(sub) ?? await root.getDirectoryHandle(sub, { create: true }); dirs.set(sub, d); } const w = await (await d.getFileHandle(path.slice(i + 1), { create: true })).createWritable(); await w.write(bytes as BufferSource); await w.close(); }, finish: async () => null, abort: async () => undefined };
}
