import { Category, Clip, TimeFilter, SortType, DayRange, CustomSpan } from '../../../components/clips/types';

// The Twitch app token is issued by /api/twitch/token (src/pages/api/twitch/
// token.ts, same origin — Cloudflare Worker) so the client_secret
// never ships in the browser bundle.
let cachedAuth: { token: string; clientId: string; expiresAt: number } | null = null;

const getAuth = async (): Promise<{ token: string; clientId: string }> => {
  if (cachedAuth && cachedAuth.expiresAt > Date.now() + 60_000) return cachedAuth;

  try {
    const response = await fetch('/api/twitch/token');
    if (!response.ok) {
      throw new Error(`Auth Failed: ${response.statusText}`);
    }
    const data = await response.json();
    if (!data.access_token) throw new Error('Auth Failed: empty token');
    cachedAuth = {
      token: data.access_token,
      clientId: data.client_id,
      expiresAt: data.expires_at || Date.now() + 3_000_000
    };
    return cachedAuth;
  } catch (error) {
    console.error("Authentication Error:", error);
    throw error;
  }
};

const getHeaders = async () => {
    const { token, clientId } = await getAuth();
    return {
        'Client-Id': clientId,
        'Authorization': `Bearer ${token}`
    };
};

// The app token is shared by every visitor and Helix allows it 800 requests a
// minute. A 429 used to throw straight away, so a burst of "Load all" crawls
// left the grid failing to load for a while. Twitch doesn't expose
// Ratelimit-Reset to the browser (no Access-Control-Expose-Headers), so this
// backs off blindly: the bucket refills continuously, a few seconds is enough.
const HELIX_RETRY_DELAYS_MS = [1500, 3000, 6000];
const helixFetch = async (url: string, headers: Record<string, string>): Promise<Response> => {
    for (let attempt = 0; ; attempt++) {
        const response = await fetch(url, { headers });
        if (response.status !== 429 || attempt >= HELIX_RETRY_DELAYS_MS.length) return response;
        await new Promise(resolve => setTimeout(resolve, HELIX_RETRY_DELAYS_MS[attempt]));
    }
};

// Mapeo de alias comunes para mejorar la precisión de búsqueda
const ALIASES: Record<string, string> = {
    'gta 5': 'grand theft auto v',
    'gta v': 'grand theft auto v',
    'gta5': 'grand theft auto v',
    'cs2': 'counter-strike 2',
    'cs 2': 'counter-strike 2',
    'lol': 'league of legends',
    'cod': 'call of duty',
    'valorant': 'valorant',
    'rust': 'rust'
};

const getBoxArtUrl = (url: string) => {
    if (!url) return 'https://placehold.co/600x800/202020/white?text=No+Image';
    // Balanced high quality (600x800) for performance
    let newUrl = url.replace(/-{width}x{height}/g, '-600x800');
    if (newUrl === url) {
        newUrl = url.replace(/-\d+x\d+/g, '-600x800');
    }
    newUrl = newUrl.replace('{width}', '600').replace('{height}', '800');
    return newUrl;
};

const getThumbnailUrl = (url: string) => {
    if (!url) return 'https://placehold.co/1280x720/202020/white?text=No+Preview';
    // Helix devuelve la miniatura ya a un tamaño fijo (480x272 en el formato
    // nuevo, 260x147 en clips antiguos), NO como plantilla {width}x{height},
    // así que el reemplazo de abajo no se aplicaba nunca y las portadas se
    // servían a 480px de ancho dentro de tarjetas de 300-410px: en cualquier
    // pantalla retina se estaban estirando al doble y por eso se veían
    // borrosas. El CDN de Twitch redimensiona a lo que le pidas, así que
    // fijamos 640x360 como 1x; ProgressiveImage añade el srcset con los 2x.
    const templated = url.replace(/%?\{width\}/g, '640').replace(/%?\{height\}/g, '360');
    return templated.replace(/-\d+x\d+(\.\w+)(\?.*)?$/, '-640x360$1$2');
};

