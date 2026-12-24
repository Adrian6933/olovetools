import { open } from '../../../lib/film/media';
import { loudParts } from '../../audiosnap/lib/clip';
import { heard } from './mix';
import { newId, type Piece } from './model';
import type { Source } from './shelf';

/** The same piece without its pauses. Null when there is nothing to take out. */
export async function noPauses(p: Piece, source: Source, pause = 0.5): Promise<Piece[] | null> {
  const from = await open(source.blob);
  try {
    const sound = await heard(from, p.start, p.end), parts = sound ? loudParts(sound, pause) : [];
    if (!parts.length || (parts.length === 1 && parts[0][1] - parts[0][0] > p.end - p.start - 0.3)) return null;
    return parts.map(([a, b], i) => ({ ...p, id: i ? newId() : p.id, start: p.start + a, end: Math.min(p.end, p.start + b), join: i ? 'cut' : p.join }));
  } finally { from.input.dispose(); }
}

/** One picture of a video as a file, to leave it still for a while. */
export async function still(source: Source, at: number): Promise<File> {
  const { CanvasSink } = await import('mediabunny'), from = await open(source.blob);
  try {
    const got = await new CanvasSink(from.video).getCanvas(Math.max(at, await from.video.getFirstTimestamp()));
    if (!got) throw new Error('no-picture');
    const c = got.canvas, blob = c instanceof HTMLCanvasElement ? await new Promise<Blob | null>(ok => c.toBlob(ok, 'image/png')) : await c.convertToBlob({ type: 'image/png' });
    return new File([blob!], `${source.name}.png`, { type: 'image/png' });
  } finally { from.input.dispose(); }
}
