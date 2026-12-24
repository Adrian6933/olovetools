export interface Quality { name: string; fps: number; height: number; /** Bits per second. */ rate: number; url: string }

/** What is being cut: a Twitch broadcast or a file of one's own. */
export interface Source {
  /** Names the saved work: the same video finds its cuts again. */
  key: string;
  title: string;
  who: string;
  seconds: number;
  live?: boolean;
  qualities?: Quality[];
  blob?: Blob;
  /** Where the link pointed at ("?t=1h2m"). */
  from?: number;
}

export interface Cut { id: number; name: string; start: number; end: number; /** Small still of its first frame. */ thumb?: string }

/** A stretch worth a look: viewers clipped it, or it is the loudest of the file. */
export interface Moment { start: number; end: number; title: string; /** 0–1, against the best one. */ weight: number; views?: number; thumb?: string }

export interface Vod { id: string; title: string; seconds: number; date: string; thumb: string }
export interface Channel { name: string; picture: string; live: boolean; vods: Vod[] }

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
