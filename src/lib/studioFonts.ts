/** Typefaces for text drawn on pictures. `css` is the Astro font variable; without it the family comes from the system. */
export const STUDIO_FONTS: Array<{ family: string; css?: string; weights: [number, number] }> = [
  { family: 'Inter', css: '--ff-inter', weights: [300, 900] },
  { family: 'Bricolage Grotesque', css: '--ff-bricolage', weights: [300, 800] },
  { family: 'Oswald', css: '--ff-oswald', weights: [300, 700] },
  { family: 'Playfair Display', css: '--ff-playfair', weights: [400, 900] },
  { family: 'Caveat', css: '--ff-caveat', weights: [400, 700] },
  { family: 'Fredoka', css: '--ff-fredoka', weights: [300, 700] },
  { family: 'Unbounded', css: '--ff-unbounded', weights: [300, 900] },
  { family: 'JetBrains Mono', css: '--ff-jetbrains', weights: [300, 800] },
  { family: 'Anton', css: '--ff-anton', weights: [400, 400] },
  { family: 'Georgia', weights: [400, 700] },
];
export const fontStack = (family: string): string => family === 'Anton' ? 'Impact, Anton, sans-serif' : `"${family}", sans-serif`;
/** A canvas does not wait for a webfont, so it has to be fetched before drawing with it. */
export async function loadFont(family: string, weight = 700, sample = 'Aa'): Promise<void> {
  try { await document.fonts.load(`${weight} 48px ${fontStack(family)}`, sample || 'Aa'); } catch { /* the stack falls back on its own */ }
}
