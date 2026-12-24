import type { Asset, Offer, ResolvedMedia } from '../types';

const isPhoto = (a: Asset) => a.labelKey === 'assetSlide' || a.labelKey === 'assetPhoto';
const isCover = (a: Asset) => a.labelKey === 'assetThumbnail' || a.labelKey === 'assetThumbnailAlt';

/** Splits the flat list of files into what the page shows big, as a gallery or as extras. */
export function offerOf(media: ResolvedMedia): Offer {
  const videos = new Map<string, Asset[]>();
  const photos: Asset[] = [], covers: Asset[] = [], more: Asset[] = [];
  for (const a of media.assets) {
    if (isPhoto(a)) photos.push(a);
    else if (isCover(a)) covers.push(a);
    else if (a.kind === 'video' || a.labelKey === 'assetDirect' || (a.external && a.kind === 'audio')) {
      // X sends "video-<n>-<version>"; the rest have a single video.
      const group = media.platform === 'twitter' ? a.id.split('-')[1] : a.external ? a.id : '1';
      videos.set(group, [...(videos.get(group) ?? []), a]);
    } else more.push(a);
  }
  const main = [...videos.values()];
  if (covers.length) (main.length ? more : (main.push([]), main[0])).push(...covers);
  // A TikTok of photos also carries a "video" that is only its song over a still.
  if (photos.length && media.platform === 'tiktok') return { main: [], photos, more };
  return { main, photos, more };
}

/** Post text without its hashtags, and the hashtags apart. */
export function caption(text: string): { text: string; tags: string[] } {
  const tags = text.match(/#[\p{L}\p{N}_]+/gu) ?? [];
  return { text: text.trim(), tags: [...new Set(tags)] };
}

export const compact = (n: number, lang: string): string => new Intl.NumberFormat(lang, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
