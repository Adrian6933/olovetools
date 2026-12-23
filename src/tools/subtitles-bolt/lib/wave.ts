/** Loudness of the sound, fifty values per second, read little by little so a whole film fits. */
export const PER_SECOND = 50;
export async function readWave(blob: Blob, onMore: (wave: Float32Array, filled: number) => void, signal: AbortSignal): Promise<void> {
  const { Input, BlobSource, ALL_FORMATS, AudioSampleSink } = await import('mediabunny'), input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS }), track = await input.getPrimaryAudioTrack(); if (!track || !(await track.canDecode())) return;
  const wave = new Float32Array(Math.ceil((await track.computeDuration()) * PER_SECOND) + 1); let told = performance.now(), filled = 0, room = new Float32Array(0);
  for await (const s of new AudioSampleSink(track).samples()) {
    if (signal.aborted) { s.close(); return; } const n = s.numberOfFrames; if (room.length < n) room = new Float32Array(n); s.copyTo(room, { planeIndex: 0, format: 'f32-planar' }); const at = s.timestamp, rate = s.sampleRate; s.close();
    for (let i = 0; i < n; i += 3) { const k = Math.floor((at + i / rate) * PER_SECOND), v = Math.abs(room[i]); if (k >= 0 && k < wave.length) { if (v > wave[k]) wave[k] = v; filled = k; } }
    if (performance.now() - told > 250) { onMore(wave, filled); told = performance.now(); await new Promise(r => setTimeout(r)); }
  }
  onMore(wave, wave.length);
}
