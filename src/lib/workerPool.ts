/** A few workers side by side for batch jobs. Waiting jobs hold no memory: `open` runs only once a worker is free. */
export type PoolAnswer<R> = { id: number; result: R } | { id: number; error: string };

export class WorkerPool<J extends object, R> {
  private free: Worker[] = []; private made = 0; private waiting: Array<(w: Worker) => void> = []; private seq = 0;
  constructor(private readonly make: () => Worker, private readonly size = Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 4) / 2)))) {}
  private take(): Promise<Worker> {
    const w = this.free.pop();
    if (w) return Promise.resolve(w);
    if (this.made < this.size) { this.made++; return Promise.resolve(this.make()); }
    return new Promise(ok => this.waiting.push(ok));
  }
  private give(w: Worker) { const next = this.waiting.shift(); if (next) next(w); else this.free.push(w); }
  /** Returns null when `open` says the job is no longer wanted. */
  async run(open: () => Promise<{ job: J; transfer?: Transferable[] } | null>): Promise<R | null> {
    const w = await this.take();
    try {
      const src = await open();
      if (!src) return null;
      const id = ++this.seq;
      return await new Promise<R>((ok, no) => {
        w.onmessage = ({ data }: MessageEvent<PoolAnswer<R>>) => { if (data.id === id) { if ('result' in data) ok(data.result); else no(new Error(data.error)); } };
        w.onerror = e => no(new Error(e.message || 'worker'));
        w.postMessage({ ...src.job, id }, src.transfer ?? []);
      });
    } finally { this.give(w); }
  }
  dispose() { this.free.forEach(w => w.terminate()); this.free = []; this.made = 0; }
}
/** Worker side of the pool. */
export function serve<J, R>(work: (job: J) => Promise<{ result: R; transfer?: Transferable[] }>): void {
  const scope = self as unknown as DedicatedWorkerGlobalScope;
  scope.onmessage = async ({ data }: MessageEvent<J & { id: number }>) => {
    try { const { result, transfer } = await work(data); scope.postMessage({ id: data.id, result }, transfer ?? []); } catch (e) { scope.postMessage({ id: data.id, error: String(e) }); }
  };
}
