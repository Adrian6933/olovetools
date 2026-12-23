export type Script = 'latin' | 'cyrillic' | 'kana';
const CYRILLIC: Record<string, string> = { А: '.-', Б: '-...', В: '.--', Г: '--.', Д: '-..', Е: '.', Ж: '...-', З: '--..', И: '..', Й: '.---', К: '-.-', Л: '.-..', М: '--', Н: '-.', О: '---', П: '.--.', Р: '.-.', С: '...', Т: '-', У: '..-', Ф: '..-.', Х: '....', Ц: '-.-.', Ч: '---.', Ш: '----', Щ: '--.-', Ъ: '--.--', Ы: '-.--', Ь: '-..-', Э: '..-..', Ю: '..--', Я: '.-.-' };
const KANA: Record<string, string> = { イ: '.-', ロ: '.-.-', ハ: '-...', ニ: '-.-.', ホ: '-..', ヘ: '.', ト: '..-..', チ: '..-.', リ: '--.', ヌ: '....', ル: '-.--.', ヲ: '.---', ワ: '-.-', カ: '.-..', ヨ: '--', タ: '-.', レ: '---', ソ: '---.', ツ: '.--.', ネ: '--.-', ナ: '.-.', ラ: '...', ム: '-', ウ: '..-', ヰ: '.-..-', ノ: '..--', オ: '.-...', ク: '...-', ヤ: '.--', マ: '-..-', ケ: '-.--', フ: '--..', コ: '----', エ: '-.---', テ: '.-.--', ア: '--.--', サ: '-.-.-', キ: '-.-..', ユ: '-..--', メ: '-...-', ミ: '..-.-', シ: '--.-.', ヱ: '.--..', ヒ: '--..-', モ: '-..-.', セ: '.---.', ス: '---.-', ン: '.-.-.', '\u3099': '..', '\u309a': '..--.', ー: '.--.-', '、': '.-.-.-', '。': '.-.-..' };
export const SCRIPTS: Record<Exclude<Script, 'latin'>, Record<string, string>> = { cyrillic: CYRILLIC, kana: KANA };
const SMALL: Record<string, string> = { ァ: 'ア', ィ: 'イ', ゥ: 'ウ', ェ: 'エ', ォ: 'オ', ッ: 'ツ', ャ: 'ヤ', ュ: 'ユ', ョ: 'ヨ', ヮ: 'ワ' };
/** Hiragana becomes katakana, small kana full size, and the voicing mark its own sign, as operators send them. */
export const spread = (text: string) => text.replace(/[\u3041-\u309f\u30a0-\u30ff]+/g, w => [...w.normalize('NFD')].map(c => { const k = /[\u3041-\u3096]/.test(c) ? String.fromCharCode(c.charCodeAt(0) + 0x60) : c; return SMALL[k] ?? k; }).join('')).replace(/[Ёё]/g, 'е');
export const codeOf = (char: string): string | undefined => CYRILLIC[char.toUpperCase()] ?? KANA[char];
const back = (m: Record<string, string>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [v, k]));
export const READ: Record<Script, Record<string, string>> = { latin: {}, cyrillic: back(CYRILLIC), kana: back(KANA) };
export const scriptFor = (lang: string): Script => (lang === 'ru' ? 'cyrillic' : lang === 'ja' ? 'kana' : 'latin');
/** Koch order: the hardest rhythms to confuse come first. */
export const KOCH = [...'KMRSUAPTLOWI.NJEF0Y,VG5/Q9ZH38B?427C1D6X'];
