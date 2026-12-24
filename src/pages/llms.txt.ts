import type { APIRoute } from 'astro';
import { APPS } from '../hub/apps';
import { CATEGORY_SLUGS, categoryPath } from '../lib/categories';
import { useTranslation } from '../locales/dictionary';
import { LANGS } from '../sites/tools';

export const prerender = true;

const BASE = 'https://olovetools.com';
const NAMES: Record<string, string> = {
  'video-audio': 'Video and audio', 'image-design': 'Images and design', 'document-pdf': 'Documents and PDF', developer: 'Developer tools', text: 'Text',
  'data-converters': 'Data and converters', 'security-privacy': 'Security and privacy', 'network-system': 'Network and system', productivity: 'Productivity', 'social-downloads': 'Social and downloads',
};

/** Guide for assistants that read the web. Written from the same texts as the pages, so it never falls behind. */
export const GET: APIRoute = () => {
  const topics = (Object.keys(CATEGORY_SLUGS) as (keyof typeof CATEGORY_SLUGS)[]).map(c => `- [${NAMES[CATEGORY_SLUGS[c]]}](${BASE}${categoryPath('en', c)})`);
  const tools = Object.values(APPS).sort((a, b) => a.name.localeCompare(b.name, 'en')).map(({ slug, name }) => {
    const { dictionary } = useTranslation('en', slug as Parameters<typeof useTranslation>[1]);
    return `- [${name}](${BASE}/en/${slug}/): ${String((dictionary as Record<string, unknown>).seo_description ?? '')}`;
  });
  return new Response(`# oLoveTools

> ${tools.length} free web tools in ${LANGS.length} languages (${LANGS.join(', ')}). No account and no watermark. Most of them work inside the browser and never upload the files. The Twitch, Kick, TikTok and X tools, the text to speech voices and the WHOIS lookups need to ask other services. The site shows Google AdSense ads.

Other languages: replace \`/en/\` with \`/es/\`, \`/fr/\`, \`/de/\`, \`/pt/\`, \`/ru/\` or \`/ja/\` in any address.

## Topics

${topics.join('\n')}

## Tools

${tools.join('\n')}
`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
