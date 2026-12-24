import type { PaletteName } from './palette';
import type { DisplayFont } from './fonts';

/**
 * Identidad de cada web de herramienta. Todas viven en olovetools.com por SEO,
 * pero cada una tiene su logo, su color, su tipografía, su cabecera, su menú y
 * su forma de presentarse: aquí se decide todo eso; el componente de la
 * herramienta solo pinta la herramienta.
 */
export interface Site {
  name: string;
  /** Interior del SVG del logo, 24×24, con currentColor. */
  glyph: string;
  palette: PaletteName;
  font: DisplayFont;
  /** bar: barra completa · island: píldora flotante · corner: logo y controles sueltos · stack: logo centrado con el menú debajo · split: barra sin fondo con menú pegado al logo */
  header: 'bar' | 'island' | 'corner' | 'stack' | 'split';
  /** center: titular grande centrado · left: titular a la izquierda · band: titular y texto en dos columnas · compact: una línea, para herramientas que ocupan la pantalla */
  hero: 'center' | 'left' | 'band' | 'compact';
  ambient?: 'halo' | 'grid' | 'dots' | 'duo' | 'floor' | 'rings';
  /** Ancho máximo del contenido. */
  width?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  /** Declara las tipografías para escribir sobre imágenes (src/lib/studioFonts.ts). */
  studio?: boolean;
  /** Menú propio: [destino, clave del diccionario o `ui.xxx`]. */
  nav: Array<[href: string, label: string]>;
  /** Presentación de los bloques de debajo. */
  story?: { how?: 'row' | 'rail' | 'split'; features?: 'bento' | 'list' | 'columns' };
}

const HOW: [string, string] = ['#how', 'ui.how'];
const WHAT: [string, string] = ['#features', 'ui.features'];
const FAQ: [string, string] = ['#faq', 'ui.faq'];

