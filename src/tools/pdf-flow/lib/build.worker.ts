import { PDFDocument } from '@cantoo/pdf-lib';
import type { Order } from '../types';
import { build } from './build';
import { insidePictures } from './squeeze';

type Ask = { job: 'build'; order: Order } | { job: 'pictures'; pdf: ArrayBuffer };
self.onmessage = async ({ data }: MessageEvent<Ask>) => {
  try {
    if (data.job === 'pictures') { self.postMessage({ pictures: await insidePictures(await PDFDocument.load(data.pdf, { updateMetadata: false })) }); return; }
    const files = await build(data.order, share => self.postMessage({ share })); self.postMessage({ files }, { transfer: files.map(f => f.buffer as ArrayBuffer) });
  } catch (e) { self.postMessage({ error: e instanceof Error ? `${e.name}: ${e.message}` : String(e) }); }
};
