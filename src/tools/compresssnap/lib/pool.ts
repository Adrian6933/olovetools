import type { Answer, Job } from './compress.worker';
import type { SmartSettings } from './smart';
import type { EncodeResponse } from './types';

/** A few encoders side by side, so a folder of photos is ready in a fraction of the time. */
export class EncoderPool {
  private free: Worker[] = []; private made = 0; private waiting: Array<(w: Worker) => void> = []; private seq = 0;
  private readonly size = Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 4) / 2)));
  private take(): Promise<Worker> {
    const w = this.free.pop();
    if (w) return Promise.resolve(w);
    if (this.made < this.size) { this.made++; return Promise.resolve(new Worker(new URL('./compress.worker.ts', import.meta.url), { type: 'module' })); }
    return new Promise(ok => this.waiting.push(ok));
  }
  private give(w: Worker) { const next = this.waiting.shift(); if (next) next(w); else this.free.push(w); }
  /** `open` runs only once an encoder is free, so waiting files take no memory; it returns null when the job is no longer wanted. */
  async run(open: () => Promise<{ bitmap: ImageBitmap; mime: string } | null>, settings: SmartSettings): Promise<EncodeResponse | null> {
    const w = await this.take();
    try {
      const src = await open();
      if (!src) return null;
      const id = ++this.seq;
      return await new Promise<EncodeResponse>((ok, no) => {
        w.onmessage = ({ data }: MessageEvent<Answer>) => { if (data.id === id) { if ('result' in data) ok(data.result); else no(new Error(data.error)); } };
        w.onerror = e => no(new Error(e.message || 'worker'));
        w.postMessage({ id, bitmap: src.bitmap, settings, mime: src.mime } satisfies Job, [src.bitmap]);
      });
    } finally { this.give(w); }
  }
  dispose() { this.free.forEach(w => w.terminate()); this.free = []; }
}
