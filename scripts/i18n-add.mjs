#!/usr/bin/env node
// Añade o cambia textos de una herramienta en los 9 idiomas de una vez.
//   node scripts/i18n-add.mjs <herramienta> <archivo>
// La clave admite rutas: faq.2.a, steps.0.title
// Cada línea: clave|en|es|fr|de|pt|ru|hi|ja|zh   (# comenta, `-clave` la borra)
// Dentro de un texto: \\n es un salto de línea y ¦ una barra vertical
import fs from 'node:fs';
const [slug, file] = process.argv.slice(2);
const LANGS = ['en', 'es', 'fr', 'de', 'pt', 'ru', 'hi', 'ja', 'zh'];
const lines = fs.readFileSync(file, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
const rows = lines.map((l) => (l.startsWith('-') ? [l.slice(1)] : l.split('|').map((x) => x.trim())));
const bad = rows.filter((r) => r.length !== 1 && r.length !== 10);
if (bad.length) { console.error('Líneas con columnas de más o de menos:\n' + bad.map((r) => `${r.length}: ${r.slice(0, 3).join('|')}`).join('\n')); process.exit(1); }
LANGS.forEach((lang, i) => {
  const p = `src/locales/${lang}/${slug}.ts`;
  const src = fs.readFileSync(p, 'utf8').replace(/^\uFEFF?\s*export\s+default\s*/, '').trim().replace(/;\s*$/, '');
  const d = new Function('return (' + src + ')')();
  for (const r of rows) {
    const path = r[0] in d ? [r[0]] : r[0].split('.'), key = path.pop();
    const at = path.reduce((o, k, n) => (o[k] ??= /^\d+$/.test(path[n + 1] ?? key) ? [] : {}), d);
    if (r.length > 1) at[key] = r[i + 1].replace(/\\n/g, '\n').replace(/¦/g, '|');
    else if (Array.isArray(at)) at.splice(Number(key), 1);
    else delete at[key];
  }
  fs.writeFileSync(p, 'export default ' + JSON.stringify(d, null, 2) + ';\n');
});
console.log(`${slug}: ${rows.length} claves en ${LANGS.length} idiomas`);
