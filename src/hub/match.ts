/** Qué herramientas encajan con lo que alguien escribe, pega o suelta en la portada. */

export interface Entry {
  slug: string;
  name: string;
  /** Lo que hace, en una frase corta. */
  task: string;
  /** Más palabras por las que se busca. */
  words: string;
}

export interface Match {
  slug: string;
  /** Parámetros con los que la herramienta se abre ya cargada. */
  query?: string;
  /** Texto que se le entrega sin pasar por la dirección. */
  text?: string;
}

const plain = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const split = (s: string) => plain(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Cuánto se parecen dos palabras: igual, una empieza por la otra o comparten la raíz. */
function near(token: string, word: string): number {
  if (word === token) return 1;
  if (word.startsWith(token)) return 0.9;
  if (word.length > 3 && token.startsWith(word)) return 0.7;
  let n = 0;
  while (n < token.length && n < word.length && token[n] === word[n]) n++;
  return n > 4 && n >= token.length * 0.6 ? 0.6 : 0;
}
const best = (token: string, words: string[]) => words.reduce((m, w) => Math.max(m, near(token, w)), 0);

export function indexOf(entries: Entry[]) {
  const rows = entries.map((e) => ({ slug: e.slug, name: split(e.name), task: split(e.task), words: split(e.words), all: plain(`${e.name} ${e.task} ${e.words}`) }));
  return (query: string, limit = 8): string[] => {
    const q = plain(query).trim();
    if (!q) return [];
    const tokens = split(q);
    // Las palabras muy cortas («a», «de», «un») solo cuentan si no hay otra cosa.
    const useful = tokens.filter((t) => t.length > 2 || /[^\p{Script=Latin}\p{N}]/u.test(t));
    const asked = useful.length ? useful : tokens;
    const scored = rows.map((r) => {
      const each = asked.map((t) => Math.max(best(t, r.name) * 5, best(t, r.task) * 4, best(t, r.words) * 2, t.length > 1 && r.all.includes(t) ? 1.2 : 0));
      const hit = each.filter(Boolean).length;
      return { slug: r.slug, hit, score: each.reduce((a, b) => a + b, 0) + (r.all.includes(q) ? 2 : 0) };
    });
    const top = Math.max(0, ...scored.map((s) => s.hit));
    if (!top) return [];
    const ranked = scored.filter((s) => s.hit).sort((a, b) => b.hit - a.hit || b.score - a.score);
    // Si casi nada encaja del todo, se añade lo que encaja en parte.
    const whole = ranked.filter((s) => s.hit === top).length;
    return ranked.slice(0, Math.min(limit, Math.max(whole, 4))).map((s) => s.slug);
  };
}

const host = (u: URL) => u.hostname.replace(/^(www|m|clips|go)\./, '');
const asUrl = (s: string): URL | null => {
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    return /\.[a-z]{2,}$/i.test(u.hostname) ? u : null;
  } catch {
    return null;
  }
};
const open = (slug: string, params: Record<string, string>): Match => ({ slug, query: new URLSearchParams(params).toString() });

function link(raw: string, u: URL): Match[] {
  const h = host(u), path = u.pathname.split('/').filter(Boolean), pass = { text: raw };
  if (h === 'twitch.tv') {
    const clip = u.hostname.startsWith('clips.') ? path[0] : path[1] === 'clip' ? path[2] : undefined;
    if (clip) return [open('twitchbolt', { clip }), { slug: 'clip-editor' }, { slug: 'clipy' }];
    if (path[0] === 'videos' && path[1]) return [open('clip-flow', { v: path[1] }), { slug: 'clipy' }];
    if (path[0]) return [open('twitchbolt', { c: path[0] }), open('clip-flow', { c: path[0] }), { slug: 'clipy' }];
  }
  if (h === 'kick.com') {
    const clip = u.searchParams.get('clip') ?? path.find((p) => p.startsWith('clip_'));
    if (clip) return [open('kickbolt', { url: raw }), { slug: 'klipy' }];
    if (path[0]) return [open('kickbolt', { c: path[0] }), { slug: 'klipy' }];
  }
  if (/^(tiktok\.com|vm\.tiktok\.com|vt\.tiktok\.com|x\.com|twitter\.com)$/.test(h)) return [open('socialbolt', { url: raw }), { slug: 'url-bolt', ...pass }, { slug: 'qr-bolt', ...pass }];
  if (/\.(json|lottie)$/i.test(u.pathname)) return [open('lottie-viewer', { url: raw }), { slug: 'url-bolt', ...pass }];
  return [{ slug: 'url-bolt', ...pass }, { slug: 'qr-bolt', ...pass }, open('whois-bolt', { d: u.hostname.replace(/^www\./, '') })];
}

