export interface Theme { id: string; name: string; dark: boolean; bg: string; fg: string; bar: string; num: string; accent: string; comment: string; punct: string; prop: string; number: string; string: string; op: string; keyword: string; fn: string; type: string; regex: string }
const T = (id: string, name: string, s: string): Theme => { const [bg, fg, bar, num, accent, comment, punct, prop, number, string, op, keyword, fn, type, regex] = s.split(' ').map(c => `#${c}`), n = parseInt(bg.slice(1), 16); return { id, name, dark: ((n >> 16) * 3 + ((n >> 8) & 255) * 6 + (n & 255)) / 10 < 128, bg, fg, bar, num, accent, comment, punct, prop, number, string, op, keyword, fn, type, regex }; };
//                                bg     fg     bar    num    accent comment punct prop   number string op     keyword fn    type   regex
export const THEMES: Theme[] = [
  T('tokyo-night', 'Tokyo Night', '1a1b26 a9b1d6 16161e 3b4261 7aa2f7 6a739c 89ddff 7dcfff ff9e64 9ece6a 89ddff bb9af7 7aa2f7 2ac3de b4f9f8'),
  T('one-dark', 'One Dark', '282c34 abb2bf 21252b 4b5263 61afef 7f848e abb2bf e06c75 d19a66 98c379 56b6c2 c678dd 61afef e5c07b c678dd'),
  T('dracula', 'Dracula', '282a36 f8f8f2 21222c 6272a4 bd93f9 7285b7 f8f8f2 ff79c6 bd93f9 f1fa8c ff79c6 ff79c6 50fa7b 8be9fd f1fa8c'),
  T('github-dark', 'GitHub Dark', '0d1117 e6edf3 161b22 6e7681 58a6ff 8b949e e6edf3 79c0ff 79c0ff a5d6ff ff7b72 ff7b72 d2a8ff ffa657 7ee787'),
  T('vs-code', 'VS Code Dark', '1e1e1e d4d4d4 252526 858585 569cd6 6a9955 d4d4d4 9cdcfe b5cea8 ce9178 d4d4d4 569cd6 dcdcaa 4ec9b0 d16969'),
  T('catppuccin', 'Catppuccin', '1e1e2e cdd6f4 181825 585b70 cba6f7 7f849c 9399b2 f38ba8 fab387 a6e3a1 89dceb cba6f7 89b4fa f9e2af f5c2e7'),
  T('night-owl', 'Night Owl', '011627 d6deeb 01111d 4b6479 82aaff 7c8f8f c792ea 7fdbca f78c6c ecc48d 7fdbca c792ea 82aaff addb67 ecc48d'),
  T('nord', 'Nord', '2e3440 d8dee9 272c36 5b677d 88c0d0 7b88a1 eceff4 8fbcbb b48ead a3be8c 81a1c1 81a1c1 88c0d0 8fbcbb ebcb8b'),
  T('monokai', 'Monokai', '272822 f8f8f2 1e1f1c 75715e a6e22e 8f8a76 f8f8f2 f92672 ae81ff e6db74 f92672 f92672 a6e22e 66d9ef fd971f'),
  T('gruvbox', 'Gruvbox', '282828 ebdbb2 1d2021 7c6f64 fabd2f 928374 ebdbb2 83a598 d3869b b8bb26 8ec07c fb4934 fabd2f 8ec07c fe8019'),
  T('rose-pine', 'Rosé Pine', '191724 e0def4 14121f 555169 c4a7e7 7e7a97 908caa 9ccfd8 ebbcba f6c177 908caa 3e8fb0 ea9a97 9ccfd8 c4a7e7'),
  T('synthwave', 'Synthwave', '2b213a e5e5e5 241b32 5b5178 f92aad 848bb3 fede5d 2befef f97e72 72f1b8 36f9f6 fede5d ff5fc4 2befef fede5d'),
  T('carbon', 'Carbon', '0c0c0d ededef 141416 55555c ffffff 7c7c85 a1a1aa d4d4d8 e4e4e7 a1a1aa a1a1aa ffffff ededef d4d4d8 a1a1aa'),
  T('github-light', 'GitHub Light', 'ffffff 24292f f6f8fa 8c959f 0969da 656d76 24292f 0550ae 0550ae 0a3069 cf222e cf222e 8250df 953800 116329'),
  T('latte', 'Catppuccin Latte', 'eff1f5 4c4f69 e6e9ef 8c8fa1 8839ef 7c7f93 6c6f85 d20f39 c4500a 357a22 04738f 8839ef 1e66f5 a86a10 c2389b'),
  T('rose-dawn', 'Rosé Pine Dawn', 'faf4ed 575279 f2e9e1 9893a5 907aa9 8a859b 797593 56949f b4637a b0701a 797593 286983 c2655f 56949f 907aa9'),
  T('solarized', 'Solarized Light', 'fdf6e3 586e75 eee8d5 93a1a1 268bd2 839496 586e75 268bd2 d33682 2aa198 6f7d00 6f7d00 268bd2 a57800 dc322f'),
  T('paper', 'Paper', 'fbfbfa 1c1c1e f2f2f0 a1a1a6 1c1c1e 86868b 6e6e73 3a3a3c 3a3a3c 6e6e73 6e6e73 000000 1c1c1e 3a3a3c 6e6e73'),
];
const BY_ID = new Map(THEMES.map(t => [t.id, t]));
export const themeOf = (id: string): Theme => BY_ID.get(id) ?? THEMES[0];

