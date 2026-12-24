/**
 * How the video travels. Twitch's CDN does not always let a page read it, so a
 * refused request goes through this site's own relay (/proxy). Nobody else is
 * ever in the middle.
 */
const relay = (url: string) => `/proxy?url=${encodeURIComponent(url)}`;
const viaRelay = new Set<string>();

/** Twitch lists the muted stretches of a broadcast under a name nobody can read. */
export const readable = (url: string): string => url.replace(/-unmuted\.ts/, '-muted.ts');
export const routed = (url: string): string => (/^https?:/.test(url) && viaRelay.has(new URL(url).host) ? relay(url) : url);

/** `fetch` that remembers which hosts need the relay. */
export async function get(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const url = readable(input instanceof Request ? input.url : String(input));
  const host = new URL(url, location.href).host;
  if (host === location.host) return fetch(url, init);
  if (!viaRelay.has(host)) {
    try {
      return await fetch(url, init);
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e;
      viaRelay.add(host);
    }
  }
  return fetch(relay(url), init);
}
