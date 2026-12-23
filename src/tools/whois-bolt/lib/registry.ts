import { queryType, resolverById } from './doh';

export interface Registration { domain: string; source: string; checkedAt: string; registrar: string | null; created: string | null; expires: string | null; updated: string | null; statuses: string[]; nameservers: string[]; dnssec: boolean | null }
export type RegistryAnswer = { kind: 'found'; data: Registration } | { kind: 'free' } | { kind: 'closed'; url: string } | { kind: 'failed' };

/** Endings where the name people buy has three parts: example.co.uk. */
const DOUBLE = new Set('co.uk org.uk ac.uk gov.uk me.uk com.au net.au org.au co.nz org.nz com.br net.br org.br gov.br com.mx org.mx gob.mx com.ar gob.ar com.co com.pe com.ve com.uy com.ec com.bo com.py com.gt com.do com.es org.es nom.es gob.es co.jp ne.jp or.jp ac.jp go.jp com.cn net.cn org.cn gov.cn com.tw com.hk com.sg com.my co.in net.in org.in co.kr or.kr com.tr com.ua co.za co.il co.id com.ph com.vn co.th com.pl com.pt com.ru'.split(' '));
export function registrable(host: string): string { const p = host.split('.'); return p.slice(DOUBLE.has(p.slice(-2).join('.')) ? -3 : -2).join('.'); }
export async function register(domain: string, signal?: AbortSignal): Promise<RegistryAnswer> {
  try {
    const res = await fetch(`/api/whois?mode=rdap&domain=${encodeURIComponent(domain)}`, { signal }), body = (await res.json()) as Registration & { error?: string; registryUrl?: string };
    if (res.ok) return { kind: 'found', data: body }; if (body.error === 'registration_not_found') return { kind: 'free' };
    return body.error === 'registry_restricted' ? { kind: 'closed', url: /^https?:\/\//.test(body.registryUrl ?? '') ? body.registryUrl! : '' } : { kind: 'failed' };
  } catch { return { kind: 'failed' }; }
}
export type Free = 'busy' | 'taken' | 'free' | 'maybe' | 'unknown';
const LOCAL: Record<string, string[]> = { es: ['es', 'com.mx', 'com.ar', 'cl', 'pe'], fr: ['fr', 'be', 'ca'], de: ['de', 'at', 'ch'], pt: ['com.br', 'pt'], ru: ['ru', 'su'], hi: ['in', 'co.in'], ja: ['jp', 'co.jp'], zh: ['cn', 'com.cn', 'top'], en: ['co.uk', 'us', 'ca'] };
export function endings(lang: string): string[] { return [...new Set(['com', ...(LOCAL[lang] ?? []), 'net', 'org', 'io', 'app', 'dev', 'ai', 'co', 'eu', 'shop', 'store', 'online', 'info', 'me', 'tech', 'xyz', 'gg', 'tv'])]; }
/** A name the DNS knows is taken; one it does not know is asked for at its registry before calling it free. */
export async function isFree(domain: string, signal?: AbortSignal): Promise<Free> {
  let r = await queryType(domain, 'NS', resolverById('google'), signal); if (r.status === 'error') r = await queryType(domain, 'NS', resolverById('cloudflare'), signal);
  if (r.status === 'error' || r.status === 'refused') return 'unknown'; if (r.status !== 'nxdomain') return 'taken';
  const a = await register(domain, signal); return a.kind === 'free' ? 'free' : a.kind === 'found' ? 'taken' : 'maybe';
}
/** "Mi Tienda Nueva" is looked up as mitiendanueva; "tienda.com" as tienda. */
export function label(text: string): string { const host = text.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[/?#]/)[0], base = host.includes('.') && !host.includes(' ') ? host.split('.')[0] : host; const plain = base.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9-]/g, ''); return plain.replace(/^-+|-+$/g, '').slice(0, 63); }
