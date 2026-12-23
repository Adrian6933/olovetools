/** Reads aloud with the voices of the computer or phone, for when the others cannot be reached. */
export const canSpeak = (): boolean => typeof window !== 'undefined' && 'speechSynthesis' in window;
export function speakHere(text: string, lang: string, rate: number): void {
  const s = speechSynthesis; s.cancel(); const v = s.getVoices().find(x => x.lang.toLowerCase().startsWith(lang));
  // Some browsers go quiet after a while in long texts, so it goes sentence by sentence.
  for (const x of text.match(/[^.!?。！？\n]+[.!?。！？\n]*/g) ?? []) { const u = new SpeechSynthesisUtterance(x.replace(/\[[\d.,]+\s?s\]/g, '')); u.lang = v?.lang ?? lang; if (v) u.voice = v; u.rate = rate; s.speak(u); }
}
export const hushHere = (): void => { if (canSpeak()) speechSynthesis.cancel(); };
