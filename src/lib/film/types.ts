export interface Quality { name: string; fps: number; height: number; /** Bits per second. */ rate: number; url: string }

/** Part of the picture, in fractions of its width and height. */
export interface Box { x: number; y: number; w: number; h: number }
export type ShapeKind = 'full' | 'crop' | 'fit' | 'cam';
export interface Shape {
  kind: ShapeKind;
  /** Where the crop looks, 0 left – 1 right. */
  x: number;
  cam: Box;
  /** Part of the height the camera takes. */
  share: number;
}
export const SHAPE: Shape = { kind: 'full', x: 0.5, cam: { x: 0.02, y: 0.03, w: 0.24, h: 0.24 }, share: 0.34 };
