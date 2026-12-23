import { WORDS } from './wordlist';
export type WordLang = 'en' | 'es' | 'fr' | 'pt';
export const WORD_LANGS: Array<{ value: WordLang; label: string }> = [{ value: 'en', label: 'English' }, { value: 'es', label: 'Español' }, { value: 'fr', label: 'Français' }, { value: 'pt', label: 'Português' }];
export const loadWords = async (l: WordLang): Promise<string[]> => (l === 'es' ? (await import('./words/es')).default : l === 'fr' ? (await import('./words/fr')).default : l === 'pt' ? (await import('./words/pt')).default : WORDS);
let every: Promise<ReadonlySet<string>> | null = null;
export const allWords = (): Promise<ReadonlySet<string>> => (every ??= Promise.all(WORD_LANGS.map(l => loadWords(l.value))).then(a => new Set(a.flat().filter(w => w.length > 3))));
