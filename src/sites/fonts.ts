/** Fuente de titulares de cada web. El texto siempre es Inter; `inter` no carga nada más. */
export const DISPLAY_FONTS = {
  inter: { css: '--ff-inter', tracking: '-0.032em', weight: 600 },
  geist: { css: '--ff-geist', tracking: '-0.04em', weight: 600 },
  sora: { css: '--ff-sora', tracking: '-0.045em', weight: 600 },
  bricolage: { css: '--ff-bricolage', tracking: '-0.035em', weight: 700 },
  newsreader: { css: '--ff-newsreader', tracking: '-0.03em', weight: 500 },
  jetbrains: { css: '--ff-jetbrains', tracking: '-0.06em', weight: 600 },
  onest: { css: '--ff-onest', tracking: '-0.035em', weight: 600 },
  unbounded: { css: '--ff-unbounded', tracking: '-0.045em', weight: 600 },
  fredoka: { css: '--ff-fredoka', tracking: '-0.015em', weight: 600 },
} as const;
export type DisplayFont = keyof typeof DISPLAY_FONTS;
