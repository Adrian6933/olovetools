import { MOCK_PROJECTS } from '../constants';
import { SITES } from '../sites/sites';
import { PALETTES } from '../sites/palette';

/** Lo que la portada necesita saber de cada herramienta. */
export interface App {
  slug: string;
  name: string;
  /** Interior del SVG, 24×24, con currentColor. */
  glyph: string;
  fill: string;
  ink: string;
  /** Icono blanco y negro: se invierte con el tema. */
  mono: boolean;
}

/** Clipy y Klipy conservan su página de siempre y no tienen ficha en sites.ts. */
const OWN: Record<string, { glyph: string; fill: string; ink: string }> = {
  clipy: {
    glyph: '<path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z"/><path d="m6.2 5.3 3.1 3.9"/><path d="m12.4 3.4 3.1 4"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
    fill: '#9146ff',
    ink: '#ffffff',
  },
  klipy: {
    glyph: '<path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z"/><path d="m6.2 5.3 3.1 3.9"/><path d="m12.4 3.4 3.1 4"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
    fill: '#53fc18',
    ink: '#041a00',
  },
};

export const APPS: Record<string, App> = Object.fromEntries(
  MOCK_PROJECTS.map(({ slug, name }) => {
    const site = SITES[slug];
    if (!site) return [slug, { slug, name, mono: false, ...OWN[slug] }];
    const [fill, ink] = PALETTES[site.palette];
    return [slug, { slug, name: site.name, glyph: site.glyph, fill, ink, mono: site.palette === 'mono' }];
  }),
);

/** Grupos de la portada, por lo que la persona quiere hacer. Dentro, lo más buscado primero. */
export const GROUPS = {
  video: ['clipy', 'klipy', 'twitchbolt', 'kickbolt', 'clip-flow', 'clip-editor', 'subtitles-bolt', 'socialbolt', 'gif-bolt', 'recordsnap', 'framesnap', 'framebolt', 'audiosnap', 'tts-bolt'],
  photo: ['compresssnap', 'formatflow', 'backgroundremover', 'cropsnap', 'cleansnap', 'exif-clear', 'watermark-snap', 'pastesnap', 'aspect-ratio', 'meme-bolt'],
  design: ['qr-bolt', 'lottie-viewer', 'colorsnap', 'hex-to-rgb', 'svg-optimizer', 'favicon-bolt', 'css-designer', 'codecard', 'drawsnap', 'whiteboard-flow'],
  text: ['pdf-flow', 'zip-flow', 'markdown-live', 'wordflow', 'list-mixer', 'graph-flow', 'lorem-flow', 'morse-flow'],
  code: ['html-sanitizer', 'json-flow', 'xml-json', 'sql-flow', 'regex-flow', 'diffsnap', 'base64-bolt', 'jwt-bolt', 'uuid-generator', 'hash-bolt', 'cron-flow', 'epoch-flow', 'binary-flow'],
  daily: ['qr-reader', 'entropy-bolt', 'unitflow', 'time-bolt', 'url-bolt', 'whois-bolt', 'device-test', 'key-doctor'],
} as const;

/** Con lo que arranca el dock hasta que hay herramientas propias. */
export const DOCK = ['clipy', 'compresssnap', 'pdf-flow', 'clip-editor', 'backgroundremover', 'qr-bolt', 'twitchbolt', 'formatflow', 'lottie-viewer', 'entropy-bolt'];
