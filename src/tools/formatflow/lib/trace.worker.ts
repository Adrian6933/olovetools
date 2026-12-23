import { quantize } from 'gifenc';
import ImageTracer from 'imagetracerjs';
import { serve } from '../../../lib/workerPool';

export interface TraceJob { data: Uint8ClampedArray; width: number; height: number; colors: number }
/** Turns the pixels into real vector shapes, one path per colour area. The palette comes from the picture itself. */
serve<TraceJob, string>(async ({ data, width, height, colors }) => {
  const pal = quantize(data, colors, { format: 'rgba4444' }).map((c: number[]) => ({ r: c[0], g: c[1], b: c[2], a: c[3] < 128 ? 0 : 255 }));
  const svg = ImageTracer.imagedataToSVG({ data, width, height }, { pal, colorquantcycles: 1, pathomit: 8, blurradius: 1, blurdelta: 40, ltres: 1, qtres: 1, roundcoords: 1, strokewidth: 1, viewbox: true, desc: false });
  return { result: svg.replace(/<path [^>]*opacity="0"[^>]*\/>/g, '') };
});
