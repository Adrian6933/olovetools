export const PATTERNS = ['white', 'black', 'red', 'green', 'blue', 'grey', 'ramp', 'steps', 'lines', 'motion'] as const;
export type Pattern = (typeof PATTERNS)[number];
const FLAT: Partial<Record<Pattern, string>> = { white: '#fff', black: '#000', red: '#f00', green: '#0f0', blue: '#00f', grey: '#808080' };
/** Drawn in real pixels of the screen, so a line of one pixel is exactly that. */
export function paint(c: CanvasRenderingContext2D, w: number, h: number, p: Pattern, at: number, d: number): void {
  c.fillStyle = FLAT[p] ?? '#000'; c.fillRect(0, 0, w, h);
  if (p === 'ramp') { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#000'); g.addColorStop(1, '#fff'); c.fillStyle = g; c.fillRect(0, 0, w, h / 2); ['#f00', '#0f0', '#00f'].forEach((x, i) => { const q = c.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#000'); q.addColorStop(1, x); c.fillStyle = q; c.fillRect(0, h / 2 + (i * h) / 6, w, h / 6 + 1); }); }
  // Ten patches that differ little from black, and ten from white: on a good screen all can be told apart.
  if (p === 'steps') { c.fillStyle = '#fff'; c.fillRect(0, h / 2, w, h / 2); const s = w / 11; c.textAlign = 'center'; c.font = `${14 * d}px system-ui`; for (let i = 0; i < 10; i++) { const v = (i + 1) * 3; c.fillStyle = `rgb(${v} ${v} ${v})`; c.fillRect(s * (i + 0.6), h * 0.12, s * 0.8, h * 0.24); c.fillStyle = '#777'; c.fillText(String(i + 1), s * (i + 1), h * 0.42); const u = 255 - v; c.fillStyle = `rgb(${u} ${u} ${u})`; c.fillRect(s * (i + 0.6), h * 0.62, s * 0.8, h * 0.24); c.fillStyle = '#777'; c.fillText(String(i + 1), s * (i + 1), h * 0.92); } }
  if (p === 'lines') { c.fillStyle = '#fff'; for (let x = 0; x < w / 2; x += 2) c.fillRect(x, 0, 1, h); for (let y = 0; y < h; y += 2) c.fillRect(Math.ceil(w / 2), y, w / 2, 1); }
  if (p === 'motion') { c.fillStyle = '#555'; c.fillRect(0, 0, w, h); [960, 480, 240].forEach((v, i) => { const y = (h * (i + 0.5)) / 3, x = ((at / 1000) * v * d) % (w + 200 * d) - 100 * d; c.fillStyle = '#fff'; c.fillRect(x, y - 50 * d, 60 * d, 100 * d); c.fillStyle = '#000'; c.fillRect(x + 14 * d, y - 30 * d, 6 * d, 60 * d); c.fillRect(x + 36 * d, y - 30 * d, 2 * d, 60 * d); }); }
}
