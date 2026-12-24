import type { Quality } from './types';

/** `NAME="a",RESOLUTION=1x2` as a map. */
const attributes = (line: string) => Object.fromEntries([...line.matchAll(/([A-Z-]+)=("[^"]*"|[^,]*)/g)].map(m => [m[1], m[2].replace(/"/g, '')]));

/** The qualities a master playlist offers, best first. */
export function parseMaster(text: string, base: string): Quality[] {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean), found: Quality[] = [];
  lines.forEach((line, i) => {
    if (!line.startsWith('#EXT-X-STREAM-INF:')) return;
    const a = attributes(line), url = lines.slice(i + 1).find(l => !l.startsWith('#')), height = Number(a.RESOLUTION?.split('x')[1] ?? 0);
    if (!url || !height) return;
    const fps = Math.round(Number(a['FRAME-RATE'] ?? 30));
    found.push({ name: `${height}p${fps > 40 ? fps : ''}`, fps, height, rate: Number(a.BANDWIDTH ?? 0), url: new URL(url, base).href });
  });
  return found.sort((a, b) => b.height - a.height || b.rate - a.rate);
}
