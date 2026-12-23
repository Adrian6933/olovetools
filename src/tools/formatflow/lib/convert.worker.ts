import { serve } from '../../../lib/workerPool';
import { runEncode, type EncodeOutcome } from './encode';
import type { Settings } from './types';

export interface Job { bitmap: ImageBitmap; settings: Settings }
serve<Job, EncodeOutcome>(async ({ bitmap, settings }) => { try { const result = await runEncode(bitmap, settings); return { result, transfer: result.rgba ? [result.rgba.data.buffer as ArrayBuffer] : [] }; } finally { bitmap.close(); } });