/** Lo que el propio texto deja claro: un enlace, un color, un token… Vacío si es una búsqueda normal. */
export function matchText(raw: string): Match[] {
  const s = raw.trim(), text = s;
  if (!s) return [];
  if (/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(s) || /^(?:rgb|hsl|oklch|oklab|lab|lch|hwb)a?\([^)]+\)$/i.test(s)) return [{ slug: 'hex-to-rgb', text }];
  if (/^[\da-f]{8}-?(?:[\da-f]{4}-?){3}[\da-f]{12}$/i.test(s)) return [{ slug: 'uuid-generator', text }];
  if (/^eyJ[\w-]+\.[\w-]+\.[\w-]*$/.test(s)) return [{ slug: 'jwt-bolt', text }];
  if (/^1\d{9}(?:\d{3}|\d{6}|\d{9})?$/.test(s)) return [open('epoch-flow', { t: s }), { slug: 'binary-flow' }];
  if (/^(?:[\d*/,-]+\s+){4}[\d*/,\-A-Za-z]+$/.test(s) && /[*/]/.test(s)) return [open('cron-flow', { e: s })];
  if (/^[.\-·−\s/|]{4,}$/.test(s)) return [open('morse-flow', { m: s })];
  if (/^\s*[[{][\s\S]*[\]}]\s*$/.test(s)) return [{ slug: 'json-flow', text }, { slug: 'xml-json', text }, { slug: 'codecard' }];
  if (/^\s*<(?:!doctype html|html|div|p|span|h\d|ul|table|section|a)\b[\s\S]*>\s*$/i.test(s)) return [{ slug: 'html-sanitizer', text }, { slug: 'codecard' }];
  if (/^\s*<[\s\S]+>\s*$/.test(s)) return [{ slug: 'xml-json', text }, { slug: 'codecard' }];
  if (/^\s*(?:select|insert into|update|delete from|create table|with)\b[\s\S]*\b(?:from|values|set|as|\()/i.test(s) && s.length > 14) return [{ slug: 'sql-flow', text }];
  if (/^[\d.,]+\s*(?:°\s*)?(?:km|cm|mm|mi|ft|in|kg|lb|lbs|oz|g|ml|l|gal|mph|km\/h|gb|mb|tb|kcal|kwh|hp|psi|bar|°?[cf])\b/i.test(s)) return [{ slug: 'unitflow', text }];
  if (!/\s/.test(s) && !s.includes('@')) {
    const u = asUrl(s);
    if (u && (/^https?:/i.test(s) || /^[\w-]+(?:\.[\w-]+)*\.[a-z]{2,24}(?:\/.*)?$/i.test(s)) && !/^\w+\.(?:pdf|jpe?g|png|gif|mp[34]|zip|docx?|xlsx?|json|svg|webp|heic)$/i.test(s)) return link(s, u);
  }
  return [];
}

