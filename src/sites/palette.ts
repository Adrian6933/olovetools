/**
 * Acentos de las webs de herramienta: [relleno, tinta encima, texto en oscuro,
 * texto en claro, relleno al pasar el ratón]. `scripts/check-palette.mjs`
 * comprueba que tinta/relleno y texto/superficie den 4,5:1 o más.
 */
export const PALETTES = {
  blue: ['#0071e3', '#ffffff', '#5cb0ff', '#0060c2', '#0a7df0'],
  indigo: ['#5856d6', '#ffffff', '#a9a8ff', '#4a48c4', '#6664e0'],
  violet: ['#8944e0', '#ffffff', '#c9a0ff', '#7531c9', '#9655ea'],
  magenta: ['#bf2a9d', '#ffffff', '#ff92de', '#a81c88', '#cd3aab'],
  pink: ['#db2360', '#ffffff', '#ff8fb0', '#c4184f', '#e63871'],
  red: ['#d92d27', '#ffffff', '#ff8f86', '#c0231d', '#e43f39'],
  coral: ['#ff6b4a', '#2a0a00', '#ff9a80', '#b23a18', '#ff7d60'],
  orange: ['#ff9f0a', '#1f1200', '#ffb84a', '#965000', '#ffad2e'],
  yellow: ['#ffd60a', '#1c1600', '#ffe04d', '#776000', '#ffdf3d'],
  lime: ['#b9e31e', '#131a00', '#cdf03e', '#4c6600', '#c6ec3d'],
  green: ['#30d158', '#00210a', '#5be37d', '#12752f', '#4bdc6e'],
  mint: ['#3ddbb8', '#00231b', '#6ceacd', '#08705b', '#5ae3c5'],
  teal: ['#0b7f86', '#ffffff', '#5fd6dc', '#096a70', '#0d8c94'],
  cyan: ['#5ac8fa', '#00202e', '#85d9ff', '#00658f', '#78d3fb'],
  sky: ['#0a78b8', '#ffffff', '#74c6f5', '#0768a0', '#0a7fc3'],
  mono: ['#f5f5f7', '#000000', '#f5f5f7', '#1d1d1f', '#ffffff'],
} as const;

export type PaletteName = keyof typeof PALETTES;

/** Variables del acento para oscuro (:root) y claro. */
export function paletteCss(name: PaletteName): string {
  const [fill, ink, dark, light, hover] = PALETTES[name];
  const l = name === 'mono' ? ['#1d1d1f', '#ffffff', '#1d1d1f', '#3a3a3d'] : [fill, ink, light, hover];
  return (
    `html:root{--ui-accent:${fill};--ui-accent-ink:${ink};--ui-accent-text:${dark};--ui-accent-hover:${hover}}` +
    `html:root[data-theme=light]{--ui-accent:${l[0]};--ui-accent-ink:${l[1]};--ui-accent-text:${l[2]};--ui-accent-hover:${l[3]}}`
  );
}
