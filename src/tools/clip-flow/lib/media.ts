import type { Input, InputAudioTrack, InputVideoTrack } from 'mediabunny';
import type { Source } from './types';
import { get } from './net';

export interface Opened { input: Input; video: InputVideoTrack; audio: InputAudioTrack | null; /** Its clock may not start at 0. */ zero: number }

/** Opens a file or one quality of a broadcast. Only the stretches that are read get downloaded. */
export async function open(source: Source, quality: number): Promise<Opened> {
  const { ALL_FORMATS, BlobSource, HLS_FORMATS, Input, UrlSource } = await import('mediabunny');
  const input = source.blob
    ? new Input({ source: new BlobSource(source.blob), formats: ALL_FORMATS })
    : new Input({
      source: new UrlSource(source.qualities![quality].url, { fetchFn: get as typeof fetch, parallelism: 4, getRetryDelay: n => (n < 4 ? 0.5 * 2 ** n : null) }),
      formats: HLS_FORMATS,
      formatOptions: { hls: { offsetTimestampsByDateTime: false } },
    });
  const video = await input.getPrimaryVideoTrack();
  if (!video) { input.dispose(); throw new Error('no-video'); }
  const audio = await input.getPrimaryAudioTrack();
  return { input, video, audio, zero: source.blob ? 0 : await video.getFirstTimestamp() };
}
