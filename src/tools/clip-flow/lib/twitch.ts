import type { Channel, Moment, Quality, Source, Vod } from './types';
import { get } from './net';

/** `error_<key>` in the dictionary. */
export class SourceError extends Error {
  constructor(readonly key: 'link' | 'clip' | 'channel' | 'gone' | 'private' | 'stream') { super(key); }
}

export type Wanted = { vod: string; from?: number } | { channel: string };

const seconds = (raw: string | null): number | undefined => {
  const m = raw?.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
  return m && raw ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : undefined;
};
const NOT_CHANNELS = new Set(['videos', 'directory', 'p', 'downloads', 'settings', 'subscriptions', 'wallet', 'jobs', 'turbo', 'friends', 'inventory', 'drops', 'search']);

/** A broadcast link, its number, a channel link or just the channel's name. */
export function parseLink(raw: string): Wanted {
  const text = raw.trim().replace(/^@/, '');
  if (/^v?\d{6,}$/.test(text)) return { vod: text.replace('v', '') };
  if (/^\w{3,25}$/.test(text)) return { channel: text.toLowerCase() };
  let url: URL;
  try { url = new URL(/^https?:/i.test(text) ? text : `https://${text}`); } catch { throw new SourceError('link'); }
  const host = url.hostname.toLowerCase();
  if (host === 'clips.twitch.tv' || (/(^|\.)twitch\.tv$/.test(host) && /\/clip\//.test(url.pathname))) throw new SourceError('clip');
  if (!/(^|\.)twitch\.tv$/.test(host)) throw new SourceError('link');
  const vod = url.pathname.match(/\/(?:videos|v|video)\/(\d+)/)?.[1] ?? url.searchParams.get('video')?.replace(/^v/, '');
  if (vod) return { vod, from: seconds(url.searchParams.get('t')) };
  const name = url.pathname.split('/')[1] || url.searchParams.get('channel') || '';
  if (/^\w{3,25}$/.test(name) && !NOT_CHANNELS.has(name.toLowerCase())) return { channel: name.toLowerCase() };
  throw new SourceError('link');
}

/** Twitch's own web client first; the rest answer when it changes. */
const CLIENTS = ['kimne78kx3ncx6brgo4mv6wki5h1ko', 'ue6666qo983sx6so1c0vnaz41db287', 'kd1unb4r3yd4g17k2488dbw3v89usf'];

async function ask(query: string, variables: Record<string, string>): Promise<any> {
  for (const id of CLIENTS) {
    try {
      const r = await fetch('https://gql.twitch.tv/gql', { method: 'POST', headers: { 'Client-ID': id, 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }) });
      const { data } = await r.json();
      if (data) return data;
    } catch { /* the next one */ }
  }
  throw new SourceError('stream');
}

const picture = (url: string | null | undefined, w: number, h: number) => (url ?? '').replace('%{width}', String(w)).replace('%{height}', String(h)).replace('{width}', String(w)).replace('{height}', String(h));

/** The last broadcasts of a channel. */
export async function loadChannel(login: string): Promise<Channel> {
  const { user } = await ask(`query($login: String!) { user(login: $login) { id displayName profileImageURL(width: 70) stream { id }
    videos(first: 24, type: ARCHIVE, sort: TIME) { edges { node { id title lengthSeconds createdAt previewThumbnailURL(width: 440, height: 248) } } } } }`, { login });
  if (!user) throw new SourceError('channel');
  const vods: Vod[] = (user.videos?.edges ?? []).map(({ node: v }: any) => ({ id: v.id, title: v.title || '', seconds: v.lengthSeconds || 0, date: v.createdAt, thumb: picture(v.previewThumbnailURL, 440, 248) }));
  return { name: user.displayName || login, picture: user.profileImageURL || '', live: !!user.stream, vods };
}

/** `NAME="a",RESOLUTION=1x2` as a map. */
const attributes = (line: string) => Object.fromEntries([...line.matchAll(/([A-Z-]+)=("[^"]*"|[^,]*)/g)].map(m => [m[1], m[2].replace(/"/g, '')]));