// Channels ride in the same list as categories, so everything keyed by the
// active category (lists, keyword and language filters, saved clips) works
// unchanged. The prefix tells the clip queries to ask by broadcaster.
const CHANNEL_PREFIX = 'u:';
const clipSourceParam = (categoryId: string) =>
    categoryId.startsWith(CHANNEL_PREFIX)
        ? `broadcaster_id=${categoryId.slice(CHANNEL_PREFIX.length)}`
        : `game_id=${categoryId}`;

const searchTwitchChannels = async (query: string, headers: Record<string, string>): Promise<(Category & { login: string })[]> => {
    const response = await helixFetch(`https://api.twitch.tv/helix/search/channels?query=${encodeURIComponent(query)}&first=8`, headers);
    if (!response.ok) return [];
    const data = await response.json();
    return (data.data || []).map((item: any) => ({
        id: CHANNEL_PREFIX + item.id,
        name: item.display_name || item.broadcaster_login,
        box_art_url: item.thumbnail_url || getBoxArtUrl(''),
        viewer_count: 0,
        kind: 'channel' as const,
        login: (item.broadcaster_login || '').toLowerCase(),
    }));
};

export const searchTwitchCategories = async (query: string, cursor?: string | null): Promise<{ categories: Category[], cursor: string | null }> => {
    const headers = await getHeaders();
        let endpoint = '';
        const isPopular = query === 'popular' || !query.trim();
        
        if (isPopular) {
            endpoint = `https://api.twitch.tv/helix/games/top?first=24${cursor ? `&after=${cursor}` : ''}`;
        } else {
            endpoint = `https://api.twitch.tv/helix/search/categories?query=${encodeURIComponent(query)}&first=24${cursor ? `&after=${cursor}` : ''}`;
        }

        // Channels only on the first page of a typed search: "ibai" or "xqc"
        // are streamers, and searching them used to return only games.
        const channelsPromise = !isPopular && !cursor
            ? searchTwitchChannels(query.trim(), headers).catch(() => [])
            : Promise.resolve([]);
        const response = await helixFetch(endpoint, headers);
        if (!response.ok) throw new Error("Twitch API Error: " + response.statusText);
        
        const data = await response.json();
        const nextCursor = data.pagination?.cursor || null;

        let results = data.data.map((item: any) => ({
            id: item.id,
            name: item.name,
            box_art_url: getBoxArtUrl(item.box_art_url),
            viewer_count: 0
        }));

        // Lógica de Relevancia Inteligente para Búsquedas
        if (!isPopular && query.trim().length > 0) {
            const cleanQuery = query.toLowerCase().trim();
            const aliasMatch = ALIASES[cleanQuery];

            results.sort((a: Category, b: Category) => {
                const nameA = a.name.toLowerCase().trim();
                const nameB = b.name.toLowerCase().trim();

                // 1. Prioridad Máxima: Coincidencia Exacta o con Alias
                const isExactA = nameA === cleanQuery || (aliasMatch && nameA === aliasMatch);
                const isExactB = nameB === cleanQuery || (aliasMatch && nameB === aliasMatch);

                if (isExactA && !isExactB) return -1;
                if (isExactB && !isExactA) return 1;

                // 2. Prioridad Media: Empieza por el término (Ej: "GTA V..." antes que "...GTA V")
                const startsA = nameA.startsWith(cleanQuery);
                const startsB = nameB.startsWith(cleanQuery);
                if (startsA && !startsB) return -1;
                if (startsB && !startsA) return 1;

                return 0;
            });
        }

    const channels = await channelsPromise;
    if (channels.length > 0) {
        const compactQuery = query.toLowerCase().replace(/\s+/g, '');
        const isExact = (c: Category & { login: string }) =>
            c.login === compactQuery || c.name.toLowerCase().replace(/\s+/g, '') === compactQuery;
        // An exact streamer name goes first; other channels after the games.
        results = [
            ...channels.filter(isExact),
            ...results,
            ...channels.filter(c => !isExact(c)),
        ].map(({ login, ...category }: any) => category);
    }

    return { categories: results, cursor: nextCursor };
};

