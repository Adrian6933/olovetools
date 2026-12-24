/**
 * Network layer. The browser downloads straight from the CDN whenever the CDN
 * sends CORS headers (TikTok and X do) and falls back to our own relay only
 * when it does not, so most downloads cost the deployment no bandwidth.
 */

import type { Asset, Platform, ResolvedMedia, ResolveOptions } from '../types';

const API = '/api/social';

/** Light mirror of the detection the server does. */
export function detectPlatform(rawUrl: string): Platform {
  const value = rawUrl.trim();
  if (!value) return 'unknown';
  let host: string;
  try {
    const parsed = new URL(value);
    if (!/^https?:$/.test(parsed.protocol) || parsed.username || parsed.password || (parsed.port && !['80', '443'].includes(parsed.port))) return 'unknown';
    host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return 'unknown';
  }
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) return 'tiktok';
  if (host === 'instagram.com' || host.endsWith('.instagram.com') || host === 'instagr.am') return 'instagram';
  if (host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtu.be') return 'youtube';
  if (host === 'twitter.com' || host.endsWith('.twitter.com') || host === 'x.com' || host.endsWith('.x.com')) return 'twitter';
  if (isDirectMediaUrl(value)) return 'direct';
  return 'unknown';
}

/** The same suffixes the server relay accepts (server/socialResolve.mjs). */
const MEDIA_HOST_SUFFIXES = [
  'tikwm.com', 'tiktokcdn.com', 'tiktokcdn-us.com', 'tiktokcdn-eu.com', 'tiktokv.com',
  'byteoversea.com', 'ibyteimg.com', 'muscdn.com', 'ttwstatic.com',
  'twimg.com', 'ytimg.com', 'googlevideo.com', 'cdninstagram.com', 'fbcdn.net',
];

export function isDirectMediaUrl(value: string): boolean {
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return MEDIA_HOST_SUFFIXES.some(suffix => host === suffix || host.endsWith(`.${suffix}`));
  } catch {
    return false;
  }
}

export class ResolveError extends Error {
  /** `err_<key>` in the dictionary. */
  key: string;
  constructor(key: string, message?: string) {
    super(message || key);
    this.key = key;
  }
}

export async function resolveLink(url: string, signal?: AbortSignal, options?: ResolveOptions): Promise<ResolvedMedia> {
  let res: Response;
  try {
    const query = new URLSearchParams({ action: 'resolve', url, mode: options?.mode || 'auto', quality: options?.quality || '1080' });
    res = await fetch(`${API}?${query}`, { signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(60_000)]) : AbortSignal.timeout(60_000) });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ResolveError('network');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data || data.error) {
    throw new ResolveError(data?.error || 'resolve_failed', data?.message);
  }
  return data as ResolvedMedia;
}

/** Our own relay, with the file name already set. */
export function proxyUrl(mediaUrl: string, filename: string): string {
  return `${API}?action=media&url=${encodeURIComponent(mediaUrl)}&name=${encodeURIComponent(filename)}`;
}