const KEYS: Array<[keyof Theme, string]> = [
  ['comment', 'comment prolog doctype cdata shebang'], ['punct', 'punctuation'], ['prop', 'property tag constant symbol attr-name key title'], ['number', 'boolean number unit'], ['string', 'selector string char attr-value builtin inserted interpolation-punctuation template-punctuation code'],
  ['op', 'operator entity url variable'], ['keyword', 'atrule keyword rule directive important'], ['fn', 'function macro method shell-symbol'], ['type', 'class-name maybe-class-name type annotation'], ['regex', 'regex regex-delimiter deleted'],
];
const ROLE = new Map(KEYS.flatMap(([k, names]) => names.split(' ').map(n => [n, k] as const)));
/** The colour of a token, from the name closest to the text outwards. */
export function inkOf(t: Theme, names: string[]): { fill: string; bold?: boolean; italic?: boolean } {
  const role = names.map(n => ROLE.get(n)).find(Boolean); return { fill: role ? (t[role] as string) : t.fg, bold: names.includes('bold') || names.includes('title') || undefined, italic: role === 'comment' || names.includes('italic') || undefined };
}

export interface Look { id: string; name: string; theme: string; window: 'mac' | 'rings' | 'windows' | 'tab' | 'none'; paper: { kind: 'mesh' | 'linear' | 'solid' | 'none' | 'photo'; colors: string[] }; glass?: number }
const L = (name: string, theme: string, window: Look['window'], kind: Look['paper']['kind'], colors: string, glass = 0): Look => ({ id: name.toLowerCase(), name, theme, window, paper: { kind, colors: colors.split(' ').filter(Boolean).map(c => `#${c}`) }, glass });
export const LOOKS: Look[] = [
  L('Aurora', 'tokyo-night', 'mac', 'mesh', '4f46e5 22d3ee a855f7 1e1b4b'), L('Sunset', 'one-dark', 'mac', 'mesh', 'f97316 fb7185 fbbf24 7c2d12'), L('Lagoon', 'night-owl', 'rings', 'mesh', '0ea5e9 34d399 2563eb 083344'), L('Candy', 'dracula', 'mac', 'mesh', 'ec4899 a78bfa fda4af 581c87'),
  L('Paper', 'github-light', 'mac', 'linear', 'f4f4f5 d4d4d8'), L('Carbon', 'carbon', 'rings', 'mesh', '18181b 3f3f46 27272a 09090b', 0.2), L('Dawn', 'rose-dawn', 'rings', 'mesh', 'fecdd3 fde68a e9d5ff fff1f2'), L('Forest', 'gruvbox', 'tab', 'mesh', '3f6212 a3a043 166534 1a2e05'),
  L('Midnight', 'github-dark', 'mac', 'solid', '010409'), L('Arctic', 'nord', 'rings', 'linear', '88c0d0 5e81ac'), L('Neon', 'synthwave', 'mac', 'mesh', 'db2777 7c3aed 06b6d4 1e1033', 0.12), L('Latte', 'latte', 'mac', 'mesh', 'c4b5fd bae6fd fbcfe8 f5f3ff'),
  L('Editor', 'vs-code', 'windows', 'linear', '2563eb 0f172a'), L('Mint', 'solarized', 'tab', 'linear', 'a7f3d0 67e8f9'), L('Mocha', 'catppuccin', 'mac', 'mesh', 'cba6f7 f5c2e7 89b4fa 313244'), L('Clear', 'one-dark', 'mac', 'none', ''),
];
export const PAPERS: Look['paper'][] = LOOKS.map(l => l.paper).filter(p => p.kind !== 'none').concat([{ kind: 'linear', colors: ['#ff7e5f', '#feb47b'] }, { kind: 'linear', colors: ['#11998e', '#38ef7d'] }, { kind: 'linear', colors: ['#f857a6', '#ff5858'] }, { kind: 'solid', colors: ['#ffffff'] }]);
