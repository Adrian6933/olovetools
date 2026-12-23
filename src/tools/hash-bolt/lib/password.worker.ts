import { argon2Verify, argon2id, bcrypt, bcryptVerify } from 'hash-wasm';
export type PasswordJob = { id: number; kind: 'make'; method: 'bcrypt' | 'argon2id'; password: string; cost: number } | { id: number; kind: 'check'; password: string; hash: string };
self.onmessage = async ({ data }: MessageEvent<PasswordJob>) => {
  const start = performance.now(), send = (r: { value?: string; ok?: boolean; error?: true }) => self.postMessage({ id: data.id, ms: performance.now() - start, ...r });
  try {
    if (data.kind === 'check') { const h = data.hash.trim(); send({ ok: h.startsWith('$argon2') ? await argon2Verify({ password: data.password, hash: h }) : await bcryptVerify({ password: data.password, hash: h.replace(/^\$2[xy]\$/, '$2a$') }) }); return; }
    const salt = crypto.getRandomValues(new Uint8Array(16));
    send({ value: data.method === 'bcrypt' ? await bcrypt({ password: data.password, salt, costFactor: data.cost, outputType: 'encoded' }) : await argon2id({ password: data.password, salt, parallelism: 1, iterations: data.cost, memorySize: 19456, hashLength: 32, outputType: 'encoded' }) });
  } catch { send({ error: true }); }
};
