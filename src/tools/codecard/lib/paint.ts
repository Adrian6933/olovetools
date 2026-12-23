import type { CodeFont, Mark, Paper, Scene } from '../types';
import type { Measure } from './layout';

const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2190-2193,U+2212,U+2215,U+FEFF,U+FFFD', MORE = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+1E00-1E9F,U+20A0-20AB,U+2113';
export const FILES: Record<CodeFont, Array<{ url: string; weight: string; range: string }>> = Object.fromEntries((['JetBrains Mono', 'Fira Code', 'Source Code Pro', 'IBM Plex Mono'] as const).map(f => { const id = f.toLowerCase().replace(/ /g, '-'); return [f, (f === 'IBM Plex Mono' ? ['400', '700'] : ['var']).flatMap(w => [['latin', LATIN], ['latin-ext', MORE]].map(([s, range]) => ({ url: `/fonts/${id}-${w}-${s}.woff2`, weight: w === 'var' ? '400 700' : w, range })))]; })) as Record<CodeFont, Array<{ url: string; weight: string; range: string }>>;
const known = new Map<CodeFont, Promise<unknown>>();
/** Its own name, so that a copy installed on the device never changes the drawing. */
export const family = (f: string): string => f === 'Inter' ? 'Inter, sans-serif' : `"cc ${f}", "${f}", ui-monospace, Menlo, Consolas, monospace`;
export function loadFont(f: CodeFont): Promise<unknown> { let p = known.get(f); if (!p) { for (const x of FILES[f]) document.fonts.add(new FontFace(`cc ${f}`, `url(${x.url}) format("woff2")`, { weight: x.weight, unicodeRange: x.range })); p = Promise.all([400, 700].map(w => document.fonts.load(`${w} 20px "cc ${f}"`, 'Aą'))).catch(() => undefined); known.set(f, p); } return p; }

let pen: CanvasRenderingContext2D | null = null;
export const measured: Measure = (s, font, weight = 400) => { pen ??= document.createElement('canvas').getContext('2d')!; pen.font = `${weight} 100px ${family(font)}`; return pen.measureText(s).width / 100; };