export const SITES: Record<string, Site> = {
  'qr-bolt': {
    name: 'QRBolt', palette: 'mint', font: 'onest', header: 'island', hero: 'left', width: 'lg',
    glyph: '<path fill="currentColor" stroke="none" d="M3 3h8v8H3zm3 3v2h2V6zM13 3h8v8h-8zm3 3v2h2V6zM3 13h8v8H3zm3 3v2h2v-2z"/><path d="M14 14l3 3m4-4l-4 4m0 0v4"/>',
    nav: [['#one', 'oneTab'], ['#bulk', 'bulkTab'], HOW, FAQ],
    story: { how: 'split', features: 'list' },
  },
  'qr-reader': {
    name: 'QR Reader', palette: 'cyan', font: 'geist', header: 'corner', hero: 'center', width: 'md',
    glyph: '<path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3"/><path d="M6 12h12"/>',
    nav: [HOW, FAQ],
    story: { how: 'rail', features: 'columns' },
  },
  'aspect-ratio': {
    name: 'Aspect Ratio', palette: 'lime', font: 'geist', header: 'split', hero: 'band', ambient: 'grid', width: 'lg',
    glyph: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M2.5 18L21.5 6"/>',
    nav: [['#calc', 'tabCalc'], ['#image', 'tabImage'], ['#sizes', 'tabSizes'], FAQ],
    story: { how: 'row', features: 'columns' },
  },
  'lottie-viewer': {
    name: 'Lottie Viewer', palette: 'teal', font: 'sora', header: 'bar', hero: 'compact', width: 'xl',
    glyph: '<path d="M4 20C12 20 12 4 20 4"/><circle cx="4" cy="20" r="1.6" fill="currentColor"/><circle cx="20" cy="4" r="1.6" fill="currentColor"/>',
    nav: [HOW, FAQ],
    story: { how: 'row', features: 'bento' },
  },
  'html-sanitizer': {
    name: 'HTML Sanitizer', palette: 'green', font: 'jetbrains', header: 'bar', hero: 'compact', width: 'xl',
    glyph: '<path d="M8 6l-6 6 6 6M16 6l6 6-6 6"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'rail', features: 'list' },
  },
  'drawsnap': {
    name: 'DrawSnap', palette: 'coral', font: 'bricolage', header: 'corner', hero: 'compact', width: 'full',
    glyph: '<path d="M3 17c3-9 6-9 6-3s4 5 5-1 3-9 7-9"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'split', features: 'bento' },
  },
  'uuid-generator': {
    name: 'UUID Generator', palette: 'indigo', font: 'jetbrains', header: 'split', hero: 'left', width: 'lg',
    glyph: '<path d="M4 7h4M11 7h9M4 12h9M16 12h4M4 17h2M9 17h11"/>',
    nav: [['#generate', 'tabGenerate'], ['#inspect', 'tabInspect'], ['#code', 'tabCode'], FAQ],
    story: { how: 'rail', features: 'columns' },
  },
  'lorem-flow': {
    name: 'LoremFlow', palette: 'orange', font: 'newsreader', header: 'stack', hero: 'center', width: 'md',
    glyph: '<path d="M5 5v14M5 19h6M14 9h6M14 14h6M14 19h6"/>',
    nav: [['#text', 'tabText'], ['#data', 'tabData'], FAQ],
    story: { how: 'rail', features: 'columns' },
  },
  'base64-bolt': {
    name: 'Base64Bolt', palette: 'blue', font: 'jetbrains', header: 'bar', hero: 'compact', width: 'xl',
    glyph: '<path d="M7 4L4 12l3 8M17 4l3 8-3 8"/><path d="M10 15h4"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'row', features: 'list' },
  },
  'recordsnap': {
    name: 'RecordSnap', palette: 'red', font: 'sora', header: 'island', hero: 'center', ambient: 'rings', width: 'lg',
    glyph: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5" fill="currentColor" stroke="none"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'split', features: 'bento' },
  },
  'hex-to-rgb': {
    name: 'Hex to RGB', palette: 'mono', font: 'geist', header: 'corner', hero: 'band', width: 'lg',
    glyph: '<path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z"/><path d="M12 12v9.5M12 12l8.2-4.75M12 12L3.8 7.25"/>',
    nav: [['#color', 'tabColor'], ['#shades', 'tabShades'], ['#contrast', 'tabContrast'], ['#image', 'tabImage'], ['#css', 'tabCss']],
    story: { how: 'row', features: 'columns' },
  },
  'framesnap': {
    name: 'FrameSnap', palette: 'orange', font: 'sora', header: 'bar', hero: 'left', width: 'xl',
    glyph: '<path d="M3 7V4h3M18 4h3v3M21 17v3h-3M6 20H3v-3"/><path d="M10 8.5v7l5.5-3.5z" fill="currentColor"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'split', features: 'bento' },
  },
  'audiosnap': {
    name: 'AudioSnap', palette: 'pink', font: 'sora', header: 'island', hero: 'center', ambient: 'floor', width: 'lg',
    glyph: '<path d="M3 10v4M7.5 6v12M12 3v18M16.5 7v10M21 10v4"/>',
    nav: [['#file', 'tabFile'], ['#record', 'tabRecord'], HOW, FAQ],
    story: { how: 'split', features: 'columns' },
  },
  'pastesnap': {
    name: 'PasteSnap', palette: 'sky', font: 'onest', header: 'corner', hero: 'center', width: 'md',
    glyph: '<rect x="4" y="5" width="16" height="16" rx="3"/><path d="M9 5V3.5h6V5M8 17l3-4 2.2 2.6L15 13.5l2 3.5"/>',
    nav: [HOW, FAQ],
    story: { how: 'rail', features: 'columns' },
  },
  'exif-clear': {
    name: 'EXIF Cleaner', palette: 'green', font: 'onest', header: 'bar', hero: 'center', width: 'lg',
    glyph: '<path d="M12 21s-7-6-7-11.5a7 7 0 0 1 14 0C19 15 12 21 12 21z"/><path d="M4 4l16 16"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'split', features: 'columns' },
  },
  'backgroundremover': {
    name: 'Background Remover', palette: 'violet', font: 'bricolage', header: 'bar', hero: 'center', ambient: 'duo', width: 'lg',
    glyph: '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 21c.6-4.6 3.6-7 7.5-7s6.9 2.4 7.5 7" stroke-dasharray="2.5 3"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'split', features: 'bento' },
  },
  'compresssnap': {
    name: 'CompressSnap', palette: 'blue', font: 'geist', header: 'bar', hero: 'center', width: 'lg',
    glyph: '<path d="M4 4l6 6M10 5v5H5M20 20l-6-6M14 19v-5h5"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'split', features: 'columns' },
  },
  'cropsnap': {
    name: 'CropSnap', palette: 'coral', font: 'geist', header: 'split', hero: 'compact', width: 'xl',
    glyph: '<path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'row', features: 'bento' },
  },
  'colorsnap': {
    name: 'ColorSnap', palette: 'magenta', font: 'bricolage', header: 'corner', hero: 'center', width: 'xl',
    glyph: '<circle cx="9" cy="9" r="6"/><circle cx="15" cy="9" r="6"/><circle cx="12" cy="14.5" r="6"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'rail', features: 'columns' },
  },
  'cleansnap': {
    name: 'CleanSnap', palette: 'mint', font: 'onest', header: 'island', hero: 'center', width: 'lg',
    glyph: '<path d="M7 21h13M5 13l6-6 7 7-6 6H9l-4-4a2 2 0 0 1 0-3z"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'split', features: 'columns' },
  },
  'watermark-snap': {
    name: 'WatermarkSnap', palette: 'yellow', font: 'bricolage', header: 'split', hero: 'compact', width: 'xl',
    studio: true, glyph: '<circle cx="12" cy="12" r="9"/><path d="M15 9.500a4 4 0 1 0 0 5"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'row', features: 'list' },
  },
  'gif-bolt': {
    name: 'GIFBolt', palette: 'magenta', font: 'unbounded', header: 'bar', hero: 'left', width: 'xl',
    studio: true, glyph: '<path d="M4 12a8 8 0 0 1 13.7-5.600L20 8.500M20 4v4.500h-4.500M20 12a8 8 0 0 1-13.7 5.600L4 15.500M4 20v-4.500h4.5"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'split', features: 'bento' },
  },
  'meme-bolt': {
    name: 'MemeBolt', palette: 'yellow', font: 'fredoka', header: 'corner', hero: 'compact', width: 'xl',
    studio: true, glyph: '<circle cx="12" cy="12" r="9.5"/><path d="M7 13.500c1 3 3 4.5 5 4.500s4-1.5 5-4.500z" fill="currentColor"/><path d="M7.5 9.500h2M14.5 9.500h2"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'row', features: 'bento' },
  },
  'favicon-bolt': {
    name: 'FaviconBolt', palette: 'sky', font: 'geist', header: 'bar', hero: 'left', width: 'xl',
    studio: true, glyph: '<rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M2.5 9.500h19"/><rect x="5.5" y="6" width="2" height="2" fill="currentColor" stroke="none"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'row', features: 'list' },
  },
  'svg-optimizer': {
    name: 'SVG Optimizer', palette: 'orange', font: 'jetbrains', header: 'split', hero: 'compact', width: 'xl',
    glyph: '<path d="M5 19C5 11 11 5 19 5"/><rect x="2.5" y="16.5" width="5" height="5" rx="1"/><rect x="16.5" y="2.5" width="5" height="5" rx="1"/>',
    nav: [HOW, FAQ],
    story: { how: 'row', features: 'list' },
  },
  'pdf-flow': {
    name: 'PDFFlow', palette: 'red', font: 'newsreader', header: 'bar', hero: 'center', width: 'xl',
    glyph: '<path d="M6 2.500h8l5 5v14H6z"/><path d="M14 2.500v5h5"/><path d="M9.5 13h6M9.5 17h4"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'split', features: 'bento' },
  },
  'zip-flow': {
    name: 'ZipFlow', palette: 'yellow', font: 'onest', header: 'island', hero: 'center', width: 'lg',
    glyph: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 3v2M12 8v1.500M12 12.500v5"/>',
    nav: [['#zip','navZip'], ['#open','navOpen'], WHAT, FAQ],
    story: { how: 'rail', features: 'columns' },
  },
  'json-flow': {
    name: 'JSONFlow', palette: 'green', font: 'jetbrains', header: 'bar', hero: 'compact', width: 'full',
    glyph: '<path d="M9 3H8a3 3 0 0 0-3 3v3a3 3 0 0 1-2 3 3 3 0 0 1 2 3v3a3 3 0 0 0 3 3h1M15 3h1a3 3 0 0 1 3 3v3a3 3 0 0 0 2 3 3 3 0 0 0-2 3v3a3 3 0 0 1-3 3h-1"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'row', features: 'list' },
  },
  'xml-json': {
    name: 'XML to JSON', palette: 'coral', font: 'jetbrains', header: 'split', hero: 'compact', width: 'full',
    glyph: '<path d="M7 5L2 10l5 5M17 9l5 5-5 5M14 4l-4 16"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'row', features: 'list' },
  },
  'regex-flow': {
    name: 'RegexFlow', palette: 'magenta', font: 'jetbrains', header: 'bar', hero: 'compact', width: 'xl',
    glyph: '<path d="M14 3v10M9.7 5.500l8.6 5M18.3 5.500l-8.6 5"/><rect x="4" y="16" width="4.5" height="4.5" rx="1" fill="currentColor" stroke="none"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'rail', features: 'list' },
  },
  'sql-flow': {
    name: 'SQLFlow', palette: 'teal', font: 'jetbrains', header: 'bar', hero: 'compact', width: 'full',
    glyph: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.500v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    nav: [['#format','navTidy'], ['#table','navTable'], FAQ],
    story: { how: 'row', features: 'list' },
  },
  'jwt-bolt': {
    name: 'JWTBolt', palette: 'violet', font: 'jetbrains', header: 'split', hero: 'compact', width: 'xl',
    glyph: '<circle cx="4.5" cy="12" r="2.5" fill="currentColor" stroke="none"/><path d="M10 12h4"/><circle cx="19.5" cy="12" r="2.5"/>',
    nav: [['#read','navRead'], ['#create','navCreate'], FAQ],
    story: { how: 'row', features: 'list' },
  },
  'hash-bolt': {
    name: 'HashBolt', palette: 'sky', font: 'jetbrains', header: 'split', hero: 'left', width: 'lg',
    glyph: '<path d="M9.5 3L7 21M17 3l-2.5 18M4 9h17M3 15h17"/>',
    nav: [['#hash','navHash'], ['#password','navPass'], FAQ],
    story: { how: 'rail', features: 'columns' },
  },
  'url-bolt': {
    name: 'URLBolt', palette: 'mint', font: 'onest', header: 'bar', hero: 'center', width: 'md',
    glyph: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.500M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.5-1.5"/>',
    nav: [['#clean','navClean'], ['#campaign','navCampaign'], ['#encode','navEncode'], FAQ],
    story: { how: 'row', features: 'list' },
  },
  'cron-flow': {
    name: 'CronFlow', palette: 'cyan', font: 'jetbrains', header: 'corner', hero: 'center', width: 'lg',
    glyph: '<circle cx="12" cy="12" r="9.5"/><path d="M12 6.500V12l3.5 3.5"/>',
    nav: [['#create','navCreate'], ['#read','navRead'], FAQ],
    story: { how: 'row', features: 'columns' },
  },
  'epoch-flow': {
    name: 'EpochFlow', palette: 'orange', font: 'jetbrains', header: 'corner', hero: 'center', width: 'lg',
    glyph: '<path d="M6 3h12M6 21h12M7 3c0 6 10 6 10 18M17 3c0 6-10 6-10 18"/>',
    nav: [['#convert','navConvert'], ['#text','navText'], ['#between','navBetween'], FAQ],
    story: { how: 'rail', features: 'columns' },
  },
  'time-bolt': {
    name: 'TimeBolt', palette: 'indigo', font: 'geist', header: 'bar', hero: 'left', width: 'xl',
    glyph: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.500c3.5 3 3.5 16 0 19M12 2.500c-3.5 3-3.5 16 0 19"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'split', features: 'columns' },
  },
  'binary-flow': {
    name: 'BinaryFlow', palette: 'lime', font: 'jetbrains', header: 'split', hero: 'center', ambient: 'dots', width: 'md',
    glyph: '<rect x="3.5" y="4" width="6" height="16" rx="3"/><path d="M15 6l3-2v16M14.5 20h7"/>',
    nav: [['#numbers','navNumbers'], ['#text','navText'], ['#sums','navSums'], ['#decimals','navDecimals'], ['#practice','navPractice'], FAQ],
    story: { how: 'rail', features: 'columns' },
  },
  'morse-flow': {
    name: 'MorseFlow', palette: 'yellow', font: 'jetbrains', header: 'corner', hero: 'center', width: 'lg',
    glyph: '<circle cx="4.5" cy="12" r="2" fill="currentColor" stroke="none"/><path d="M10 12h10" stroke-width="4"/>',
    nav: [['#translate','navTranslate'], ['#learn','navLearn'], ['#listen','navListen'], ['#draw','navDraw'], FAQ],
    story: { how: 'row', features: 'columns' },
  },
  'unitflow': {
    name: 'UnitFlow', palette: 'teal', font: 'geist', header: 'bar', hero: 'center', width: 'lg',
    glyph: '<rect x="2" y="7" width="20" height="10" rx="2"/><path d="M6 7v4M10 7v5M14 7v4M18 7v5"/>',
    nav: [['#convert','navConvert'], ['#kitchen','navKitchen'], ['#sizes','navSizes'], FAQ],
    story: { how: 'row', features: 'columns' },
  },
  'entropy-bolt': {
    name: 'EntropyBolt', palette: 'green', font: 'geist', header: 'corner', hero: 'center', width: 'md',
    glyph: '<rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M9 15.500h.01M12 15.500h.01M15 15.500h.01"/>',
    nav: [['#create','navMake'], ['#check','navCheck'], FAQ],
    story: { how: 'split', features: 'columns' },
  },
  'key-doctor': {
    name: 'Key Doctor', palette: 'coral', font: 'geist', header: 'split', hero: 'center', width: 'xl',
    glyph: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 16l4-9 4 9M9.5 13h5"/>',
    nav: [['#test','navTest'], ['#codes','navCodes'], FAQ],
    story: { how: 'rail', features: 'columns' },
  },
  'markdown-live': {
    name: 'MarkdownLive', palette: 'violet', font: 'newsreader', header: 'stack', hero: 'compact', width: 'full',
    glyph: '<path d="M3 18V6l5 6 5-6v12M18.5 6v11M15.5 14l3 3.5 3-3.5"/>',
    nav: [['#write','navWrite'], ['#table','navTable'], ['#cheat','navCheat'], FAQ],
    story: { how: 'rail', features: 'list' },
  },
  'diffsnap': {
    name: 'DiffSnap', palette: 'green', font: 'geist', header: 'bar', hero: 'compact', width: 'full',
    glyph: '<path d="M7 4v10M2 9h10M12 19h10"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'row', features: 'list' },
  },
  'wordflow': {
    name: 'WordFlow', palette: 'blue', font: 'newsreader', header: 'bar', hero: 'compact', width: 'lg',
    glyph: '<path d="M3 6l3.5 12L10 8l3.5 10L17 6M20.5 6v12"/>',
    nav: [['#count','navCount'], ['#improve','navImprove'], ['#change','navChange'], ['#words','navWords'], FAQ],
    story: { how: 'rail', features: 'columns' },
  },
  'list-mixer': {
    name: 'List Mixer', palette: 'sky', font: 'bricolage', header: 'bar', hero: 'center', width: 'lg',
    glyph: '<path d="M3 6h9M3 12h6M3 18h9M17 4v16M13.5 16.500L17 20l3.5-3.5"/>',
    nav: [['#tidy','navTidy'], ['#wheel','navWheel'], ['#teams','navTeams'], ['#compare','navCompare'], FAQ],
    story: { how: 'row', features: 'columns' },
  },
  'codecard': {
    name: 'CodeCard', palette: 'indigo', font: 'sora', header: 'corner', hero: 'compact', width: 'lg',
    studio: true, glyph: '<rect x="2.5" y="4" width="19" height="16" rx="4"/><path d="M9 9.500L6.5 12 9 14.500M15 9.500l2.5 2.5-2.5 2.5"/>',
    nav: [WHAT, FAQ],
    story: { how: 'row', features: 'bento' },
  },
  'css-designer': {
    name: 'CSS Designer', palette: 'violet', font: 'geist', header: 'bar', hero: 'compact', width: 'xl',
    glyph: '<circle cx="9.5" cy="14.5" r="6.5"/><rect x="11" y="3" width="10.5" height="10.5" rx="3"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'row', features: 'bento' },
  },
  'graph-flow': {
    name: 'GraphFlow', palette: 'blue', font: 'geist', header: 'bar', hero: 'compact', width: 'xl',
    glyph: '<path d="M3 21h18"/><path d="M6 17v-5M11 17V7M16 17v-3M20.5 17V4" stroke-width="3"/>',
    nav: [WHAT, FAQ],
    story: { how: 'row', features: 'columns' },
  },
  'whiteboard-flow': {
    name: 'WhiteboardFlow', palette: 'yellow', font: 'bricolage', header: 'corner', hero: 'compact', width: 'full',
    glyph: '<rect x="3" y="4" width="8" height="8" rx="1.5"/><rect x="13" y="12" width="8" height="8" rx="1.5"/><path d="M13 6h4a2 2 0 0 1 2 2v1"/>',
    nav: [HOW, WHAT, FAQ],
    studio: true,
    story: { how: 'row', features: 'bento' },
  },
  'device-test': {
    name: 'Device Test', palette: 'cyan', font: 'geist', header: 'island', hero: 'center', width: 'lg',
    glyph: '<circle cx="12" cy="9.5" r="7"/><circle cx="12" cy="9.5" r="2.5"/><path d="M8 21h8"/>',
    nav: [['#camera','navCamera'], ['#mic','navMic'], ['#screen','navScreen'], ['#gamepad','navPad'], WHAT, FAQ],
    story: { how: 'row', features: 'columns' },
  },
  'tts-bolt': {
    name: 'TTSBolt', palette: 'coral', font: 'sora', header: 'stack', hero: 'center', width: 'md', studio: true,
    glyph: '<path d="M3 9.500v5h4l5 4.500V5L7 9.500zM16 9a4.5 4.5 0 0 1 0 6M18.5 6a9 9 0 0 1 0 12"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'split', features: 'columns' },
  },
  'subtitles-bolt': {
    name: 'SubtitlesBolt', palette: 'yellow', font: 'onest', header: 'bar', hero: 'compact', width: 'full', studio: true,
    glyph: '<rect x="2.5" y="4.5" width="19" height="15" rx="3"/><path d="M6.5 15.500h5M14 15.500h3.500M6.5 11.500h2M11 11.500h6.5"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'row', features: 'list' },
  },
  'whois-bolt': {
    name: 'WhoisBolt', palette: 'teal', font: 'sora', header: 'island', hero: 'center', width: 'md',
    glyph: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="M16 16l5.5 5.500M10.5 7v4M10.5 14h.01"/>',
    nav: [['#domain','navDomain'], ['#free','navFree'], ['#mail','navMail'], ['#spread','navSpread'], FAQ],
    story: { how: 'split', features: 'columns' },
  },
  'socialbolt': {
    name: 'SocialBolt', palette: 'pink', font: 'sora', header: 'island', hero: 'center', width: 'md',
    studio: true, glyph: '<path d="M12 3v12M6.5 10l5.5 5.500L17.5 10M4 21h16"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'split', features: 'list' },
  },
  'formatflow': {
    name: 'FormatFlow', palette: 'sky', font: 'sora', header: 'bar', hero: 'center', width: 'lg',
    glyph: '<path d="M4 9h13l-4-4M20 15H7l4 4"/>',
    nav: [HOW, FAQ],
    story: { how: 'row', features: 'columns' },
  },
  'clip-editor': {
    name: 'Clip Editor', palette: 'orange', font: 'bricolage', header: 'split', hero: 'compact', width: 'full', studio: true,
    glyph: '<rect x="2.500" y="8" width="8" height="8" rx="2"/><rect x="13.500" y="8" width="8" height="8" rx="2"/><path d="M12 3.500v17"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'split', features: 'bento' },
  },
  'framebolt': {
    name: 'FrameBolt', palette: 'cyan', font: 'sora', header: 'split', hero: 'compact', width: 'xl',
    glyph: '<rect x="2.5" y="7" width="13" height="13" rx="2"/><path d="M6 4h11a2 2 0 0 1 2 2v11M21.5 3v0"/>',
    nav: [['#pull','navPull'], ['#join','navJoin'], HOW, WHAT, FAQ],
    story: { how: 'row', features: 'bento' },
  },
  'clip-flow': {
    name: 'ClipFlow', palette: 'violet', font: 'geist', header: 'bar', hero: 'center', width: 'full',
    glyph: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.5 15.500M14 14l6 6M8.5 8.500L12 12"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'split', features: 'bento' },
  },
  'twitchbolt': {
    name: 'TwitchBolt', palette: 'violet', font: 'onest', header: 'island', hero: 'center', width: 'xl', studio: true,
    glyph: '<path d="M4 5.500A2.500 2.500 0 0 1 6.500 3h11A2.500 2.500 0 0 1 20 5.500V13l-4 4h-3.500L9 20v-3H4z"/><path d="M12 6.500v6m-2.500-2.300l2.500 2.500 2.500-2.500"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'row', features: 'columns' },
  },
  'kickbolt': {
    name: 'KickBolt', palette: 'green', font: 'unbounded', header: 'corner', hero: 'left', width: 'xl', studio: true,
    glyph: '<path d="M5 4v16M5 12h4l6-8h5M9 12l6 8h5"/>',
    nav: [HOW, WHAT, FAQ],
    story: { how: 'rail', features: 'bento' },
  },
};

