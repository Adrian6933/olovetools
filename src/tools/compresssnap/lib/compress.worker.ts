import { smartEncode, type SmartSettings } from './smart';
import type { EncodeResponse } from './types';

export interface Job { id: number; bitmap: ImageBitmap; settings: SmartSettings; mime: string }
export type Answer = { id: number; result: EncodeResponse } | { id: number; error: string };

const scope = self as unknown as DedicatedWorkerGlobalScope;
scope.onmessage = async ({ data }: MessageEvent<Job>) => {
  const { id, bitmap, settings, mime } = data;
  let answer: Answer;
  try { answer = { id, result: await smartEncode(bitmap, settings, mime) }; } catch (e) { answer = { id, error: String(e) }; }
  bitmap.close(); // transferred in, so this side has to let go of it
  scope.postMessage(answer);
};
