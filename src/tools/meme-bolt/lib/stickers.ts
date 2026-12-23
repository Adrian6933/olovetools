import { INK, MOODS, blob, drawing, drop, heart, line, type Mood } from './cast';

export interface Art { id: string; width: number; height: number; size: number; tint?: boolean; svg: (color: string) => string }
const S = `stroke="${INK}" stroke-width="10" stroke-linejoin="round"`;
const art = (id: string, width: number, height: number, size: number, body: (c: string) => string, tint = false): Art => ({ id, width, height, size, tint, svg: c => drawing(width, height, body(c)) });
export const isMood = (id: string): id is Mood => (MOODS as string[]).includes(id);
export const PEOPLE: Art[] = MOODS.map(m => art(m, 240, 310, 30, c => blob({ x: 120, y: 132, mood: m, c }), true));
export const THINGS: Art[] = [
  art('bubble', 260, 200, 36, c => `<path d="M34 12 H226 Q248 12 248 34 V126 Q248 148 226 148 H116 L62 188 L70 148 H34 Q12 148 12 126 V34 Q12 12 34 12 Z" fill="${c}" ${S}/>`, true),
  art('shades', 260, 80, 30, () => `<path d="M8 12 H252 V32 C244 80 160 82 146 34 H114 C100 82 16 80 8 32 Z" fill="${INK}" ${S}/><path d="M36 26 h28 l-18 30 Z M174 26 h28 l-18 30 Z" fill="#fff" opacity=".85"/>`),
  art('crown', 220, 160, 26, c => `<path d="M24 146 L12 34 L64 78 L110 14 L156 78 L208 34 L196 146 Z" fill="${c}" ${S}/>${line('M30 118 H190', 8)}`, true),
  art('cap', 240, 140, 30, c => `<path d="M30 104 C30 40 70 14 112 14 C156 14 190 44 192 98 Z" fill="${c}" ${S}/><path d="M22 100 H196 C226 100 232 128 206 128 H30 C10 128 10 100 22 100 Z" fill="${c}" ${S}/>${line('M112 14 V96', 6)}`, true),
  art('tear', 70, 100, 9, () => drop(35, 54, 1.7)),
  art('heart', 130, 130, 16, () => heart(65, 66, 1.45)),
  art('fire', 160, 220, 18, () => `<g transform="translate(84 212)"><path d="M0 0 C-70 -10 -78 -80 -44 -124 C-42 -96 -26 -92 -22 -106 C-14 -140 -20 -170 6 -202 C10 -160 62 -130 66 -72 C70 -28 44 0 0 0 Z" fill="#ff7a1a" ${S}/><path d="M4 -8 C-34 -12 -36 -52 -14 -78 C-6 -62 4 -70 4 -94 C22 -74 40 -58 36 -36 C34 -18 22 -8 4 -8 Z" fill="#ffd23f"/></g>`),
  art('spark', 140, 140, 14, c => `<path d="M70 10 L86 54 L130 70 L86 86 L70 130 L54 86 L10 70 L54 54 Z" fill="${c}" ${S}/>`, true),
  art('arrow', 220, 140, 26, c => `<path d="M10 52 H122 V14 L208 70 L122 126 V88 H10 Z" fill="${c}" ${S}/>`, true),
  art('curve', 200, 200, 24, c => `<path d="M22 24 C40 120 90 150 150 150" fill="none" stroke="${c}" stroke-width="18" stroke-linecap="round"/><path d="M118 108 L166 152 L112 184" fill="none" stroke="${c}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>`, true),
  art('ring', 240, 200, 32, c => `<path d="M196 42 C150 0 50 4 22 74 C-4 146 72 196 140 184 C216 170 246 100 200 56 C180 38 150 32 130 34" fill="none" stroke="${c}" stroke-width="13" stroke-linecap="round"/>`, true),
  art('cross', 160, 160, 20, c => `<path d="M26 26 L134 134 M134 26 L26 134" fill="none" stroke="${c}" stroke-width="28" stroke-linecap="round"/>`, true),
  art('check', 180, 160, 20, c => `<path d="M22 86 L68 130 L158 28" fill="none" stroke="${c}" stroke-width="28" stroke-linecap="round" stroke-linejoin="round"/>`, true),
  art('bang', 90, 200, 10, c => `<path d="M14 14 H76 L64 122 H26 Z" fill="${c}" ${S}/><circle cx="45" cy="166" r="22" fill="${c}" ${S}/>`, true),
  art('up', 220, 200, 26, c => `<path d="M16 168 L76 104 L112 138 L176 60" fill="none" stroke="${c}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/><path d="M128 34 H202 V108" fill="none" stroke="${c}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>`, true),
  art('bar', 240, 60, 30, () => `<rect width="240" height="60" rx="4" fill="${INK}"/>`),
];
export const ART: Record<string, Art> = Object.fromEntries([...PEOPLE, ...THINGS].map(a => [a.id, a]));
export const START_COLOR: Record<string, string> = { bubble: '#ffffff', crown: '#ffb300', cap: '#ff3b4e', spark: '#ffd23f', up: '#22c55e', check: '#22c55e', ...Object.fromEntries(MOODS.map(m => [m, '#ffd23f'])) };
export const EMOJI = '😂 🤣 😭 😍 😎 🥲 🤡 💀 🔥 💯 👀 🙏 👏 👍 👎 🤔 🤨 😱 🥶 🤯 🥳 😴 🤓 😈 👻 🐸 🐶 🐱 🍿 🍕 💸 📈 📉 🚩 🎉 ❤️ 💔 ⭐ ⚡ ❌ ✅ ❓'.split(' ');
