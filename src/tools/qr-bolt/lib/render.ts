import { resolveEcc } from './qr';
import type { Design } from './design';

const S = 1000;
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** Text that reads on the frame: black or white, whichever contrasts more. */
const inkOn = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? '#000000' : '#ffffff';
};

export interface Rendered { svg: string; width: number; height: number; modules: number; version: number }

/** Draws the code and its frame as one standalone SVG: what you see is the file you get. */
export async function renderQr(data: string, d: Design, logo: string | null): Promise<Rendered> {
  const { default: QRCodeStyling } = await import('qr-code-styling');
  const corner = d.cornerColor || d.c1;
  const qr: any = new QRCodeStyling({
    type: 'svg', width: S, height: S, margin: 0, data,
    qrOptions: { errorCorrectionLevel: resolveEcc(d.ecc, !!logo, d.logoSize) },
    dotsOptions: {
      type: d.dot,
      color: d.c1,
      ...(d.gradient ? { gradient: { type: d.gradientType, rotation: (d.angle * Math.PI) / 180, colorStops: [{ offset: 0, color: d.c1 }, { offset: 1, color: d.c2 }] } } : {}),
    },
    backgroundOptions: { color: d.transparent ? 'transparent' : d.bg },
    cornersSquareOptions: { type: d.corner as any, color: corner },
    cornersDotOptions: { type: d.cornerDot as any, color: corner },
    ...(logo ? { image: logo, imageOptions: { hideBackgroundDots: d.clear, imageSize: d.logoSize, margin: d.logoMargin, crossOrigin: 'anonymous', saveAsBlob: true } } : {}),
  });
  const modules: number = qr._qr?.getModuleCount?.() ?? 21;
  // Quiet zone in real modules: the norm asks for 4, the library default is 0.
  qr.update({ margin: Math.round((S / (modules + d.quiet * 2)) * d.quiet) });
  const blob = (await qr.getRawData('svg')) as Blob;
  const inner = (await blob.text()).replace(/^[\s\S]*?<svg/, '<svg');
  const place = (x: number, y: number, s: number) => inner.replace(/<svg([^>]*)>/, (_, a: string) => `<svg${a.replace(/\s(width|height|x|y|viewBox)="[^"]*"/g, '')} x="${x}" y="${y}" width="${s}" height="${s}" viewBox="0 0 ${S} ${S}">`);

  let w = S, h = S, body: string;
  const text = esc(d.frameText.trim());
  const size = Math.min(104, (S * 0.82) / Math.max(4, d.frameText.trim().length * 0.56));
  const label = (y: number, fill: string) => `<text x="${S / 2}" y="${y}" text-anchor="middle" dominant-baseline="central" font-family="-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif" font-weight="700" font-size="${size.toFixed(1)}" fill="${fill}">${text}</text>`;
  const bg = d.transparent ? 'none' : d.bg;
  if (d.frame === 'label') {
    h = S + 170;
    body = `<rect width="${S}" height="${h}" rx="72" fill="${d.frameColor}"/><rect x="36" y="36" width="${S - 72}" height="${S - 72}" rx="44" fill="${d.transparent ? '#ffffff' : d.bg}"/>${place(56, 56, S - 112)}${label(S + 60, inkOn(d.frameColor))}`;
  } else if (d.frame === 'card') {
    h = S + 170;
    body = `<rect x="10" y="10" width="${S - 20}" height="${h - 20}" rx="72" fill="${bg}" stroke="${d.frameColor}" stroke-width="20"/>${place(50, 50, S - 100)}${label(S + 50, d.frameColor)}`;
  } else if (d.frame === 'bubble') {
    h = S + 210;
    body = `<rect width="${S}" height="160" rx="80" fill="${d.frameColor}"/><path d="M455 158h90l-45 44z" fill="${d.frameColor}"/>${label(82, inkOn(d.frameColor))}<rect y="210" width="${S}" height="${S}" rx="56" fill="${bg}"/>${place(0, 210, S)}`;
  } else {
    body = place(0, 0, S);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
  return { svg, width: w, height: h, modules, version: (modules - 17) / 4 };
}

/** Rasterises the SVG at `px` wide. JPEG has no transparency, so it gets white. */
export async function toRaster(r: Rendered, px: number, type: 'image/png' | 'image/jpeg' | 'image/webp'): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([r.svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = px;
    c.height = Math.round((px * r.height) / r.width);
    const ctx = c.getContext('2d')!;
    if (type === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height); }
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('encode'))), type, 0.95));
  } finally {
    URL.revokeObjectURL(url);
  }
}
