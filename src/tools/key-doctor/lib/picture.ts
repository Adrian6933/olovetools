import { nameOf, type Board } from './board';
import type { Keys } from './useKeys';
/** The board as a picture, to send with a repair request or a second-hand ad. */
export function picture(b: Board, keys: Keys, labels: Record<string, string>, mac: boolean, title: string): Promise<Blob | null> {
  const U = 64, P = 48, c = document.createElement('canvas'); c.width = b.width * U + P * 2; c.height = b.height * U + P * 2 + 64; const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#1d1d1f'; g.font = '600 30px system-ui, sans-serif'; g.fillText(title, P, P + 14); g.translate(P, P + 56); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const k of b.keys) { const s = keys.seen[k.code], bad = !!s && (s.stuck || s.twice > 0); g.fillStyle = bad ? '#ff453a' : s?.downs ? '#34c759' : '#ececf0'; g.beginPath(); g.roundRect(k.x * U + 3, k.y * U + 3, k.w * U - 6, U - 6, 10); g.fill(); g.fillStyle = bad || s?.downs ? '#fff' : '#6e6e73'; const n = nameOf(k, labels, mac); g.font = `600 ${n.length > 3 ? 14 : 19}px system-ui, sans-serif`; g.fillText(n, (k.x + k.w / 2) * U, (k.y + 0.5) * U, k.w * U - 12); }
  return new Promise(done => c.toBlob(done, 'image/png'));
}
