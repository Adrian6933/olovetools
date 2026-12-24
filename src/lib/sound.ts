/** Encodes an AudioBuffer to the formats people actually ask for. Encoders load on first use. */
export type SoundFormat = 'mp3' | 'm4a' | 'm4r' | 'wav' | 'ogg' | 'flac';

const MIME: Record<SoundFormat, string> = { mp3: 'audio/mpeg', m4a: 'audio/mp4', m4r: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', flac: 'audio/flac' };

export async function encodeSound(buffer: AudioBuffer, format: SoundFormat, kbps = 192, tags?: { title?: string; artist?: string }): Promise<Blob> {
  const mb = await import('mediabunny');
  const codec = ({ mp3: 'mp3', m4a: 'aac', m4r: 'aac', wav: 'pcm-s16', ogg: 'opus', flac: 'flac' } as const)[format];
  const bitrate = kbps * 1000;
  if (format === 'mp3' && !(await mb.canEncodeAudio('mp3'))) (await import('@mediabunny/mp3-encoder')).registerMp3Encoder();
  const lossy = codec !== 'pcm-s16' && codec !== 'flac';
  // MP3 and Opus only exist at certain rates; 48 kHz is valid for every one of these codecs.
  const wanted = lossy && ![44100, 48000].includes(buffer.sampleRate) ? await resample(buffer, 48000) : codec === 'opus' && buffer.sampleRate !== 48000 ? await resample(buffer, 48000) : buffer;
  if (!(await mb.canEncodeAudio(codec, { numberOfChannels: wanted.numberOfChannels, sampleRate: wanted.sampleRate, ...(lossy ? { bitrate } : {}) }))) throw new Error('unsupported');
  const target = new mb.BufferTarget();
  const container = format === 'mp3' ? new mb.Mp3OutputFormat() : format === 'wav' ? new mb.WavOutputFormat() : format === 'ogg' ? new mb.OggOutputFormat() : format === 'flac' ? new mb.FlacOutputFormat() : new mb.Mp4OutputFormat({ fastStart: 'in-memory' });
  const output = new mb.Output({ format: container, target });
  const source = new mb.AudioBufferSource({ codec, ...(lossy ? { bitrate } : {}) } as ConstructorParameters<typeof mb.AudioBufferSource>[0]);
  output.addAudioTrack(source);
  if (tags) output.setMetadataTags(tags);
  await output.start();
  await source.add(wanted);
  await output.finalize();
  return new Blob([target.buffer!], { type: MIME[format] });
}

/** Which of the formats this browser can really write. */
export async function soundFormats(): Promise<SoundFormat[]> {
  const mb = await import('mediabunny');
  const [aac, opus, flac] = await Promise.all([mb.canEncodeAudio('aac'), mb.canEncodeAudio('opus'), mb.canEncodeAudio('flac')]);
  return ['mp3', 'wav', ...(aac ? (['m4a', 'm4r'] as const) : []), ...(opus ? (['ogg'] as const) : []), ...(flac ? (['flac'] as const) : [])];
}

export async function resample(b: AudioBuffer, rate: number, channels = b.numberOfChannels): Promise<AudioBuffer> {
  const c = new OfflineAudioContext(channels, Math.max(1, Math.ceil(b.duration * rate)), rate), n = c.createBufferSource();
  n.buffer = b; n.connect(c.destination); n.start();
  return c.startRendering();
}

/** Changes the length without changing the pitch (WSOLA: overlapping grains placed where they line up best). */
export function stretch(b: AudioBuffer, factor: number): AudioBuffer {
  const rate = b.sampleRate, win = Math.round(rate * 0.06) & ~1, hop = win / 2, seek = Math.round(rate * 0.012), n = Math.round(b.length * factor);
  const out = new AudioBuffer({ length: Math.max(1, n), numberOfChannels: b.numberOfChannels, sampleRate: rate });
  const chans = Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c)), lead = chans[0];
  const w = Float32Array.from({ length: win }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / win));
  let prev = 0;
  for (let o = 0; o < n; o += hop) {
    const ideal = Math.round(o / factor);
    let best = ideal;
    if (o > 0) {
      const natural = prev + hop;
      let top = -Infinity;
      for (let k = -seek; k <= seek; k += 4) {
        const s = ideal + k;
        if (s < 0 || s + hop >= lead.length || natural + hop >= lead.length) continue;
        let r = 0;
        for (let i = 0; i < hop; i += 8) r += lead[s + i] * lead[natural + i];
        if (r > top) { top = r; best = s; }
      }
    }
    best = Math.max(0, best);
    chans.forEach((s, c) => { const d = out.getChannelData(c); for (let i = 0; i < win && o + i < n && best + i < s.length; i++) d[o + i] += s[best + i] * (o === 0 && i < hop ? 1 : w[i]); });
    prev = best;
  }
  return out;
}