export const getClipById = async (clipId: string): Promise<Clip | null> => {
    try {
        const headers = await getHeaders();
        const response = await helixFetch(`https://api.twitch.tv/helix/clips?id=${clipId}`, headers);
        if (!response.ok) return null;
        const data = await response.json();
        if (!data.data || data.data.length === 0) return null;
        
        const clip = data.data[0];
        return {
            id: clip.id,
            title: clip.title,
            broadcaster_name: clip.broadcaster_name,
            broadcaster_id: clip.broadcaster_id,
            view_count: clip.view_count,
            thumbnail_url: getThumbnailUrl(clip.thumbnail_url),
            url: clip.url,
            created_at: new Date(clip.created_at).toLocaleDateString(),
            created_at_iso: clip.created_at,
            duration: Math.round(clip.duration) + 's',
            language: clip.language || ''
        };
    } catch (error) {
        return null;
    }
};

// Unauthenticated public GQL endpoint (same one TwitchBolt uses to resolve a
// clip's real MP4 for download) — needed because the Helix API used above
// never exposes a playable video URL, only a thumbnail template. This is the
// only way to get a direct <video> source instead of Twitch's iframe embed,
// which is what lets us force 2x playback: the embed iframe is cross-origin,
// so there's no way to reach its internal <video> element or set its
// playbackRate from the parent page.
// Twitch's own web Client-ID goes first: since October 2026 the other two
// answer 400, and trying them first cost two round trips before every clip.
const CLIP_SOURCE_CLIENT_IDS = [
    "kimne78kx3ncx6brgo4mv6wki5h1ko",
    "ue6666qo983sx6so1c0vnaz41db287",
    "kd1unb4r3yd4g17k2488dbw3v89usf",
];
const GQL_ENDPOINT = "https://gql.twitch.tv/gql";

/**
 * maxHeight caps the quality picked. New clips come in 1080p at ~8 Mbps, so
 * played at 4x they need ~31 Mbps sustained and stall on any dip in the
 * connection; 720p is about a third of that.
 */
export const getClipVideoSource = async (slug: string, maxHeight?: number): Promise<string | null> => {
    const query = `query GetClip($slug: ID!) { clip(slug: $slug) { playbackAccessToken(params: { platform: "web", playerBackend: "mediaplayer", playerType: "site" }) { signature value } videoQualities { quality sourceURL } } }`;

    for (const clientId of CLIP_SOURCE_CLIENT_IDS) {
        try {
            const res = await fetch(GQL_ENDPOINT, {
                method: 'POST',
                headers: { 'Client-ID': clientId, 'Content-Type': 'application/json' },
                body: JSON.stringify({ query, variables: { slug } }),
            });
            if (!res.ok) continue;
            const json = await res.json();
            const clip = json?.data?.clip;
            const qualities = clip?.videoQualities;
            if (!clip || !Array.isArray(qualities) || qualities.length === 0) continue;

            const sorted = [...qualities].sort((a: any, b: any) => (parseInt(b.quality, 10) || 0) - (parseInt(a.quality, 10) || 0));
            const best = (maxHeight && sorted.find((q: any) => (parseInt(q.quality, 10) || 0) <= maxHeight)) || sorted[0];
            if (!best?.sourceURL) continue;

            const sig = clip.playbackAccessToken?.signature;
            const token = clip.playbackAccessToken?.value;
            if (!sig || !token) return best.sourceURL;
            const sep = best.sourceURL.includes('?') ? '&' : '?';
            return `${best.sourceURL}${sep}sig=${sig}&token=${encodeURIComponent(token)}`;
        } catch {
            // Try the next Client-ID
        }
    }
    return null;
};

