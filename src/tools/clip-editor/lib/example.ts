import { PIECE, TITLE, newId, type Film, type Join } from './model';

type Scene = (c: CanvasRenderingContext2D, W: number, H: number) => void;
const sky = (c: CanvasRenderingContext2D, H: number, W: number, ...stops: string[]) => { const g = c.createLinearGradient(0, 0, 0, H); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); c.fillStyle = g; c.fillRect(0, 0, W, H); };
const ridge = (c: CanvasRenderingContext2D, W: number, H: number, base: number, high: number, seed: number, ink: string) => {
  c.fillStyle = ink;
  c.beginPath();
  c.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) c.lineTo(x, H * (base - high * (0.5 + 0.28 * Math.sin(x / 190 + seed) + 0.16 * Math.sin(x / 71 + seed * 2.3) + 0.06 * Math.sin(x / 23 + seed * 5))));
  c.lineTo(W, H);
  c.fill();
};
const disc = (c: CanvasRenderingContext2D, x: number, y: number, r: number, ink: string) => { c.fillStyle = ink; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };

const SCENES: Scene[] = [
  (c, W, H) => { sky(c, H, W, '#2b1d52', '#b0406f', '#ff9a56', '#ffd27a'); disc(c, W * 0.64, H * 0.56, H * 0.1, '#fff0c2'); ridge(c, W, H, 0.78, 0.3, 1, '#7a2f5c'); ridge(c, W, H, 0.9, 0.26, 4, '#451c45'); ridge(c, W, H, 1.02, 0.24, 8, '#1f0f2a'); },
  (c, W, H) => { sky(c, H, W, '#7fd4f5', '#d8f3ff', '#d8f3ff'); disc(c, W * 0.24, H * 0.2, H * 0.07, '#fff8d8'); ['#3aa5cf', '#2489bb', '#156d9f', '#0c507d'].forEach((ink, i) => ridge(c, W, H, 0.66 + i * 0.12, 0.05, i * 2.1, ink)); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(W * 0.62, H * 0.36); c.lineTo(W * 0.62, H * 0.6); c.lineTo(W * 0.72, H * 0.6); c.fill(); c.fillStyle = '#c8553d'; c.beginPath(); c.moveTo(W * 0.56, H * 0.62); c.lineTo(W * 0.74, H * 0.62); c.lineTo(W * 0.7, H * 0.68); c.lineTo(W * 0.59, H * 0.68); c.fill(); },
  (c, W, H) => { sky(c, H, W, '#050b24', '#122450', '#2c4a80'); for (let i = 0; i < 160; i++) disc(c, (i * 379) % W, ((i * 211) % (H * 0.6)), 1 + (i % 3) * 0.8, `rgba(255,255,255,${0.35 + (i % 5) * 0.13})`); disc(c, W * 0.76, H * 0.22, H * 0.075, '#f3f0dc'); disc(c, W * 0.785, H * 0.2, H * 0.066, '#142853'); ridge(c, W, H, 0.84, 0.34, 2.5, '#16305c'); ridge(c, W, H, 1, 0.3, 6, '#081634'); },
];

/** Three drawn landscapes with their texts, to play with before having a video at hand. */
export async function example(texts: string[]): Promise<{ files: File[]; film: (ids: string[]) => Film }> {
  const files = await Promise.all(SCENES.map(async (draw, i) => {
    const c = Object.assign(document.createElement('canvas'), { width: 1920, height: 1080 });
    draw(c.getContext('2d')!, 1920, 1080);
    return new File([await new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('blob'))), 'image/jpeg', 0.92))], `${texts[i]}.jpg`, { type: 'image/jpeg' });
  }));
  const joins: Join[] = ['cut', 'fade', 'slide'];
  return {
    files,
    film: ids => ({
      name: '', ratio: '16:9', tracks: [],
      pieces: ids.map((src, i) => ({ ...PIECE, id: newId(), src, kind: 'image', end: 3.5, fit: 'cover', move: i % 2 ? 'out' : 'in', join: joins[i], joinFor: 0.8 })),
      titles: [
        { ...TITLE, id: newId(), text: texts[0], start: 0.4, end: 2.9, y: 0.36, size: 0.15, look: 'plain', enter: 'rise' },
        { ...TITLE, id: newId(), text: texts[1], start: 3.4, end: 5.7, y: 0.86, size: 0.075, look: 'box', enter: 'type' },
        { ...TITLE, id: newId(), text: texts[2], start: 6.4, end: 8.8, y: 0.5, size: 0.12, look: 'plain', enter: 'pop' },
      ],
    }),
  };
}
