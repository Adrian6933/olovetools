import type { Input, InputAudioTrack, InputVideoTrack } from 'mediabunny';
import { get } from './net';

export interface Opened { input: Input; video: InputVideoTrack; audio: InputAudioTrack | null; /** Its clock may not start at 0. */ zero: number }

/** Opens a file or a playlist. Of a playlist, only the stretches that are read get downloaded. */
export async function open(from: Blob | { list: string }): Promise<Opened> {
  const { ALL_FORMATS, BlobSource, HLS_FORMATS, Input, UrlSource } = await import('mediabunny');
  const input = from instanceof Blob
    ? new Input({ source: new BlobSource(from), formats: ALL_FORMATS })
    : new Input({
      source: new UrlSource(from.list, { fetchFn: get as typeof fetch, parallelism: 4, getRetryDelay: n => (n < 4 ? 0.5 * 2 ** n : null) }),
      formats: HLS_FORMATS,
      formatOptions: { hls: { offsetTimestampsByDateTime: false } },
    });
  const video = await input.getPrimaryVideoTrack();
  if (!video) { input.dispose(); throw new Error('no-video'); }
  const audio = await input.getPrimaryAudioTrack();
  return { input, video, audio, zero: from instanceof Blob ? 0 : await video.getFirstTimestamp() };
}
