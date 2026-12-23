import type { Voice } from '../types';

export const START: Record<string, string> = { en: 'en-US-AvaMultilingualNeural', es: 'es-ES-ElviraNeural', fr: 'fr-FR-DeniseNeural', de: 'de-DE-KatjaNeural', pt: 'pt-BR-FranciscaNeural', ru: 'ru-RU-SvetlanaNeural', hi: 'hi-IN-SwaraNeural', ja: 'ja-JP-NanamiNeural', zh: 'zh-CN-XiaoxiaoNeural' };
const HELLO: Record<string, string> = { en: 'Hi, I am {n}. This is how I sound.', es: 'Hola, soy {n}. Así suena mi voz.', fr: 'Bonjour, je suis {n}. Voici ma voix.', de: 'Hallo, ich bin {n}. So klinge ich.', pt: 'Olá, eu sou {n}. Esta é a minha voz.', it: 'Ciao, sono {n}. Questa è la mia voce.', ru: 'Привет, я {n}. Так звучит мой голос.', hi: 'नमस्ते, मैं {n} हूँ। मेरी आवाज़ ऐसी है।', ja: 'こんにちは、{n}です。こんな声です。', zh: '你好，我是{n}。这是我的声音。', ko: '안녕하세요, {n}입니다. 제 목소리예요.', ar: 'مرحبا، أنا {n}. هذا هو صوتي.', nl: 'Hallo, ik ben {n}. Zo klink ik.', pl: 'Cześć, jestem {n}. Tak brzmi mój głos.', tr: 'Merhaba, ben {n}. Sesim böyle.', ca: 'Hola, soc {n}. Així sona la meva veu.', gl: 'Ola, son {n}. Así soa a miña voz.', sv: 'Hej, jag heter {n}. Så här låter jag.', uk: 'Привіт, я {n}. Так звучить мій голос.', id: 'Halo, saya {n}. Beginilah suara saya.', vi: 'Xin chào, tôi là {n}. Đây là giọng của tôi.' };
export const hello = (v: Voice): string => (HELLO[v.lang] ?? '{n}').replace('{n}', v.name);
/** Voices keep their name even before the list arrives. */
export const nameOf = (id: string): string => (id.split('-').pop() ?? id).replace(/(Multilingual)?Neural$/, '');
export const asVoice = (id: string): Voice => { const p = id.split('-'); return { id, name: nameOf(id), locale: p.slice(0, -1).join('-'), lang: p[0], woman: true, poly: /Multilingual/.test(id) }; };
export const hueOf = (id: string): number => { let h = 2166136261; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return Math.round((((h >>> 0) * 0.6180339887) % 1) * 360); };

let list: Promise<Voice[]> | null = null;
export function voices(): Promise<Voice[]> {
  return list ??= fetch('/api/tts?action=voices').then(async r => { if (!r.ok) throw new Error('voices'); const { voices: v = [] } = (await r.json()) as { voices?: Array<{ shortName: string; gender: string; locale: string }> }; return v.map(x => ({ ...asVoice(x.shortName), locale: x.locale, woman: x.gender === 'Female' })); }).catch(e => { list = null; throw e; });
}

const SCRIPTS: Array<[string, RegExp]> = [['ja', /[\u3040-\u30ff]/g], ['ko', /[\uac00-\ud7af]/g], ['zh', /[\u4e00-\u9fff]/g], ['hi', /[\u0900-\u097f]/g], ['ar', /[\u0600-\u06ff]/g], ['he', /[\u0590-\u05ff]/g], ['el', /[\u0370-\u03ff]/g], ['th', /[\u0e00-\u0e7f]/g], ['ru', /[\u0400-\u04ff]/g]];
const COMMON: Record<string, string> = { es: 'el la los las de que y en un una es por con para no se su más como pero está', en: 'the of and to in is that it for was with you this are have be not on as at', fr: 'le la les de des et est un une que qui dans pour pas vous nous avec sur ce il', de: 'der die das und ist nicht ein eine zu mit den von auf für im sich dem des wir ich', pt: 'o os as de que e em um uma não para com é do da se mais por você está', it: 'il lo la gli di che e in un una è per non con del della sono si più come' };
const SETS = Object.entries(COMMON).map(([l, w]) => [l, new Set(w.split(' '))] as const);
/** The language of a text, or null when it is not clear. */
export function guess(text: string): string | null {
  const s = text.slice(0, 4000), letters = s.match(/\p{L}/gu)?.length ?? 0; if (letters < 12) return null; for (const [l, r] of SCRIPTS) if ((s.match(r)?.length ?? 0) > letters * (l === 'ja' ? 0.1 : 0.4)) return l;
  const words = s.toLowerCase().match(/\p{L}+/gu) ?? []; if (words.length < 5) return null; const score = SETS.map(([l, set]) => [l, words.filter(w => set.has(w)).length] as const).sort((a, b) => b[1] - a[1]); return score[0][1] >= words.length * 0.12 && score[0][1] > score[1][1] * 1.25 ? score[0][0] : null;
}
/** A good voice for a language: the region of the person first. */
export function pickFor(lang: string, all: Voice[], region = ''): string | null { return all.find(v => v.locale === region && v.lang === lang)?.id ?? (START[lang] && all.some(v => v.id === START[lang]) ? START[lang] : all.find(v => v.lang === lang)?.id ?? null); }
/** Different voices for a cast, taking turns between women and men. */
export function cast(names: string[], all: Voice[], lang: string, locale: string): Record<string, string> { const near = [...all.filter(v => v.locale === locale), ...all.filter(v => v.lang === lang && v.locale !== locale), ...all.filter(v => v.poly && v.lang !== lang)], out: Record<string, string> = {}, used = new Set<string>(); names.forEach((n, i) => { const female = /a$/i.test(n) ? true : /o$/i.test(n) ? false : i % 2 === 0, v = near.find(x => !used.has(x.id) && x.woman === female) ?? near.find(x => !used.has(x.id)) ?? near[i % near.length]; if (v) { used.add(v.id); out[n] = v.id; } }); return out; }
