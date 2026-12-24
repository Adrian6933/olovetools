import { get } from '../film/net';
import { parseMaster } from '../film/master';
import { ClipError, addresses, once, type Clip, type ClipQuality, type ClipSite, type Page, type Period, type ReadyClip } from './types';

const API = 'https://kick.com/api/v2';
const NOT_CHANNELS = new Set(['clips', 'video', 'videos', 'categories', 'category', 'browse', 'following', 'search', 'settings', 'about']);
const json = (url: string) => fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(10_000) });

const clipOf = (c: any): Clip => {
  const login = c.channel?.slug || '', id = String(c.id);
  return {
    id, title: c.title || id, who: c.channel?.username || login, login, picture: c.channel?.profile_picture || '', game: c.category?.name || '', seconds: c.duration || 0,
    views: c.views ?? c.view_count ?? 0, date: c.created_at || '', thumb: c.thumbnail_url || '', link: login ? `https://kick.com/${login}/clips/${id}` : `https://kick.com/clips/${id}`,
  };
};

/** Kick lists only one address; the master playlist with every quality lies two steps above it. */
async function qualitiesOf(url: string): Promise<ClipQuality[]> {
  const plain: ClipQuality = { name: '', height: 0, fps: 0, rate: 0, url, list: /\.m3u8/.test(url) };
  if (!plain.list) return [plain];
  const master = url.replace(/[^/]+\/index\.m3u8.*$/, 'master.m3u8');
  for (const at of new Set([master, url])) {
    try {
      const r = await get(at, { signal: AbortSignal.timeout(10_000) });
      const found = r.ok ? parseMaster(await r.text(), at) : [];
      if (found.length) return found.map(q => ({ ...q, list: true }));
    } catch { /* the plain one still plays */ }
  }
  return [plain];
}

/** Kick turns servers away and lets visitors in, so the browser asks first. */
async function raw(id: string): Promise<any> {
  let answered = false;
  for (const url of [`${API}/clips/${encodeURIComponent(id)}`, `/api/kick?action=clip&slug=${encodeURIComponent(id)}`]) {
    try {
      const r = await json(url);
      if (r.ok) { const { clip } = await r.json(); if (clip) return clip; }
      answered ||= r.status === 404 || r.ok;
    } catch { /* the next one */ }
  }
  throw new ClipError(answered ? 'gone' : 'net');
}

async function load(id: string): Promise<ReadyClip> {
  const c = await raw(id), url = c.video_url || c.clip_url;
  if (!url) throw new ClipError('gone');
  return { ...clipOf(c), qualities: await qualitiesOf(url) };
}

async function top(login: string, period: Period, after?: string): Promise<Page> {
  const q = new URLSearchParams({ sort: 'view', time: period });
  if (after) q.set('cursor', after);
  let r: Response;
  try { r = await json(`${API}/channels/${encodeURIComponent(login)}/clips?${q}`); } catch { throw new ClipError('net'); }
  if (!r.ok) throw new ClipError(r.status === 404 ? 'channel' : 'net');
  const data = await r.json(), list: any[] = data?.clips ?? data?.data ?? [], next = data?.nextCursor;
  return { clips: list.map(c => clipOf({ ...c, channel: c.channel ?? { slug: login } })), next: list.length && next && next !== after ? String(next) : undefined };
}

export const kick: ClipSite = {
  find: text => once(addresses(text, 'kick.com').map(u => u.searchParams.get('clip') ?? u.pathname.match(/\/clips\/([\w-]+)/)?.[1])),
  channel: text => {
    const raw = text.trim().replace(/^@/, ''), name = /^[\w-]{3,30}$/.test(raw) ? raw : addresses(raw, 'kick.com').map(u => u.pathname.split('/')[1])[0];
    return name && /^[\w-]{3,30}$/.test(name) && !NOT_CHANNELS.has(name.toLowerCase()) ? name.toLowerCase() : null;
  },
  load,
  top,
};