export function parseMaster(text: string, base: string): Quality[] {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean), found: Quality[] = [];
  lines.forEach((line, i) => {
    if (!line.startsWith('#EXT-X-STREAM-INF:')) return;
    const a = attributes(line), url = lines.slice(i + 1).find(l => !l.startsWith('#')), height = Number(a.RESOLUTION?.split('x')[1] ?? 0);
    if (!url || !height) return;
    const fps = Math.round(Number(a['FRAME-RATE'] ?? 30));
    found.push({ name: `${height}p${fps > 40 ? fps : ''}`, fps, height, rate: Number(a.BANDWIDTH ?? 0), url: new URL(url, base).href });
  });
  return found.sort((a, b) => b.height - a.height || b.rate - a.rate);
}

/** Everything needed to play and cut a broadcast. */
export async function loadVod(id: string, from?: number): Promise<Source & { userId: string; date: string }> {
  const { video, videoPlaybackAccessToken: token } = await ask(`query($id: ID!) {
    videoPlaybackAccessToken(id: $id, params: { platform: "web", playerBackend: "mediaplayer", playerType: "site" }) { signature value }
    video(id: $id) { id title lengthSeconds createdAt status owner { id login displayName } } }`, { id });
  if (!video || !token) throw new SourceError('gone');
  const master = `https://usher.ttvnw.net/vod/${id}.m3u8?sig=${token.signature}&token=${encodeURIComponent(token.value)}&allow_source=true&player=twitchweb`;
  const reply = await get(master).catch(() => { throw new SourceError('stream'); });
  const text = await reply.text();
  if (text.includes('restricted')) throw new SourceError('private');
  const qualities = parseMaster(text, master);
  if (!qualities.length) throw new SourceError(reply.status === 403 ? 'private' : 'stream');
  return { key: `v${id}`, title: video.title || '', who: video.owner?.displayName || video.owner?.login || '', seconds: video.lengthSeconds || 0, live: video.status === 'RECORDING', qualities, from, userId: video.owner?.id ?? '', date: video.createdAt };
}

/** The stretches viewers already clipped from a broadcast, most seen first. */
export async function crowdMoments(vod: { key: string; userId: string; date: string; seconds: number }): Promise<Moment[]> {
  const { access_token: token, client_id: client } = await (await fetch('/api/twitch/token')).json();
  if (!token) return [];
  const start = new Date(vod.date), end = new Date(Math.min(Date.now(), start.getTime() + (vod.seconds + 3 * 86_400) * 1000));
  const found: Moment[] = [];
  let after = '';
  for (let page = 0; page < 3; page++) {
    const q = new URLSearchParams({ broadcaster_id: vod.userId, started_at: start.toISOString(), ended_at: end.toISOString(), first: '100', ...(after ? { after } : {}) });
    const r = await fetch(`https://api.twitch.tv/helix/clips?${q}`, { headers: { Authorization: `Bearer ${token}`, 'Client-Id': client } });
    if (!r.ok) break;
    const { data, pagination } = await r.json();
    for (const c of data) if (`v${c.video_id}` === vod.key && typeof c.vod_offset === 'number') found.push({ start: c.vod_offset, end: c.vod_offset + c.duration, title: c.title, views: c.view_count, thumb: c.thumbnail_url, weight: 0 });
    after = pagination?.cursor ?? '';
    if (!after) break;
  }
  return strongest(found);
}

/** Joins the ones that overlap, keeping the most seen, and weighs them. */
export function strongest(all: Moment[]): Moment[] {
  const kept: Moment[] = [];
  for (const m of [...all].sort((a, b) => (b.views ?? 0) - (a.views ?? 0))) if (!kept.some(k => m.start < k.end && k.start < m.end)) kept.push(m);
  const top = kept[0]?.views || 1;
  return kept.map(m => ({ ...m, weight: Math.max(0.08, (m.views ?? 0) / top) }));
}
