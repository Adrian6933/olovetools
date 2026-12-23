import type { Mark, Piece, Sound } from '../types';

export class SpeakError extends Error {}
let ctx: OfflineAudioContext | null = null; const decode = (mp3: Uint8Array) => (ctx ??= new OfflineAudioContext(1, 1, 24000)).decodeAudioData(mp3.slice().buffer as ArrayBuffer);
const done = new Map<string, Sound>(), busy = new Map<string, Promise<Sound>>(); let active = 0; const queue: Array<() => void> = [];
/** The engine gets three requests at a time at most. */
const turn = async () => { if (active >= 3) await new Promise<void>(r => queue.push(r)); active++; }, leave = () => { active--; queue.shift()?.(); };
export const ready = (key: string): Sound | undefined => done.get(key);

async function ask(p: Pick<Piece, 'text' | 'voice' | 'rate' | 'pitch'>): Promise<Sound> {
  await turn();
  try {
    let r: Response | null = null; for (let i = 0; i < 2 && !r?.ok; i++) { if (i) await new Promise(q => setTimeout(q, 900)); r = await fetch('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: p.text, voice: p.voice, rate: p.rate, pitch: p.pitch, volume: 100, format: 'mp3-96' }) }).catch(() => null); if (r?.status === 400) break; }
    if (!r?.ok) throw new SpeakError(); const b = new Uint8Array(await r.arrayBuffer()), cut = b.indexOf(10), { marks = [] } = JSON.parse(new TextDecoder().decode(b.subarray(0, cut))) as { marks?: Mark[] }, mp3 = b.slice(cut + 1); if (cut < 0 || !mp3.length) throw new SpeakError();
    return { mp3, marks, buffer: await decode(mp3), url: URL.createObjectURL(new Blob([mp3], { type: 'audio/mpeg' })) };
  } finally { leave(); }
}
/** Says a piece once: the same words with the same voice are never asked for twice. */
export function say(p: Pick<Piece, 'key' | 'text' | 'voice' | 'rate' | 'pitch'>): Promise<Sound> {
  const have = done.get(p.key); if (have) return Promise.resolve(have); const going = busy.get(p.key); if (going) return going;
  const job = ask(p).then(s => { done.set(p.key, s); if (done.size > 400) { const [k, old] = done.entries().next().value!; URL.revokeObjectURL(old.url); done.delete(k); } return s; }).finally(() => busy.delete(p.key)); busy.set(p.key, job); return job;
}

/** All the pieces with their silences, and music underneath if there is any. */
export async function mix(list: Array<{ sound: Sound; rest: number }>, music?: { buffer: AudioBuffer; level: number } | null): Promise<AudioBuffer> {
  const rate = music ? 44100 : 24000, tail = music ? 1.6 : 0.15, total = list.reduce((a, x) => a + x.sound.buffer.duration + x.rest, 0) + tail, c = new OfflineAudioContext(music ? 2 : 1, Math.ceil(total * rate), rate); let at = 0;
  for (const { sound, rest } of list) { const n = c.createBufferSource(); n.buffer = sound.buffer; n.connect(c.destination); n.start(at); at += sound.buffer.duration + rest; }
  if (music) { const n = c.createBufferSource(), g = c.createGain(); n.buffer = music.buffer; n.loop = true; g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(music.level, Math.min(0.8, total / 4)); g.gain.setValueAtTime(music.level, Math.max(0, total - 1.6)); g.gain.linearRampToValueAtTime(0, total); n.connect(g).connect(c.destination); n.start(0); }
  return c.startRendering();
}
export function peaks(b: AudioBuffer, n: number): number[] { const d = b.getChannelData(0), k = d.length / n; return Array.from({ length: n }, (_, i) => { let m = 0; for (let j = Math.floor(i * k), e = Math.min(d.length, Math.floor((i + 1) * k)); j < e; j += 4) m = Math.max(m, Math.abs(d[j])); return m; }); }
