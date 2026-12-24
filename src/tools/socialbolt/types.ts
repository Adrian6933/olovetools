export type Platform = 'tiktok' | 'instagram' | 'youtube' | 'twitter' | 'direct' | 'unknown';

export type AssetKind = 'video' | 'audio' | 'image';

export interface ResolveOptions {
  mode: 'auto' | 'audio' | 'metadata';
  quality: 'max' | '2160' | '1080' | '720' | '480' | '360';
}

/** Dictionary keys the server names its files with. */
export type Label = 'assetVideo' | 'assetVideoHd' | 'assetVideoNoWatermark' | 'assetVideoWatermark' | 'assetGif' | 'assetAudio' | 'assetCover' | 'assetAvatar' | 'assetSlide' | 'assetPhoto' | 'assetPoster' | 'assetThumbnail' | 'assetThumbnailAlt' | 'assetDirect';

/** One file offered by a resolved link. */
export interface Asset {
  id: string;
  kind: AssetKind;
  /** Dictionary key of its name. */
  labelKey: Label;
  /** Tells apart several of the same kind. */
  labelIndex?: number;
  url: string;
  ext: string;
  mime: string;
  /** Declared size, when the resolver knows it (TikTok does). */
  bytes?: number;
  /** Short tag: HD, 720p, MAX… */
  badge?: string;
  note?: string;
  width?: number;
  height?: number;
  primary?: boolean;
  thumb?: string;
  /** Served by a Cobalt tunnel instead of the original CDN. */
  external?: boolean;
}

export interface ResolvedMedia {
  platform: Platform;
  id: string;
  title: string;
  /** Clean base for file names. */
  baseName: string;
  author: { name: string; handle: string; avatar: string };
  thumbnail: string;
  duration: number;
  stats: {
    views: number | null;
    likes: number | null;
    comments: number | null;
    shares: number | null;
  };
  assets: Asset[];
  warnings: string[];
}

export type PostState = 'waiting' | 'reading' | 'ready' | 'failed';

/** One pasted link with what came out of it. */
export interface Post {
  id: number;
  url: string;
  platform: Platform;
  state: PostState;
  media?: ResolvedMedia;
  /** `err_<error>` in the dictionary. */
  error?: string;
  options?: ResolveOptions;
}

/** Files of a post by how they are offered. */
export interface Offer {
  /** Each video (or cover, on YouTube) with its versions, best first. */
  main: Asset[][];
  /** Photos of a carousel. */
  photos: Asset[];
  /** Song, cover, author's picture. */
  more: Asset[];
}
