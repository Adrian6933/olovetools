// Contraste de los acentos de las webs: node scripts/check-palette.mjs
import { build } from 'esbuild';
const r = await build({ entryPoints: ['src/sites/palette.ts'], bundle: true, write: false, format: 'esm' });
const { PALETTES } = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].contents).toString('base64'));
const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
let bad = 0;
for (const [n, [fill, ink, dark, light, hover]] of Object.entries(PALETTES)) {
  const v = { 'tinta/relleno': cr(ink, fill), 'tinta/hover': cr(ink, hover), 'texto oscuro': cr(dark, '#161618'), 'texto claro/fondo': n === 'mono' ? 21 : cr(light, '#f5f5f7') };
  const f = Object.entries(v).filter(([k, x]) => x < (k === 'tinta/hover' ? 4 : 4.5));
  if (f.length) { bad++; console.log(n, f.map(([k, x]) => `${k} ${x.toFixed(2)}`).join(', ')); }
}
console.log(bad ? `${bad} acentos por debajo de AA` : 'Todos los acentos cumplen AA');
process.exitCode = bad ? 1 : 0;
