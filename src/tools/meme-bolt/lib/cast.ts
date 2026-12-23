/** The drawings: one little character with many faces. All of it is original vector art, sharp at any size. */
export const INK = '#1d1a24';
export type Mood = 'glad' | 'laugh' | 'sad' | 'cry' | 'angry' | 'worried' | 'smug' | 'shock' | 'sleepy' | 'meh' | 'love' | 'cool' | 'think' | 'calm';
export const MOODS: Mood[] = ['glad', 'laugh', 'smug', 'cool', 'love', 'shock', 'worried', 'cry', 'sad', 'angry', 'meh', 'sleepy', 'think', 'calm'];

const line = (d: string, w = 9, more = '') => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
/** Eyeball with the pupil displaced by px, py. `lid` covers that share from above. */
const eye = (x: number, r: number, px = 0, py = 0, p = 11, lid = 0, c = '#fff') => `<circle cx="${x}" cy="-40" r="${r}" fill="#fff"/><circle cx="${x + px}" cy="${-40 + py}" r="${p}" fill="${INK}"/><circle cx="${x + px - p * 0.35}" cy="${-40 + py - p * 0.35}" r="${p * 0.32}" fill="#fff"/>${lid ? `<path d="M${x - r - 1} -40 A${r + 1} ${r + 1} 0 0 1 ${x + r + 1} -40 V${-40 - r + lid * 2 * r} H${x - r - 1} Z" fill="${c}"/>${line(`M${x - r} ${-40 - r + lid * 2 * r} H${x + r}`, 8)}` : ''}<circle cx="${x}" cy="-40" r="${r}" fill="none" stroke="${INK}" stroke-width="8"/>`;
const eyes = (r: number, px = 0, py = 0, p = 11, lid = 0, c = '#fff') => eye(-36, r, px, py, p, lid, c) + eye(36, r, px, py, p, lid, c);
const drop = (x: number, y: number, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -20 C4 -6 14 0 14 11 A14 14 0 0 1 -14 11 C-14 0 -4 -6 0 -20 Z" fill="#5cc8ff" stroke="${INK}" stroke-width="6"/>`;
const heart = (x: number, y: number, s: number) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 26 C-40 -4 -28 -30 -13 -30 C-5 -30 0 -24 0 -18 C0 -24 5 -30 13 -30 C28 -30 40 -4 0 26 Z" fill="#ff3b5c" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>`;

export function face(mood: Mood, c: string): string {
  switch (mood) {
    case 'glad': return eyes(25, 0, 2) + line('M-30 14 Q0 42 30 14');
    case 'laugh': return line('M-58 -52 L-30 -40 L-58 -28') + line('M58 -52 L30 -40 L58 -28') + `<path d="M-40 4 H40 C40 52 -40 52 -40 4 Z" fill="${INK}" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="M-22 34 Q0 18 22 34 Q0 46 -22 34 Z" fill="#ff6b81"/>` + drop(-76, -22, 0.9) + drop(76, -22, 0.9);
    case 'sad': return eyes(24, 0, 8) + line('M-66 -72 L-30 -84') + line('M66 -72 L30 -84') + line('M-26 34 Q0 10 26 34');
    case 'cry': return line('M-58 -40 Q-36 -22 -14 -40') + line('M14 -40 Q36 -22 58 -40') + `<path d="M-48 -26 V70 H-24 V-26 Z M24 -26 V70 H48 V-26 Z" fill="#5cc8ff"/>` + `<path d="M-26 40 Q0 -8 26 40 Z" fill="${INK}" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>` + line('M-66 -74 L-28 -62') + line('M66 -74 L28 -62');
    case 'angry': return eyes(23, 0, 4, 9) + line('M-68 -84 L-14 -58', 13) + line('M68 -84 L14 -58', 13) + `<rect x="-32" y="10" width="64" height="26" rx="8" fill="#fff" stroke="${INK}" stroke-width="8"/>` + line('M-11 12 V34 M11 12 V34', 5);
    case 'worried': return eyes(29, 0, 0, 7) + line('M-34 24 Q-22 10 -11 24 T11 24 T34 24') + line('M-62 -86 L-34 -94') + line('M62 -86 L34 -94') + drop(80, -74, 1) + drop(-84, -40, 0.75);
    case 'smug': return eyes(25, 9, 6, 10, 0.42, c) + line('M-22 20 Q14 34 34 8') + line('M20 -84 Q40 -96 60 -82');
    case 'shock': return eyes(33, 0, 0, 6) + `<ellipse cx="0" cy="30" rx="19" ry="25" fill="${INK}"/><ellipse cx="0" cy="40" rx="11" ry="9" fill="#ff6b81"/>` + line('M-64 -92 Q-40 -106 -18 -94') + line('M64 -92 Q40 -106 18 -94');
    case 'sleepy': return eyes(26, 0, 11, 9, 0.56, c) + line('M-58 -6 Q-36 4 -14 -6', 5) + line('M14 -6 Q36 4 58 -6', 5) + line('M-16 28 H16');
    case 'meh': return eyes(25, 0, 6, 10, 0.44, c) + line('M-28 22 H28');
    case 'love': return heart(-37, -40, 0.95) + heart(37, -40, 0.95) + `<path d="M-30 8 H30 C28 42 -28 42 -30 8 Z" fill="${INK}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>`;
    case 'cool': return `<path d="M-76 -62 H76 V-46 C72 -14 18 -12 10 -44 H-10 C-18 -12 -72 -14 -76 -46 Z" fill="${INK}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M-58 -50 L-40 -50 L-52 -30 Z M26 -50 L44 -50 L32 -30 Z" fill="#fff" opacity=".85"/>` + line('M-20 18 Q12 30 30 10');
    case 'think': return eyes(25, 7, -10) + line('M-10 24 Q4 14 22 22') + line('M-62 -76 L-26 -84') + line('M22 -92 Q42 -104 62 -90');
    case 'calm': return line('M-58 -40 Q-36 -58 -14 -40') + line('M14 -40 Q36 -58 58 -40') + line('M-24 14 Q0 34 24 14');
  }
}
/** An arm is a thick line from the shoulder. */
const arm = (d: string, c: string) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="50" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/>`;
export interface Pose { x: number; y: number; s?: number; c?: string; mood: Mood; back?: string[]; front?: string[]; tilt?: number; wide?: number; hat?: string; flip?: boolean }
export function blob({ x, y, s = 1, c = '#ffd23f', mood, back = [], front = [], tilt = 0, wide = 1, hat = '', flip }: Pose): string {
  return `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${flip ? -s : s} ${s})">${back.map(d => arm(d, c)).join('')}<path transform="scale(${wide} 1)" d="M-98 150 V-28 A98 98 0 0 1 98 -28 V150 C98 172 70 172 62 154 C54 172 14 172 0 154 C-14 172 -54 172 -62 154 C-70 172 -98 172 -98 150 Z" fill="${c}" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/><path d="M-74 -40 A76 76 0 0 1 -34 -98" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" opacity=".55"/>${face(mood, c)}${hat}${front.map(d => arm(d, c)).join('')}</g>`;
}
export const drawing = (w: number, h: number, body: string): string => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
export { drop, heart, line };
