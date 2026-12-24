import type { Quality } from '../film/types';

/** A quality of a clip: a whole video, or a playlist when Kick cuts it in pieces. */
export interface ClipQuality extends Quality { list?: boolean; /** Better picture, but not everything can open it. */ hevc?: boolean }

export interface Clip {
  id: string;
  title: string;
  /** Name shown and name in the address. */
  who: string;
  login: string;
  picture: string;
  game: string;
  seconds: number;
  views: number;
  /** ISO date. */
  date: string;
  thumb: string;
  link: string;
  /** Best first. Missing in the lists of a channel until the clip is added. */
  qualities?: ClipQuality[];
}
export type ReadyClip = Clip & { qualities: ClipQuality[] };

export type Period = 'day' | 'week' | 'month' | 'all';
export const PERIODS: Period[] = ['day', 'week', 'month', 'all'];
export interface Page { clips: Clip[]; next?: string }

/** `error_<key>` in the dictionary. */
export type ClipFault = 'gone' | 'net' | 'channel';
export class ClipError extends Error { constructor(readonly key: ClipFault) { super(key); } }

/** What a site of clips has to know how to do. */
export interface ClipSite {
  /** Clips in a pasted text, each one once. */
  find: (text: string) => string[];
  /** The channel a text names, if that is all it is. */
  channel: (text: string) => string | null;
  load: (id: string) => Promise<ReadyClip>;
  top: (login: string, period: Period, after?: string) => Promise<Page>;
}

/** Everything in a text that looks like an address of `domain`, with or without https. */
export function addresses(text: string, domain: string): URL[] {
  // What comes before has to be a separator, or "notkick.com" would pass for "kick.com".
  const pattern = new RegExp(`(?:^|[^\\w.@/-])((?:https?:\\/\\/)?(?:[a-z0-9-]+\\.)*${domain.replace('.', '\\.')}\\/[^\\s"'<>,;]+)`, 'gi');
  const found = [...text.matchAll(pattern)].map(m => m[1]);
  return found.flatMap(raw => {
    try {
      const url = new URL(/^https?:/i.test(raw) ? raw : `https://${raw}`);
      return url.hostname === domain || url.hostname.endsWith(`.${domain}`) ? [url] : [];
    } catch { return []; }
  });
}
export const once = (list: (string | undefined | null)[]): string[] => [...new Set(list.filter((x): x is string => !!x))];
