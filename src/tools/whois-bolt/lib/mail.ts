import { queryType, resolverById } from './doh';
import { providers, unquote } from './providers';
import type { RecordType } from '../types';

export type Grade = 'good' | 'fair' | 'bad';
export interface Check { id: 'mx' | 'spf' | 'dkim' | 'dmarc'; grade: Grade; /** Which sentence explains it. */ note: string; record: string; /** A record to copy when there is something to fix. */ fix?: { type: 'TXT'; name: string; value: string } }
const SPF: Record<string, string> = { 'Google Workspace': 'include:_spf.google.com', 'Microsoft 365': 'include:spf.protection.outlook.com', 'Zoho Mail': 'include:zohomail.com', 'Proton Mail': 'include:_spf.protonmail.ch', iCloud: 'include:icloud.com', 'Cloudflare Email Routing': 'include:_spf.mx.cloudflare.net', Hostinger: 'include:_spf.mail.hostinger.com', OVHcloud: 'include:mx.ovh.com', GoDaddy: 'include:secureserver.net', Fastmail: 'include:spf.messagingengine.com', 'Yandex 360': 'include:_spf.yandex.net', 'Mail.ru': 'include:_spf.mail.ru', IONOS: 'include:_spf-eu.ionos.com' };
/** DKIM keys sit under a name only the sender knows; these are the usual ones. */
const SELECTORS = ['google', 'selector1', 'selector2', 'default', 'dkim', 'mail', 'k1', 'k2', 's1', 's2', 'protonmail', 'zoho', 'zmail', 'sig1', 'fm1', 'mandrill', 'smtp', 'mxvault', 'cf2024-1', 'hostingermail-a', 'ionos', 's1-ionos', 'brevo', 'resend', 'x'];
export async function checkMail(domain: string, signal?: AbortSignal): Promise<{ checks: Check[]; provider: string }> {
  const ask = async (name: string, type: RecordType) => { const r = await queryType(name, type, resolverById('google'), signal); return r.status === 'error' ? queryType(name, type, resolverById('cloudflare'), signal) : r; };
  const [mx, txt, policy, ...keys] = await Promise.all([ask(domain, 'MX'), ask(domain, 'TXT'), ask(`_dmarc.${domain}`, 'TXT'), ...SELECTORS.map(s => ask(`${s}._domainkey.${domain}`, 'TXT'))]);
  if (mx.status === 'error' || txt.status === 'error') throw new Error('unreachable');
  const provider = providers({ MX: mx }).mail, hosts = mx.answers.map(a => a.data), none = hosts.length === 1 && /^0\s+\.?$/.test(hosts[0]), spf = txt.answers.map(a => unquote(a.data)).filter(x => /^v=spf1(\s|$)/i.test(x)), dmarc = policy.answers.map(a => unquote(a.data)).find(x => /^v=dmarc1/i.test(x)) ?? '', key = keys.findIndex(k => k.answers.some(a => /(^|[;\s"])p=[A-Za-z0-9+/]{20,}/.test(a.data)));
  const checks: Check[] = [{ id: 'mx', grade: hosts.length && !none ? 'good' : 'fair', note: none ? 'mx_none' : hosts.length ? 'mx_ok' : 'mx_missing', record: hosts.join('\n') }];
  const wanted = `v=spf1 ${SPF[provider] ?? (hosts.length ? 'mx' : '')} ${hosts.length ? '~all' : '-all'}`.replace(/\s+/g, ' '), first = spf[0] ?? '', lookups = (first.match(/\b(include:|a\b(?!ll)|mx\b|ptr\b|exists:|redirect=)/gi) ?? []).length;
  checks.push(!spf.length ? { id: 'spf', grade: 'bad', note: 'spf_missing', record: '', fix: { type: 'TXT', name: domain, value: wanted } } : { id: 'spf', record: spf.join('\n'), ...(spf.length > 1 ? { grade: 'bad' as Grade, note: 'spf_many' } : /\+all|(?:^|\s)all\b/i.test(first) ? { grade: 'bad' as Grade, note: 'spf_open' } : lookups > 10 ? { grade: 'bad' as Grade, note: 'spf_long' } : /\?all/i.test(first) || !/[~-]all|redirect=/i.test(first) ? { grade: 'fair' as Grade, note: 'spf_soft' } : { grade: 'good' as Grade, note: 'spf_ok' }) });
  checks.push(key >= 0 ? { id: 'dkim', grade: 'good', note: 'dkim_ok', record: `${SELECTORS[key]}._domainkey` } : { id: 'dkim', grade: 'fair', note: 'dkim_unknown', record: '' });
  const p = /(?:^|;)\s*p=(\w+)/i.exec(dmarc)?.[1].toLowerCase() ?? '';
  checks.push(!dmarc ? { id: 'dmarc', grade: 'bad', note: 'dmarc_missing', record: '', fix: { type: 'TXT', name: `_dmarc.${domain}`, value: `v=DMARC1; p=${hosts.length ? 'none' : 'reject'}; rua=mailto:dmarc@${domain}` } } : p === 'none' || !p ? { id: 'dmarc', grade: 'fair', note: 'dmarc_none', record: dmarc, fix: { type: 'TXT', name: `_dmarc.${domain}`, value: dmarc.replace(/p=none/i, 'p=quarantine') } } : { id: 'dmarc', grade: 'good', note: 'dmarc_ok', record: dmarc });
  return { checks, provider };
}