const mapClip = (clip: any): Clip => ({
    id: clip.id,
    title: clip.title,
    broadcaster_name: clip.broadcaster_name,
    broadcaster_id: clip.broadcaster_id,
    view_count: clip.view_count,
    thumbnail_url: getThumbnailUrl(clip.thumbnail_url),
    url: clip.url,
    created_at: new Date(clip.created_at).toLocaleDateString(),
    created_at_iso: clip.created_at,
    duration: Math.round(clip.duration) + 's',
    language: clip.language || ''
});

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const getDateRangeMs = (timeFilter: TimeFilter): number => {
    switch (timeFilter) {
        case TimeFilter.WEEK: return 7 * DAY_MS;
        case TimeFilter.MONTH: return 30 * DAY_MS;
        case TimeFilter.DAY:
        default: return DAY_MS;
    }
};

/**
 * Tramos de tiempo de los que se piden clips: uno para 24 horas / 7 dias o un
 * rango, varios con dias sueltos. null = sin limite (todo el tiempo).
 */
export type ClipWindow = { startMs: number; endMs: number }[] | null;

const dayStartMs = (key: string, offsetDays = 0) => {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d + offsetDays).getTime();
};

/**
 * La ventana que corresponde a lo elegido en la barra de filtros. Se calcula en
 * el momento de pedir, no al elegir: "ultimas 24 horas" sin hora fija es
 * relativo a ahora.
 *
 * Un rango de dias va de las 00:00 del primero a las 00:00 del siguiente al
 * ultimo, en hora LOCAL — el usuario elige "el 3 de septiembre" pensando en su
 * dia, no en el de UTC — y sin pasar de ahora, que Twitch no tiene clips del
 * futuro y pedir de mas solo alarga el barrido por franjas.
 *
 * "Todo el tiempo" antes caia en el default de getDateRangeMs y pedia 24 horas.
 *
 * Prioridad: los dias del calendario, luego el periodo personalizado y al final
 * el boton de 24 horas / 7 / 30 dias.
 */
export const resolveClipWindow = (
    timeFilter: TimeFilter,
    anchorISO?: string,
    dayRange?: DayRange | null,
    customSpan?: CustomSpan | null,
): ClipWindow => {
    if (dayRange) {
        // Dias sueltos: los que van seguidos se juntan en un solo tramo, que
        // son menos peticiones y el mismo resultado.
        const runs: [string, string][] = [];
        for (const day of dayRange.days?.length ? [...dayRange.days].sort() : [dayRange.from]) {
            const last = runs[runs.length - 1];
            if (last && dayStartMs(last[1], 1) === dayStartMs(day)) last[1] = day;
            else runs.push([day, day]);
        }
        if (!dayRange.days?.length) runs[0][1] = dayRange.to;
        const now = Date.now();
        return runs
            .map(([from, to]) => {
                const startMs = dayStartMs(from);
                return { startMs, endMs: Math.max(Math.min(dayStartMs(to, 1), now), startMs + 1) };
            })
            .filter(w => w.startMs < now);
    }
    const endMs = anchorISO ? new Date(anchorISO).getTime() : Date.now();
    if (customSpan && customSpan.amount > 0) {
        return [{ startMs: endMs - customSpan.amount * (customSpan.unit === 'hours' ? HOUR_MS : DAY_MS), endMs }];
    }
    if (timeFilter === TimeFilter.ALL) return null;
    return [{ startMs: endMs - getDateRangeMs(timeFilter), endMs }];
};

/**
 * Cursor de searchTwitchClips con varios tramos: el de Twitch de cada uno,
 * '' si aun no se ha pedido y null si ya se agoto. Va en JSON dentro del mismo
 * string que antes era el cursor de Twitch, asi quien pagina no se entera.
 */
const readCursors = (cursor: string | null | undefined, count: number): (string | null)[] => {
    if (cursor) {
        try {
            const parsed = JSON.parse(cursor);
            if (Array.isArray(parsed) && parsed.length === count) return parsed;
        } catch { /* cursor viejo o de otro filtro: se empieza de cero */ }
    }
    return Array.from({ length: count }, () => '');
};

