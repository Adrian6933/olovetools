/** What a decoded source knows about itself. */
export interface SourceInfo {
  name: string;
  /** 'mic' when it came from the recorder, otherwise the file's MIME type. */
  origin: string;
  sizeBytes: number;
  sampleRate: number;
  channels: number;
  duration: number;
  /** True when the decoder had to resample (the file's rate could not be kept). */
  resampled: boolean;
}