export function getSite(slug: string): Site | undefined {
  return SITES[slug];
}

/** Herramientas ya rehechas: usan el armazón nuevo. Las demás siguen en src/legacy. */
export const READY = new Set<string>([
  'qr-bolt', 'qr-reader', 'aspect-ratio', 'lottie-viewer', 'html-sanitizer', 'drawsnap', 'uuid-generator', 'lorem-flow', 'base64-bolt', 'recordsnap', 'hex-to-rgb', 'framesnap', 'audiosnap', 'pastesnap', 'exif-clear', 'backgroundremover', 'compresssnap', 'cropsnap', 'formatflow', 'watermark-snap', 'favicon-bolt', 'colorsnap', 'cleansnap', 'meme-bolt', 'gif-bolt', 'svg-optimizer', 'json-flow', 'xml-json', 'jwt-bolt', 'regex-flow', 'diffsnap', 'sql-flow', 'hash-bolt', 'entropy-bolt', 'key-doctor', 'time-bolt', 'epoch-flow', 'cron-flow', 'unitflow', 'url-bolt', 'morse-flow', 'list-mixer', 'whois-bolt', 'wordflow', 'binary-flow', 'markdown-live', 'zip-flow', 'pdf-flow', 'graph-flow', 'codecard', 'css-designer', 'tts-bolt', 'subtitles-bolt', 'device-test', 'framebolt', 'socialbolt', 'clip-flow', 'whiteboard-flow', 'twitchbolt', 'kickbolt', 'clip-editor']);

/** Icono de la web (favicon, app instalada, tarjeta de la portada): el logo sobre su color. */
export function siteIcon(slug: string, fill: string, ink: string): string {
  const s = SITES[slug];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="11" fill="${fill}"/><g transform="translate(11 11) scale(1.083)" color="${ink}" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${s?.glyph.replace(/currentColor/g, ink) ?? ''}</g></svg>`;
}