// NOTE: does NOT swallow errors into { clips: [], cursor: null } — a transient
// failure (network blip, rate limit, expired token) must not look identical
// to "Twitch says there are no more clips," or infinite-scroll/"Load All"
// permanently stop short of the full list (cutting off the low-view tail)
// with no visible error. Callers are responsible for catching and, on
// failure, leaving the previous cursor in place so pagination can resume.
export const searchTwitchClips = async (
  categoryId: string,
  categoryName: string,
  window: ClipWindow,
  cursor?: string | null,
): Promise<{ clips: Clip[], cursor: string | null }> => {
    const headers = await getHeaders();

    const fetchPage = async (range: { startMs: number; endMs: number } | null, after: string | null) => {
        let url = `https://api.twitch.tv/helix/clips?${clipSourceParam(categoryId)}&first=100`;
        if (range) url += `&started_at=${new Date(range.startMs).toISOString()}&ended_at=${new Date(range.endMs).toISOString()}`;
        if (after) url += `&after=${after}`;
        const response = await helixFetch(url, headers);
        if (!response.ok) throw new Error(`Twitch Clip API Error: ${response.status}`);
        const data = await response.json();
        return { clips: (data.data || []) as any[], next: (data.pagination?.cursor || null) as string | null };
    };

    let clipsData: any[];
    let nextCursor: string | null;

    // Sin ningun tramo (todos los dias elegidos en el futuro) no hay nada que
    // pedir; ojo, que null significa lo contrario: todo el tiempo.
    if (window && window.length === 0) return { clips: [], cursor: null };

    if (!window || window.length === 1) {
        const page = await fetchPage(window ? window[0] : null, cursor || null);
        clipsData = page.clips;
        nextCursor = page.next;
    } else {
        // Dias sueltos: una pagina de CADA tramo por llamada, no un tramo
        // detras de otro. Si no, las primeras tandas serian todas del primer
        // dia elegido y los demas no asomarian hasta bajar muchisimo.
        const cursors = readCursors(cursor, window.length);
        const pending = cursors.map((c, i) => (c === null ? -1 : i)).filter(i => i >= 0);
        const pages = await Promise.all(pending.map(i => fetchPage(window[i], cursors[i] || null)));
        clipsData = [];
        pages.forEach((page, k) => {
            clipsData.push(...page.clips);
            cursors[pending[k]] = page.clips.length > 0 ? page.next : null;
        });
        nextCursor = cursors.some(c => c !== null) ? JSON.stringify(cursors) : null;
    }

    clipsData.sort((a: any, b: any) => b.view_count - a.view_count);

    return { clips: clipsData.map(mapClip), cursor: nextCursor };
};

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Twitch's Clips API appears to cap how deep a single (game_id, time-range)
// query can be paginated: a broad 24h window on a hot category (Just Chatting)
// stopped dead at ~1080 clips with a "no more results" cursor, while a single
// 1-HOUR slice of that same category/window alone returned 869 clips on its
// own — including hundreds sitting at exactly 1 view. The low-view long tail
// isn't missing from Twitch's data, it's just unreachable through one big
// query. Slicing the requested window into narrower chunks and paginating
// each one independently is what actually reaches it.
export interface TwitchCrawlPosition {
  sliceIndex: number;
  cursor: string | null;
}

