// ============================================================================
// AudioSnap — audio engine
// ----------------------------------------------------------------------------
// Everything here is the plain Web Audio API, no dependency and no network.
// The one design rule: the decoded AudioBuffer is treated as read-only. Every
// edit is a description (see EditState) that gets applied by an
// OfflineAudioContext render at export time, so the user can undo anything and
// the source never degrades through repeated round trips.
// ============================================================================

import type { SourceInfo } from '../types';

// ---------------------------------------------------------------------------
// Decoding
// ---------------------------------------------------------------------------

/**
 * `decodeAudioData` resamples to the context's own rate, and a plain
 * `AudioContext` runs at whatever the output device wants (usually 48 kHz).
 * Feeding it a 44.1 kHz file therefore costs a resample before the user has
 * done anything. When the container tells us the real rate we can build an
 * OfflineAudioContext at that rate instead and decode bit-exact.
 */
function sniffSampleRate(bytes: ArrayBuffer): number | null {
  const view = new DataView(bytes);
  if (view.byteLength < 64) return null;

  const tag = (offset: number) =>
    String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3)
    );

  // RIFF/WAVE: walk the chunk list to "fmt " rather than assuming offset 12,
  // because files written by some recorders carry a JUNK chunk first.
  if (tag(0) === 'RIFF' && tag(8) === 'WAVE') {
    let offset = 12;
    while (offset + 8 <= view.byteLength) {
      const id = tag(offset);
      const size = view.getUint32(offset + 4, true);
      if (id === 'fmt ' && offset + 12 <= view.byteLength) {
        const rate = view.getUint32(offset + 12, true);
        return rate >= 3000 && rate <= 384000 ? rate : null;
      }
      offset += 8 + size + (size % 2);
    }
    return null;
  }

  // FLAC: STREAMINFO is always the first metadata block, and its sample rate
  // is the 20 bits starting at byte 18 of the block payload.
  if (tag(0) === 'fLaC' && view.byteLength > 30) {
    const rate = (view.getUint8(18) << 12) | (view.getUint8(19) << 4) | (view.getUint8(20) >> 4);
    return rate >= 3000 && rate <= 384000 ? rate : null;
  }

  return null;
}

const AudioCtx: typeof AudioContext =
  typeof window !== 'undefined'
    ? (window.AudioContext || (window as any).webkitAudioContext)
    : (undefined as any);

/**
 * Decodes any container the browser can read (mp3, m4a, ogg, opus, flac, wav,
 * webm — including the audio track of a video file) into an AudioBuffer.
 */
export async function decodeAudioFile(file: File): Promise<{ buffer: AudioBuffer; info: SourceInfo }> {
  const bytes = await file.arrayBuffer();
  const nativeRate = sniffSampleRate(bytes);

  let buffer: AudioBuffer | null = null;
  let resampled = false;

  if (nativeRate) {
    try {
      // 1 frame is enough: decodeAudioData ignores the context length.
      const offline = new OfflineAudioContext(1, 1, nativeRate);
      buffer = await offline.decodeAudioData(bytes.slice(0));
    } catch {
      buffer = null;
    }
  }

  if (!buffer) {
    const ctx = new AudioCtx();
    try {
      buffer = await ctx.decodeAudioData(bytes.slice(0));
      resampled = nativeRate !== null && nativeRate !== buffer.sampleRate;
    } finally {
      ctx.close().catch(() => {});
    }
  }

  return {
    buffer,
    info: {
      name: file.name,
      origin: file.type || 'audio',
      sizeBytes: file.size,
      sampleRate: buffer.sampleRate,
      channels: buffer.numberOfChannels,
      duration: buffer.duration,
      resampled,
    },
  };
}

/** Same decode path for a Blob straight out of MediaRecorder. */
export async function decodeRecording(blob: Blob, name: string): Promise<{ buffer: AudioBuffer; info: SourceInfo }> {
  const file = new File([blob], name, { type: blob.type || 'audio/webm' });
  const result = await decodeAudioFile(file);
  return { buffer: result.buffer, info: { ...result.info, origin: 'mic' } };
}