const BY_KIND: Record<string, string[]> = {
  image: ['compresssnap', 'formatflow', 'backgroundremover', 'cropsnap', 'cleansnap', 'exif-clear', 'pastesnap', 'watermark-snap', 'colorsnap', 'pdf-flow', 'qr-reader', 'meme-bolt', 'aspect-ratio', 'favicon-bolt', 'drawsnap', 'whiteboard-flow', 'clip-editor', 'base64-bolt'],
  gif: ['gif-bolt', 'formatflow', 'clip-editor', 'base64-bolt'],
  svg: ['svg-optimizer', 'formatflow', 'favicon-bolt', 'base64-bolt'],
  video: ['clip-editor', 'subtitles-bolt', 'gif-bolt', 'framesnap', 'framebolt', 'clip-flow', 'aspect-ratio', 'watermark-snap', 'audiosnap', 'exif-clear'],
  audio: ['audiosnap', 'subtitles-bolt', 'clip-editor', 'exif-clear', 'base64-bolt'],
  pdf: ['pdf-flow', 'exif-clear', 'tts-bolt', 'qr-reader', 'base64-bolt'],
  subtitles: ['subtitles-bolt', 'tts-bolt'],
  archive: ['zip-flow'],
  json: ['json-flow', 'lottie-viewer', 'xml-json', 'graph-flow', 'codecard'],
  lottie: ['lottie-viewer'],
  xml: ['xml-json', 'codecard'],
  html: ['html-sanitizer', 'codecard', 'base64-bolt'],
  css: ['hex-to-rgb', 'codecard'],
  table: ['graph-flow', 'json-flow', 'markdown-live'],
  sheet: ['graph-flow', 'exif-clear', 'zip-flow'],
  text: ['markdown-live', 'tts-bolt', 'zip-flow'],
  office: ['markdown-live', 'tts-bolt', 'exif-clear', 'zip-flow'],
  code: ['codecard', 'zip-flow', 'base64-bolt'],
  other: ['zip-flow', 'base64-bolt'],
};
const EXT: Record<string, string> = Object.fromEntries(
  Object.entries({
    image: 'jpg jpeg jfif png webp avif heic heif bmp tif tiff ico',
    gif: 'gif', svg: 'svg', pdf: 'pdf', lottie: 'lottie tgs', css: 'css scss less', html: 'html htm',
    video: 'mp4 m4v mov webm mkv avi ts 3gp', audio: 'mp3 wav m4a aac ogg opus flac wma',
    subtitles: 'srt vtt ass ssa sbv lrc', archive: 'zip rar 7z tar gz tgz bz2 xz', json: 'json geojson jsonl ndjson har',
    xml: 'xml rss atom xsd xsl kml gpx plist', table: 'csv tsv', sheet: 'xlsx ods', text: 'txt md markdown log rtf', office: 'docx odt',
    code: 'js mjs jsx tsx vue svelte astro py rb php go rs java kt swift c h cpp hpp cs sql sh yml yaml toml',
  }).flatMap(([kind, list]) => list.split(' ').map((e) => [e, kind])),
);
/** Herramientas que reciben varios archivos de una vez. */
const MANY = new Set(['compresssnap', 'formatflow', 'backgroundremover', 'cropsnap', 'exif-clear', 'pastesnap', 'watermark-snap', 'pdf-flow', 'gif-bolt', 'svg-optimizer', 'clip-editor', 'subtitles-bolt', 'framebolt', 'xml-json', 'zip-flow', 'whiteboard-flow']);

const kindOf = (f: { name: string; type: string }): string => {
  const byExt = EXT[f.name.split('.').pop()?.toLowerCase() ?? ''];
  if (byExt) return byExt;
  const [group, sub] = f.type.split('/');
  if (sub === 'svg+xml') return 'svg';
  if (sub === 'gif' || sub === 'pdf') return sub;
  return group === 'image' || group === 'video' || group === 'audio' || group === 'text' ? group : 'other';
};

/** Herramientas que abren todos esos archivos, la más probable primero. */
export function matchFiles(files: ReadonlyArray<{ name: string; type: string }>): string[] {
  if (!files.length) return [];
  const lists = [...new Set(files.map(kindOf))].map((k) => BY_KIND[k]);
  const shared = lists[0].filter((s) => lists.every((l) => l.includes(s)) && (files.length === 1 || MANY.has(s)));
  return files.length > 1 && !shared.includes('zip-flow') ? [...shared, 'zip-flow'] : shared;
}
