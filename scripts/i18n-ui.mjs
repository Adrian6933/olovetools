#!/usr/bin/env node
// Añade textos comunes (t.ui) en los 9 idiomas: node scripts/i18n-ui.mjs <archivo>
// Mismo formato que i18n-add.mjs: clave|en|es|fr|de|pt|ru|hi|ja|zh
import fs from 'node:fs';
const P = 'src/sites/strings.ts';
const LANGS = ['en', 'es', 'fr', 'de', 'pt', 'ru', 'hi', 'ja', 'zh'];
let src = fs.readFileSync(P, 'utf8');
const ui = new Function('return ' + src.slice(src.indexOf('= {', src.indexOf('export const UI')) + 2).replace(/;\s*$/, ''))();
const rows = fs.readFileSync(process.argv[2], 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((l) => l.split('|').map((x) => x.trim()));
const bad = rows.filter((r) => r.length !== 10);
if (bad.length) { console.error('Columnas mal:', bad.map((r) => r[0])); process.exit(1); }
for (const r of rows) LANGS.forEach((l, i) => { ui[l][r[0]] = r[i + 1]; });
const keys = Object.keys(ui.en);
const body = LANGS.map((l) => `  ${l}: {\n${keys.map((k) => `    ${k}: ${JSON.stringify(ui[l][k])},`).join('\n')}\n  },`).join('\n');
fs.writeFileSync(P, `/** Textos comunes de todas las webs (armazón y controles). Llegan a las islas como \`t.ui\`. */\nexport type UiStrings = Record<\n${keys.map((k) => `  | '${k}'`).join('\n')},\n  string\n>;\n\nexport const UI: Record<string, UiStrings> = {\n${body}\n};\n`);
console.log(`${keys.length} textos comunes`);
