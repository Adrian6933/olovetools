import { ClipError, addresses, once, type Clip, type ClipQuality, type ClipSite, type Page, type Period, type ReadyClip } from './types';

/** Twitch's own web client first; the rest answer when it changes. */
const CLIENTS = ['kimne78kx3ncx6brgo4mv6wki5h1ko', 'ue6666qo983sx6so1c0vnaz41db287', 'kd1unb4r3yd4g17k2488dbw3v89usf'];
const PERIOD: Record<Period, string> = { day: 'LAST_DAY', week: 'LAST_WEEK', month: 'LAST_MONTH', all: 'ALL_TIME' };
const FIELDS = 'slug title createdAt viewCount durationSeconds thumbnailURL(width: 480, height: 272) broadcaster { login displayName profileImageURL(width: 50) } game { displayName }';
const NOT_CHANNELS = new Set(['videos', 'directory', 'p', 'downloads', 'settings', 'subscriptions', 'wallet', 'jobs', 'turbo', 'friends', 'inventory', 'drops', 'search']);

async function ask(query: string, variables: Record<string, unknown>): Promise<any> {
  for (const id of CLIENTS) {
    try {
      const r = await fetch('https://gql.twitch.tv/gql', { method: 'POST', headers: { 'Client-ID': id, 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(10_000) });
      const { data } = await r.json();
      if (data) return data;
    } catch { /* the next one */ }
  }
  throw new ClipError('net');
}

const clipOf = (c: any): Clip => ({
  id: c.slug, title: c.title || c.slug, who: c.broadcaster?.displayName || c.broadcaster?.login || '', login: c.broadcaster?.login || '', picture: c.broadcaster?.profileImageURL || '',
  game: c.game?.displayName || '', seconds: c.durationSeconds || 0, views: c.viewCount || 0, date: c.createdAt || '', thumb: c.thumbnailURL || '', link: `https://clips.twitch.tv/${c.slug}`,
});

/** Twitch's own player shows a sharper copy that the list leaves out. It lies next to the best one, with the same signature. */
async function sharper(best: ClipQuality): Promise<ClipQuality[]> {
  const url = best.url.replace(/\/h264\/\d+\/index\.mp4/, '/hevc/source/index.mp4');
  if (url === best.url) return [];
  try {
    const r = await fetch(`/proxy?url=${encodeURIComponent(url)}`, { method: 'HEAD', signal: AbortSignal.timeout(4_000) });
    return r.ok ? [{ ...best, url, hevc: true, name: `${best.name} HEVC` }] : [];
  } catch { return []; }
}

async function load(id: string): Promise<ReadyClip> {
  const { clip } = await ask(`query($slug: ID!) { clip(slug: $slug) { ${FIELDS} playbackAccessToken(params: { platform: "web", playerBackend: "mediaplayer", playerType: "site" }) { signature value } videoQualities { frameRate quality sourceURL } } }`, { slug: id });
  if (!clip) throw new ClipError('gone');
  const { signature, value } = clip.playbackAccessToken ?? {};
  const qualities: ClipQuality[] = (clip.videoQualities ?? []).map((q: any) => {
    const height = parseInt(q.quality, 10) || 0, fps = Math.round(q.frameRate || 30), url = new URL(q.sourceURL);
    if (signature) { url.searchParams.set('sig', signature); url.searchParams.set('token', value); }
    return { name: `${height}p${fps > 40 ? fps : ''}`, height, fps, rate: 0, url: url.href };
  }).sort((a: ClipQuality, b: ClipQuality) => b.height - a.height);
  if (!qualities.length) throw new ClipError('gone');
  return { ...clipOf(clip), qualities: [...qualities, ...(await sharper(qualities[0]))] };
}

async function top(login: string, period: Period, after?: string): Promise<Page> {
  const { user } = await ask(`query($login: String!, $after: Cursor, $period: ClipsPeriod) { user(login: $login) { clips(first: 24, after: $after, criteria: { period: $period, sort: VIEWS_DESC }) { pageInfo { hasNextPage } edges { cursor node { ${FIELDS} } } } } }`, { login, after, period: PERIOD[period] });
  if (!user) throw new ClipError('channel');
  const edges: any[] = user.clips?.edges ?? [];
  return { clips: edges.map(e => clipOf(e.node)), next: user.clips?.pageInfo?.hasNextPage ? edges.at(-1)?.cursor || undefined : undefined };
}

export const twitch: ClipSite = {
  find: text => once(addresses(text, 'twitch.tv').map(u => (u.hostname === 'clips.twitch.tv' ? u.pathname.split('/').filter(x => x && x !== 'embed')[0] ?? u.searchParams.get('clip') : u.pathname.match(/\/clip\/([\w-]+)/)?.[1]))),
  channel: text => {
    const raw = text.trim().replace(/^@/, ''), name = /^\w{3,25}$/.test(raw) ? raw : addresses(raw, 'twitch.tv').map(u => u.pathname.split('/')[1])[0];
    return name && /^\w{3,25}$/.test(name) && !NOT_CHANNELS.has(name.toLowerCase()) ? name.toLowerCase() : null;
  },
  load,
  top,
};
