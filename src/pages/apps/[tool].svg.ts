import type { APIRoute } from 'astro';
import { SITES, siteIcon } from '../../sites/sites';
import { PALETTES } from '../../sites/palette';

export const prerender = true;
export const getStaticPaths = () => Object.keys(SITES).map((tool) => ({ params: { tool } }));

/** Icono de cada web, para la pantalla de inicio y el manifest. */
export const GET: APIRoute = ({ params }) => {
  const slug = params.tool as string;
  const [fill, ink] = PALETTES[SITES[slug].palette];
  return new Response(siteIcon(slug, fill, ink), { headers: { 'Content-Type': 'image/svg+xml' } });
};