/** iPhones refuse a canvas over 16 million points. */
const room = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent)) ? 16e6 : 9e7;
export const scaleFor = (s: Scene, k: number): number => Math.min(k, Math.sqrt(room() / (s.w * s.h)), 16000 / Math.max(s.w, s.h));
/** Where the colours of a soft background sit: across, down and how far they reach. */
const SPOTS = [[0.08, 0.05, 0.95], [0.95, 0.2, 0.85], [0.6, 1.05, 0.9]] as const;
function paper(g: CanvasRenderingContext2D, p: Paper, w: number, h: number, photo?: CanvasImageSource | null): void {
  if (p.kind === 'none') return; const [c0 = '#111111', c1 = c0] = p.colors;
  if (p.kind === 'photo' && photo) { const iw = (photo as ImageBitmap).width, ih = (photo as ImageBitmap).height, k = Math.max(w / iw, h / ih); g.drawImage(photo, (w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k); return; }
  if (p.kind === 'mesh') { g.fillStyle = p.colors[3] ?? c0; g.fillRect(0, 0, w, h); const R = Math.max(w, h); SPOTS.forEach(([x, y, r], i) => { const c = p.colors[i] ?? c0, q = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * R); q.addColorStop(0, c); q.addColorStop(1, `${c}00`); g.fillStyle = q; g.fillRect(0, 0, w, h); }); return; }
  if (p.kind === 'linear') { const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; } else g.fillStyle = c0; g.fillRect(0, 0, w, h);
}
export function paint(g: CanvasRenderingContext2D, s: Scene, k: number, photo?: CanvasImageSource | null, behind?: string): void {
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, s.w, s.h); if (behind) { g.fillStyle = behind; g.fillRect(0, 0, s.w, s.h); } paper(g, s.paper, s.w, s.h, photo); g.lineCap = 'round'; g.lineJoin = 'round'; let font = '';
  for (const i of s.items) {
    g.globalAlpha = 'o' in i ? i.o ?? 1 : 1;
    if (i.k === 'text') { const f = `${i.italic ? 'italic ' : ''}${i.weight} ${i.size}px ${family(i.font)}`; if (f !== font) g.font = font = f; g.fillStyle = i.fill; g.textAlign = i.a === 'middle' ? 'center' : i.a === 'end' ? 'end' : 'start'; if (i.plain && i.font !== 'Inter' && i.s.length > 1 && /[^\w\s]{2}|www/.test(i.s)) { const w = g.measureText('0').width; [...i.s].forEach((c, n) => g.fillText(c, i.x + n * w, i.y)); } else g.fillText(i.s, i.x, i.y); }
    else if (i.k === 'dot') { g.beginPath(); g.arc(i.x, i.y, i.r, 0, Math.PI * 2); if (i.fill) { g.fillStyle = i.fill; g.fill(); } if (i.stroke) { g.strokeStyle = i.stroke; g.lineWidth = 1.5; g.stroke(); } }
    else if (i.k === 'line') { g.strokeStyle = i.stroke; g.lineWidth = i.sw; g.stroke(new Path2D(i.d)); }
    else {
      const shape = (dy = 0) => { g.beginPath(); if (i.r) g.roundRect(i.x, i.y + dy, i.w, i.h, i.top ? [i.r, i.r, 0, 0] : i.r); else g.rect(i.x, i.y + dy, i.w, i.h); };
      // The shadow is drawn only outside the window, so it does not darken one that lets the background through.
      if (i.shadow) { g.save(); g.globalAlpha = 1; g.beginPath(); g.rect(0, 0, s.w, s.h); g.roundRect(i.x, i.y, i.w, i.h, i.r); g.clip('evenodd'); g.shadowColor = `rgba(0,0,0,${i.shadow.a})`; g.shadowBlur = i.shadow.blur * k; g.shadowOffsetY = i.shadow.y * k; shape(); g.fillStyle = '#000'; g.fill(); g.restore(); }
      shape(); if (i.fill) { g.fillStyle = i.fill; g.fill(); } if (i.stroke) { g.strokeStyle = i.stroke; g.lineWidth = 1; g.stroke(); }
    }
  }
  g.globalAlpha = 1;
}

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!), n = (v: number) => Math.round(v * 100) / 100;
function svgPaper(p: Paper, w: number, h: number, photo?: string): string {
  if (p.kind === 'none') return ''; const [c0 = '#111111', c1 = c0] = p.colors, all = `width="${w}" height="${h}"`; if (p.kind === 'photo' && photo) return `<image href="${photo}" ${all} preserveAspectRatio="xMidYMid slice"/>`; if (p.kind === 'linear') return `<defs><linearGradient id="p" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${w}" y2="${h}"><stop stop-color="${c0}"/><stop offset="1" stop-color="${c1}"/></linearGradient></defs><rect ${all} fill="url(#p)"/>`;
  if (p.kind === 'mesh') return `<defs>${SPOTS.map(([x, y, r], i) => `<radialGradient id="p${i}" gradientUnits="userSpaceOnUse" cx="${n(x * w)}" cy="${n(y * h)}" r="${n(r * Math.max(w, h))}"><stop stop-color="${p.colors[i] ?? c0}"/><stop offset="1" stop-color="${p.colors[i] ?? c0}" stop-opacity="0"/></radialGradient>`).join('')}</defs><rect ${all} fill="${p.colors[3] ?? c0}"/>${SPOTS.map((_, i) => `<rect ${all} fill="url(#p${i})"/>`).join('')}`; return `<rect ${all} fill="${c0}"/>`;
}
const tag = (i: Mark, s: Scene): string => {
  const o = 'o' in i && i.o !== undefined && i.o < 1 ? ` opacity="${n(i.o)}"` : ''; if (i.k === 'text') return `<text x="${n(i.x)}" y="${n(i.y)}" font-size="${n(i.size)}" fill="${i.fill}"${i.font === 'Inter' ? ' font-family="Inter, sans-serif"' : ''}${i.weight !== 400 ? ` font-weight="${i.weight}"` : ''}${i.italic ? ' font-style="italic"' : ''}${i.a === 'middle' || i.a === 'end' ? ` text-anchor="${i.a}"` : ''}${i.plain && i.font !== 'Inter' ? ' style="font-variant-ligatures:none"' : ''}${o}>${esc(i.s)}</text>`;
  if (i.k === 'dot') return `<circle cx="${n(i.x)}" cy="${n(i.y)}" r="${n(i.r)}" fill="${i.fill ?? 'none'}"${i.stroke ? ` stroke="${i.stroke}" stroke-width="1.5"` : ''}/>`; if (i.k === 'line') return `<path d="${i.d}" fill="none" stroke="${i.stroke}" stroke-width="${i.sw}" stroke-linecap="round"/>`;
  const box = i.top ? `<path d="M${n(i.x)} ${n(i.y + i.h)}V${n(i.y + i.r)}a${n(i.r)} ${n(i.r)} 0 0 1 ${n(i.r)} ${n(-i.r)}H${n(i.x + i.w - i.r)}a${n(i.r)} ${n(i.r)} 0 0 1 ${n(i.r)} ${n(i.r)}V${n(i.y + i.h)}Z"` : `<rect x="${n(i.x)}" y="${n(i.y)}" width="${n(i.w)}" height="${n(i.h)}"${i.r ? ` rx="${n(i.r)}"` : ''}`;
  const shade = i.shadow ? `<defs><filter id="s" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${n(i.shadow.blur / 2)}"/></filter><mask id="m"><rect width="${s.w}" height="${s.h}" fill="#fff"/>${box} fill="#000"/></mask></defs><g mask="url(#m)"><rect x="${n(i.x)}" y="${n(i.y + i.shadow.y)}" width="${n(i.w)}" height="${n(i.h)}" rx="${n(i.r)}" opacity="${n(i.shadow.a)}" filter="url(#s)"/></g>` : ''; return `${shade}${box} fill="${i.fill ?? 'none'}"${i.stroke ? ` stroke="${i.stroke}"` : ''}${o}/>`;
};
export const toSvg = (s: Scene, o: { css?: string; photo?: string; name?: string } = {}): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s.w} ${s.h}" width="${s.w}" height="${s.h}" role="img" aria-label="${esc(o.name ?? '')}" font-family="${esc(`'cc ${s.font}', '${s.font}', monospace`)}" xml:space="preserve">${o.css ? `<style>${o.css}</style>` : ''}${svgPaper(s.paper, s.w, s.h, o.photo)}${s.items.map(i => tag(i, s)).join('')}</svg>`;
