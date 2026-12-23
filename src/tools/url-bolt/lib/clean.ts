import { decodeDeep } from './codec';
import { parseUrl, serialize, type ParsedUrl } from './parse';
import { classify } from './tracking';

/** Pages that only exist to pass you on to another one, and the parameter that says where. */
const JUMPS: Array<[RegExp, RegExp, string[]]> = [
  [/(^|\.)google\.[a-z.]{2,6}$/, /^\/url$/, ['q', 'url']], [/^l[m]?\.(facebook|instagram|messenger|threads)\.(com|net)$/, /./, ['u']], [/(^|\.)youtube\.com$/, /^\/redirect$/, ['q']], [/\.safelinks\.protection\.outlook\.com$/, /./, ['url']], [/^out\.reddit\.com$/, /./, ['url']],
  [/^t\.umblr\.com$/, /./, ['z']], [/^steamcommunity\.com$/, /^\/linkfilter/, ['u', 'url']], [/(^|\.)vk\.(com|ru)$/, /^\/away/, ['to']], [/^slack-redir\.net$/, /./, ['url']], [/(^|\.)linkedin\.com$/, /^\/(safety\/go|redir\/redirect)/, ['url']], [/(^|\.)duckduckgo\.com$/, /^\/l\//, ['uddg']],
  [/^(disq\.us|exit\.sc|gate\.sc|href\.li|deref-mail\.com|deref-gmx\.net|deref-web\.de)$/, /./, ['url', 'redirectUrl']], [/(^|\.)tiktok\.com$/, /^\/link/, ['target']], [/(^|\.)pinterest\.[a-z.]+$/, /^\/offsite/, ['url']], [/^urldefense\.proofpoint\.com$/, /^\/v2/, ['u']], [/^(go\.redirectingat|go\.skimresources|click\.linksynergy)\.com$/, /./, ['url', 'murl']], [/^www\.awin1\.com$/, /./, ['ued', 'p']], [/^(www\.)?zhihu\.com$|^link\.zhihu\.com$/, /./, ['target']], [/^link\.(csdn\.net|juejin\.cn)$/, /./, ['target']],
];
interface Site { host: RegExp; path?: RegExp; /** Only these survive. */ keep?: string[]; /** These go as well. */ drop?: RegExp; fix?: (path: string) => string }
const AMAZON = /\/(?:dp|gp\/product|gp\/aw\/d|exec\/obidos\/ASIN)\/([A-Z0-9]{10})/i;
const SITES: Site[] = [
  { host: /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/, drop: /^(si|feature|pp|ab_channel|embeds_.*|source_ve_path|app|cbrd|ucbcb)$/ },
  { host: /(^|\.)amazon\.[a-z.]{2,6}$/, path: AMAZON, keep: ['th', 'psc'], fix: p => `/dp/${AMAZON.exec(p)![1]}` },
  { host: /(^|\.)amazon\.[a-z.]{2,6}$/, drop: /^(ref_?|tag|linkCode|linkId|pf_rd_.*|pd_rd_.*|qid|sr|sprefix|crid|dib|dib_tag|content-id|_encoding|ascsubtag|camp|creative)$/i, fix: p => p.replace(/\/ref=[^/]*$/, '') },
  { host: /(^|\.)aliexpress\.[a-z.]+$/, path: /\/item\/|\/i\//, keep: [] }, { host: /(^|\.)(temu|shein)\.com$/, path: /-(g|p)-\d+/, keep: [] },
  { host: /(^|\.)(twitter|x)\.com$/, drop: /^(s|t|cxt|ref_.*|twclid)$/ }, { host: /(^|\.)tiktok\.com$/, path: /\/(video|photo)\//, keep: [] }, { host: /(^|\.)instagram\.com$/, keep: ['img_index', 'hl'] }, { host: /(^|\.)threads\.(net|com)$/, keep: [] }, { host: /(^|\.)spotify\.com$/, drop: /^(si|context|nd|dl_branch|pi|utm.*)$/ },
  { host: /(^|\.)facebook\.com$/, drop: /^(__cft__.*|__tn__|__xts__.*|mibextid|rdid|share_url|sfnsn|paipv|eav|_rdr|_rdc|hc_.*|fref|pnref|ref|refid|refsrc|comment_tracking|notif_.*|locale2)$/ }, { host: /(^|\.)reddit\.com$/, drop: /^(share_id|rdt|ref|ref_source|\$.*|correlation_id|post_fullname|chainedPosts|\w*_from_\w*)$/ },
  { host: /(^|\.)ebay\.[a-z.]+$/, path: /\/itm\//, keep: ['var'], fix: p => p.replace(/\/itm\/[^/]+\/(\d+)/, '/itm/$1') }, { host: /(^|\.)linkedin\.com$/, drop: /^(trackingId|refId|lipi|lici|licu|trk.*|midToken|midSig|eBP|recommendedFlavor|rcm|originalSubdomain)$/ }, { host: /(^|\.)twitch\.tv$/, drop: /^(tt_.*|sr|referrer)$/ },
  { host: /(^|\.)google\.[a-z.]{2,6}$/, path: /^\/search/, keep: ['q', 'tbm', 'udm', 'tbs', 'hl', 'gl', 'lr', 'start', 'num', 'safe'] }, { host: /(^|\.)bing\.com$/, path: /\/search$/, keep: ['q', 'first', 'filters', 'setlang', 'cc'] }, { host: /(^|\.)(etsy|walmart|target|bestbuy|wish)\.com$/, path: /\/(listing|ip|p|site|product)\//, keep: ['variation0', 'variation1', 'skuId'] }, { host: /(^|\.)(mercadolibre|mercadolivre)\.[a-z.]+$/, drop: /^(tracking_id|reco_.*|c_.*|polycard_client|wid|sid|searchVariation|position|search_layout|type)$/ },
  { host: /(^|\.)(nytimes|washingtonpost|theguardian|medium|substack)\.com$/, drop: /^(smid|smtyp|partner|emc|te|nl|source|sk|r|triedRedirect|isFreemail|CMP|share|unlocked_article_code|publication_id|post_id)$/i }, { host: /(^|\.)(bilibili\.com|b23\.tv)$/, drop: /^(spm_id_from|vd_source|share_.*|buvid|from_spmid|is_story_h5|mid|plat_id|timestamp|unique_k|up_id|bbid|ts)$/ },
];
const SHORT = /^(bit\.ly|t\.co|tinyurl\.com|goo\.gl|ow\.ly|is\.gd|buff\.ly|cutt\.ly|rebrand\.ly|lnkd\.in|amzn\.to|a\.co|amzn\.eu|youtube\.app\.goo\.gl|maps\.app\.goo\.gl|vm\.tiktok\.com|vt\.tiktok\.com|fb\.me|s\.click\.aliexpress\.com|a\.aliexpress\.com|spotify\.link|pin\.it|redd\.it|shorturl\.at|t\.ly|rb\.gy|acortar\.link|n9\.cl|dub\.sh|b23\.tv)$/;

export interface Cleaned { from: string; to: string; model: ParsedUrl; removed: Array<{ key: string; value: string }>; jumps: string[]; short: boolean; changed: boolean }

function target(m: ParsedUrl): string | null {
  const host = m.host.replace(/^www\./, ''), full = m.host;
  if (/(^|\.)google\.[a-z.]{2,6}$/.test(full) && /^\/amp\//.test(m.path)) return (/^\/amp\/s\//.test(m.path) ? 'https://' : 'http://') + m.path.replace(/^\/amp\/(s\/)?/, '');
  if (/\.cdn\.ampproject\.org$/.test(full)) { const p = m.path.replace(/^\/[a-z]\//, ''); return (p.startsWith('s/') ? 'https://' : 'http://') + p.replace(/^s\//, ''); }
  if (full === 'urldefense.com') { const v3 = /\/v3\/__(.+?)__;/.exec(serialize(m)); return v3 ? v3[1].replace(/^(https?:\/)(?=[^/])/, '$1/') : null; }
  if (/(^|\.)bing\.com$/.test(full) && m.path.startsWith('/ck/')) { const u = m.params.find(p => p.key === 'u')?.value; if (u?.startsWith('a1')) try { return atob(u.slice(2).replace(/-/g, '+').replace(/_/g, '/')); } catch { return null; } }
  for (const [h, p, keys] of JUMPS) if ((h.test(full) || h.test(host)) && p.test(m.path || '/')) for (const k of keys) {
    let v = m.params.find(x => x.key === k)?.value; if (!v) continue; if (full === 'urldefense.proofpoint.com') v = v.replace(/-/g, '%').replace(/_/g, '/');
    v = /^https?:\/\//i.test(v) ? (/^https?:\/\/[^/?#]*%/i.test(v) ? decodeDeep(v).value : v) : decodeDeep(v).value; if (/^https?:\/\/[^\s/]+\.[^\s]+/i.test(v)) return v;
  }
  return null;
}

/** `keep` holds the names the person asked to leave in. */
export function clean(input: string, keep: ReadonlySet<string> = new Set()): Cleaned | null {
  let m = parseUrl(input); if (!m.valid || m.opaque || !m.host.includes('.')) return null;
  const jumps: string[] = [];
  for (let i = 0; i < 6; i++) { const next = target(m), n = next ? parseUrl(next) : null; if (!n?.valid) break; jumps.push(m.unicodeHost.replace(/^www\./, '')); m = n; }
  const sites = SITES.filter(s => s.host.test(m.host) && (!s.path || s.path.test(m.path))), site = sites[0], removed: Cleaned['removed'] = [];
  const params = m.params.filter(p => { const hit = classify(p.key), out = !keep.has(p.key) && p.rawKey !== '' && ((!!hit && !hit.aggressive) || (site?.keep ? !site.keep.includes(p.key) : !!site?.drop?.test(p.key))); if (out) removed.push({ key: p.key, value: p.value }); return !out && p.rawKey !== ''; });
  let fragment = m.fragment; if (!keep.has('#') && /^:~:text=|^(xtor|utm_|at_medium)/.test(fragment)) { removed.push({ key: '#', value: fragment }); fragment = ''; }
  const model = { ...m, params, fragment, path: site?.fix ? site.fix(m.path) : m.path }, to = serialize(model), from = input.trim();
  return { from, to, model, removed, jumps, short: SHORT.test(m.host), changed: to !== from && to !== `https://${from}` };
}

const FIND = /\b(?:https?:\/\/|www\.)[^\s<>"'`]+/gi;
/** The links inside a text, without the full stop or bracket that follows them. */
export function linksIn(text: string): string[] {
  const all = text.trim(); if (!all) return []; const found = [...all.matchAll(FIND)].map(m => { let u = m[0].replace(/[.,;:!?…]+$/, ''); while (/[)\]}]$/.test(u) && !/[([{]/.test(u)) u = u.slice(0, -1); return u; });
  return found.length ? found : /^\S+\.\S{2,}$/.test(all) ? [all] : [];
}
/** The same text with its links cleaned. */
export const cleanText = (text: string, keep?: ReadonlySet<string>) => [...new Set(linksIn(text))].sort((a, b) => b.length - a.length).reduce((s, u) => { const c = clean(u, keep); return c ? s.split(u).join(c.to) : s; }, text);
