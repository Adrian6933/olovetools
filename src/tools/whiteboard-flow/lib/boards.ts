import { keep, kept } from '../../../lib/keep';
import { fromOld } from './io';
import { EMPTY, type Doc, type View } from './types';

export interface Card { id: string; name: string; at: number }
interface Saved { doc: Doc; view: View }
const LIST = 'boards/list', key = (id: string) => `boards/${id}`;

export const listBoards = async (): Promise<Card[]> => (await kept<Card[]>(LIST).catch(() => undefined)) ?? [];
export const saveList = (list: Card[]): void => { void keep(LIST, list).catch(() => undefined); };
export const saveBoard = (id: string, doc: Doc, view: View): Promise<unknown> => keep(key(id), { doc, view } satisfies Saved).catch(() => undefined);
export const openBoard = async (id: string): Promise<Saved> => (await kept<Saved>(key(id)).catch(() => undefined)) ?? { doc: EMPTY, view: { x: 0, y: 0, k: 0 } };
export const dropBoard = (id: string): void => { void keep(key(id), undefined).catch(() => undefined); };

export const keepFile = (id: string, blob: Blob): Promise<unknown> => keep(`boards/file/${id}`, blob).catch(() => undefined);
export const fileOf = (id: string): Promise<Blob | undefined> => kept<Blob>(`boards/file/${id}`).catch(() => undefined);

/** The board someone had in the previous version of this page, if any. */
export async function oldBoard(names: Record<string, string>): Promise<Doc | null> {
  try {
    if (indexedDB.databases && !(await indexedDB.databases()).some(d => d.name === 'olovetools-whiteboard')) return null;
    const db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('olovetools-whiteboard'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const raw = db.objectStoreNames.contains('boards') ? await new Promise<unknown>((ok, no) => { const r = db.transaction('boards').objectStore('boards').get('current'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }) : null;
    db.close();
    return fromOld(raw, names);
  } catch { return null; }
}
