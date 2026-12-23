import { parseUrl, serialize } from './parse';

export interface Channel { id: string; source: string; medium: string; own?: boolean }
export const CHANNELS: Channel[] = [
  { id: 'instagram', source: 'instagram', medium: 'social' }, { id: 'facebook', source: 'facebook', medium: 'social' }, { id: 'tiktok', source: 'tiktok', medium: 'social' }, { id: 'youtube', source: 'youtube', medium: 'social' }, { id: 'x', source: 'x', medium: 'social' }, { id: 'linkedin', source: 'linkedin', medium: 'social' }, { id: 'whatsapp', source: 'whatsapp', medium: 'message' },
  { id: 'newsletter', source: 'newsletter', medium: 'email' }, { id: 'googleAds', source: 'google', medium: 'cpc' }, { id: 'metaAds', source: 'meta', medium: 'paid_social' }, { id: 'qr', source: 'qr', medium: 'offline' }, { id: 'influencer', source: 'influencer', medium: 'referral' },
];
/** Analytics counts "Spring Sale" and "spring-sale" as two campaigns. */
export const tidy = (s: string) => s.trim().toLowerCase().normalize('NFD').replace(/([a-z])[\u0300-\u036f]+/g, '$1').normalize('NFC').replace(/\s+/g, '-').replace(/[&?#=+%/\\]+/g, '').replace(/-{2,}/g, '-').replace(/^-|-$/g, '');
export function tagged(url: string, c: Channel, campaign: string, content: string, term: string): string | null {
  const m = parseUrl(url); if (!m.valid || m.opaque || !m.host.includes('.')) return null;
  const params = m.params.filter(p => !/^utm_/i.test(p.key) && p.rawKey !== '');
  for (const [k, v] of [['source', c.source], ['medium', c.medium], ['campaign', campaign], ['term', term], ['content', content]]) if (v) params.push({ id: `utm_${k}`, key: `utm_${k}`, value: v, rawKey: '', rawValue: '', hasValue: true, dirty: true });
  return serialize({ ...m, params });
}
