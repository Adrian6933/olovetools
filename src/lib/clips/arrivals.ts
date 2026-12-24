import type { ClipSite } from './types';

/**
 * What the page was opened with: "?clip=id" and "?c=channel", a link shared
 * from the phone, or the list sent by Clipy and Klipy ("?clips=" when it is
 * short, and always `<tool>_shared_clips`, which has no length limit).
 */
export function arrivals(site: ClipSite, tool: 'twitchbolt' | 'kickbolt'): { ids: string[]; channel: string | null } {
  const q = new URLSearchParams(location.search), box = `${tool}_shared_clips`;
  let sent = '';
  try { sent = localStorage.getItem(box) ?? ''; localStorage.removeItem(box); } catch { /* blocked: the address may still carry them */ }
  const text = [sent || q.get('clips'), q.get('text'), q.get('url')].filter(Boolean).join('\n'), one = q.get('clip'), name = q.get('c');
  // Sent once: reloading must not bring back the clips taken off the list.
  if (q.has('clips')) { q.delete('clips'); history.replaceState(history.state, '', location.pathname + (q.size ? `?${q}` : '')); }
  return { ids: [...new Set([...(one ? [one] : []), ...site.find(text)])], channel: name ? site.channel(name) : null };
}