export const searchAllTwitchClips = async (
  categoryId: string,
  window: ClipWindow,
  onClips: (clips: Clip[]) => void,
  // Comprobado antes de cada petición (no aborta una ya en marcha): así el
  // llamador puede parar el barrido en cuanto quiera — p.ej. la carga
  // automática en segundo plano del modo rendimiento, que debe detenerse en
  // el sitio si se desactiva el modo a media carga en vez de terminar igual.
  shouldContinue?: () => boolean,
  // Punto por el que se quedó la última vez (para retomar el barrido justo
  // ahí en vez de volver a empezar desde la franja horaria más antigua).
  resumeFrom?: TwitchCrawlPosition,
  // Límite de páginas de Twitch (no de franjas) para ESTA llamada concreta —
  // el scroll incremental pasa 1 para traer solo un puñado de clips por vez;
  // "Load all" no lo pasa y usa el límite de seguridad completo.
  maxPagesThisCall?: number,
): Promise<{ completed: boolean; resumeFrom?: TwitchCrawlPosition }> => {
    // Per window: 1h slices for a window of a day or less, 1-day slices for anything
    // longer (finer slicing for week/month would mean hundreds of requests —
    // impractical for a single button click). "All time" can't be sliced at
    // all, so it's one plain paginated query.
    const slices: ([number, number] | null)[] = [];
    if (window) {
        for (const { startMs, endMs } of window) {
            const sliceMs = endMs - startMs <= DAY_MS ? HOUR_MS : DAY_MS;
            for (let sliceStart = startMs; sliceStart < endMs; sliceStart += sliceMs) {
                slices.push([sliceStart, Math.min(sliceStart + sliceMs, endMs)]);
            }
        }
    } else {
        slices.push(null);
    }

    const MAX_TOTAL_PAGES = 400; // safety ceiling across every slice combined
    const pageLimit = Math.min(maxPagesThisCall ?? MAX_TOTAL_PAGES, MAX_TOTAL_PAGES);
    let totalPages = 0;
    const startSliceIndex = resumeFrom?.sliceIndex ?? 0;

    for (let sliceIndex = startSliceIndex; sliceIndex < slices.length; sliceIndex++) {
        if (shouldContinue && !shouldContinue()) return { completed: false, resumeFrom: { sliceIndex, cursor: null } };
        if (totalPages >= pageLimit) return { completed: false, resumeFrom: { sliceIndex, cursor: null } };
        const slice = slices[sliceIndex];
        const rangeQuery = slice
            ? `&started_at=${new Date(slice[0]).toISOString()}&ended_at=${new Date(slice[1]).toISOString()}`
            : '';
        let cursor: string | null = sliceIndex === startSliceIndex ? (resumeFrom?.cursor ?? null) : null;

        do {
            if (shouldContinue && !shouldContinue()) return { completed: false, resumeFrom: { sliceIndex, cursor } };
            if (totalPages >= pageLimit) return { completed: false, resumeFrom: { sliceIndex, cursor } };
            const headers = await getHeaders();
            let url = `https://api.twitch.tv/helix/clips?${clipSourceParam(categoryId)}&first=100${rangeQuery}`;
            if (cursor) url += `&after=${cursor}`;

            const response = await helixFetch(url, headers);
            if (!response.ok) throw new Error(`Twitch Clip API Error: ${response.status}`);

            const data = await response.json();
            const clipsData = data.data || [];
            cursor = data.pagination?.cursor || null;
            totalPages++;
            if (clipsData.length > 0) onClips(clipsData.map(mapClip));
            if (cursor && totalPages < pageLimit) await sleep(150);
        } while (cursor && totalPages < pageLimit);

        if (cursor) return { completed: false, resumeFrom: { sliceIndex, cursor } };
    }
    return { completed: true };
};

export const getTwitchUserAvatars = async (userIds: string[]): Promise<Record<string, string>> => {
    if (userIds.length === 0) return {};
    try {
        const headers = await getHeaders();
        const batchSize = 100;
        const avatars: Record<string, string> = {};

        for (let i = 0; i < userIds.length; i += batchSize) {
            const batch = userIds.slice(i, i + batchSize);
            const idQuery = batch.map(id => `id=${id}`).join('&');
            const response = await helixFetch(`https://api.twitch.tv/helix/users?${idQuery}`, headers);
            if (response.ok) {
                const data = await response.json();
                data.data.forEach((user: any) => {
                    avatars[user.id] = user.profile_image_url;
                });
            }
        }
        return avatars;
    } catch (error) {
        return {};
    }
};

export const fetchTwitchSuggestions = async (query: string): Promise<string[]> => {
    if (!query || query.length < 1) return [];
    try {
        const { categories } = await searchTwitchCategories(query);
        const uniqueNames = Array.from(new Set(categories.map(c => c.name)));
        return uniqueNames.slice(0, 8);
    } catch (e) {
        return [];
    }
};
