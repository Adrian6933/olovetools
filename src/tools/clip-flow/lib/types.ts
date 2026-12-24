import type { Quality } from '../../../lib/film/types';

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
