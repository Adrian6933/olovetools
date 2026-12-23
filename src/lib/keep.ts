/** One drawer of the browser's own database, for things too big for localStorage. */
const open = (): Promise<IDBDatabase> => new Promise((ok, no) => { const r = indexedDB.open('olove-keep', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function run<T>(mode: IDBTransactionMode, ask: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open(); try { return await new Promise<T>((ok, no) => { const tx = db.transaction('kv', mode), r = ask(tx.objectStore('kv')); tx.oncomplete = () => ok(r.result); tx.onerror = tx.onabort = () => no(tx.error); }); } finally { db.close(); }
}
export const keep = (key: string, value: unknown): Promise<unknown> => run('readwrite', s => s.put(value, key));
export const kept = <T,>(key: string): Promise<T | undefined> => run<T | undefined>('readonly', s => s.get(key));
