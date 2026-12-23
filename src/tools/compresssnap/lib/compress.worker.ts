import { serve } from '../../../lib/workerPool';
import { smartEncode, type SmartSettings } from './smart';
import type { EncodeResponse } from './types';

export interface Job { bitmap: ImageBitmap; settings: SmartSettings; mime: string }
serve<Job, EncodeResponse>(async ({ bitmap, settings, mime }) => { try { return { result: await smartEncode(bitmap, settings, mime) }; } finally { bitmap.close(); } });
