import type { Target } from 'mediabunny';

/** Above this the video is written straight to disk where the browser allows it. */
const HEAVY = 600 * 1024 * 1024;
interface Saved { target: Target; streamed: boolean; /** The finished file, or null if it is already on disk. */ done: () => Promise<Blob | null>; drop: () => Promise<void> }

/** Must be called right after a tap: the browser asks where to save. */
export async function place(name: string, bytes: number): Promise<Saved> {
  const { BufferTarget, StreamTarget } = await import('mediabunny');
  const picker = (window as { showSaveFilePicker?: (o: object) => Promise<FileSystemFileHandle> }).showSaveFilePicker;
  if (bytes > HEAVY && picker) {
    const file = await (await picker({ suggestedName: name, types: [{ accept: { 'video/mp4': ['.mp4'] } }] })).createWritable();
    return { target: new StreamTarget(file as unknown as WritableStream, { chunked: true }), streamed: true, done: async () => null, drop: () => file.abort().catch(() => undefined) };
  }
  const target = new BufferTarget();
  return { target, streamed: false, done: async () => new Blob([target.buffer!], { type: 'video/mp4' }), drop: async () => undefined };
}