/** The address of a file itself becomes a result without asking anyone. */
export function directResult(url: string): ResolvedMedia {
  let ext = '';
  try {
    const parsed = new URL(url);
    ext = (parsed.searchParams.get('format') || parsed.pathname.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();
  } catch {
    /* already checked by isDirectMediaUrl */
  }
  const mimes: Record<string, string> = {mp4:'video/mp4', mov:'video/quicktime', webm:'video/webm', m4v:'video/mp4', mp3:'audio/mpeg', m4a:'audio/mp4', aac:'audio/aac', wav:'audio/wav', ogg:'audio/ogg', jpg:'image/jpeg', jpeg:'image/jpeg', png:'image/png', webp:'image/webp', gif:'image/gif', heic:'image/heic', avif:'image/avif'};
  if (!mimes[ext]) ext = 'mp4';
  const kind: Asset['kind'] = /^(mp4|mov|webm|m4v)$/.test(ext)
    ? 'video'
    : /^(mp3|m4a|aac|wav|ogg)$/.test(ext)
      ? 'audio'
      : /^(jpg|jpeg|png|webp|gif|heic|avif)$/.test(ext)
        ? 'image'
        : 'video';

  return {
    platform: 'direct',
    id: 'direct',
    title: '',
    baseName: 'socialbolt-media',
    author: { name: '', handle: '', avatar: '' },
    thumbnail: kind === 'image' ? url : '',
    duration: 0,
    stats: { views: null, likes: null, comments: null, shares: null },
    assets: [
      {
        id: 'direct',
        kind,
        labelKey: 'assetDirect',
        url,
        ext,
        mime: mimes[ext],
        primary: true,
      },
    ],
    warnings: [],
  };
}

/** "author - title (2).mp4": readable in the phone's gallery. `tag` tells apart files of one post. */
export function filenameFor(result: ResolvedMedia, asset: Asset, tag = ''): string {
  const who = result.author.handle.replace(/^@/, '') || result.author.name;
  const base = [who, result.baseName || result.id].filter(Boolean).join(' - ').replace(/[<>:"/\\|?*#\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90).trim();
  return `${base || 'socialbolt'}${tag ? ` (${tag})` : ''}.${asset.ext}`;
}

export interface FetchOptions {
  onProgress?: (received: number, total: number) => void;
  signal?: AbortSignal;
}

/** Straight from the CDN first; through the relay if CORS forbids it. */
export async function fetchAsset(asset: Asset, filename: string, opts: FetchOptions = {}): Promise<Blob> {
  opts.signal?.throwIfAborted();
  const attempts = asset.external ? [proxyUrl(asset.url, filename)] : [asset.url, proxyUrl(asset.url, filename)];

  let lastError: unknown;
  for (const [index, href] of attempts.entries()) {
    try {
      const res = await fetch(href, { signal: opts.signal, mode: index === 0 && href === asset.url ? 'cors' : undefined });
      if (!res.ok) throw new ResolveError('download_failed', `http ${res.status}`);
      if (/text\/html|application\/json/i.test(res.headers.get('content-type') || '')) {
        await res.body?.cancel();
        throw new ResolveError('download_failed', 'Upstream returned a page instead of media');
      }
      return await readWithProgress(res, opts.onProgress);
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e;
      lastError = e;
    }
  }
  throw lastError instanceof Error ? lastError : new ResolveError('download_failed');
}

async function readWithProgress(res: Response, onProgress?: FetchOptions['onProgress']): Promise<Blob> {
  const total = Number(res.headers.get('content-length') || 0);
  const type = res.headers.get('content-type') || 'application/octet-stream';
  if (!res.body || !onProgress) {
    const blob = await res.blob();
    if (!blob.size) throw new ResolveError('download_failed', 'Empty media response');
    onProgress?.(blob.size, blob.size);
    return blob;
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  try { for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      received += value.length;
      onProgress(received, total);
    }
  } } finally { reader.releaseLock(); }
  if (!received) throw new ResolveError('download_failed', 'Empty media response');
  onProgress(received, received);
  return new Blob(chunks as BlobPart[], { type });
}

/** Every link found in a pasted text. */
export function splitLinks(raw: string): string[] {
  return inspectLinks(raw).links;
}

/** Preserve commas in signed URLs; discard tracking parameters only on post URLs. */
export function canonicalLink(raw: string): string {
  try {
    const u = new URL(raw);
    const platform = detectPlatform(raw);
    if (platform === 'youtube') {
      const id = u.hostname === 'youtu.be' ? u.pathname.slice(1).split('/')[0] : u.searchParams.get('v') || u.pathname.match(/^\/(?:shorts|embed|live|v)\/([\w-]+)/)?.[1];
      if (id && /^[\w-]{11}$/.test(id)) return `https://www.youtube.com/watch?v=${id}`;
    }
    if (platform === 'twitter') {
      const id = u.pathname.match(/\/status(?:es)?\/(\d+)/)?.[1];
      if (id) return `https://x.com/i/status/${id}`;
    }
    if (platform !== 'direct' && platform !== 'unknown') {
      u.hash = '';
      for (const key of [...u.searchParams.keys()]) {
        if (/^(utm_|si$|feature$|igsh$)/.test(key)) u.searchParams.delete(key);
      }
    }
    return u.href;
  } catch { return raw; }
}

export function inspectLinks(raw: string): { links: string[]; invalid: string[]; duplicates: number } {
  const links: string[] = [], invalid: string[] = [];
  const seen = new Set<string>();
  let duplicates = 0;
  for (const line of raw.split(/\r?\n/).map(s => s.trim()).filter(Boolean)) {
    // Apps share "look at this https://…", and people type "x.com/…" without the scheme.
    const candidates = line.match(/https?:\/\/[^\s<>"\u201c\u201d]+/gi) || line.match(/(?:[\w-]+\.)+[a-z]{2,}\/[^\s<>"\u201c\u201d]+/gi)?.map(c => `https://${c}`) || [];
    if (!candidates.length) { invalid.push(line); continue; }
    for (const candidate of candidates) {
      const value = candidate.replace(/[)\].;]+$/, '');
      if (detectPlatform(value) === 'unknown') { invalid.push(value); continue; }
      const url = canonicalLink(value);
      if (seen.has(url)) { duplicates++; continue; }
      seen.add(url); links.push(url);
    }
  }
  return { links, invalid, duplicates };
}
