import type { APIRoute } from 'astro';
import { SITES } from '../../../sites/sites';
import { LANGS } from '../../../sites/tools';
import { useTranslation } from '../../../locales/dictionary';

export const prerender = true;
export const getStaticPaths = () => Object.keys(SITES).flatMap((tool) => LANGS.map((lang) => ({ params: { lang, tool } })));

/** Tools that take a link from the phone's share sheet once installed. */
const TAKES_LINKS = ['socialbolt'];

/** Each tool installs as an app of its own, with its name and icon. */
export const GET: APIRoute = ({ params }) => {
  const { lang, tool } = params as { lang: string; tool: string };
  const { dictionary } = useTranslation(lang as any, tool as any);
  const start = `/${lang}/${tool}/`;
  return new Response(
    JSON.stringify({
      id: `/${tool}/`,
      name: SITES[tool].name,
      short_name: SITES[tool].name,
      description: (dictionary as any)?.seo_description ?? '',
      lang,
      start_url: start,
      scope: start,
      display: 'standalone',
      background_color: '#000000',
      theme_color: '#000000',
      ...(TAKES_LINKS.includes(tool) ? { share_target: { action: start, method: 'GET', params: { title: 'title', text: 'text', url: 'url' } } } : {}),
      icons: [{ src: `/apps/${tool}.svg`, sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
    }),
    { headers: { 'Content-Type': 'application/manifest+json' } },
  );
};
