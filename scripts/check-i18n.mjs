#!/usr/bin/env node
// Textos que usa cada herramienta rehecha y que faltan en su diccionario (o en los comunes).
//   node scripts/check-i18n.mjs [herramienta…] [--unused]
import fs from 'node:fs';
import path from 'node:path';
const read = (p) => new Function('return (' + fs.readFileSync(p, 'utf8').replace(/^\uFEFF?\s*export\s+default\s*/, '').trim().replace(/;\s*$/, '') + ')')();
const strings = fs.readFileSync('src/sites/strings.ts', 'utf8');
const ui = new Function('return ' + strings.slice(strings.indexOf('= {', strings.indexOf('export const UI')) + 2).replace(/;\s*$/, ''))();
const sites = fs.readFileSync('src/sites/sites.ts', 'utf8');
const ready = [...sites.slice(sites.indexOf('READY')).match(/\[([^\]]*)\]/)[1].matchAll(/'([\w-]+)'/g)].map((m) => m[1]);
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const unused = process.argv.includes('--unused');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : []));
let bad = 0;
for (const slug of args.length ? args : ready) {
  const code = walk(`src/tools/${slug}`).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const used = new Set([...code.matchAll(/\bt\.(\w{3,})/g)].map((m) => m[1]));
  const usedUi = new Set([...code.matchAll(/\bui\.(\w+)/g)].map((m) => m[1]));
  ['ui', 'toLowerCase', 'toUpperCase', 'length', 'trim', 'replace', 'split', 'slice', 'includes', 'startsWith', 'endsWith', 'type', 'content', 'name', 'value', 'text', 'join', 'map', 'filter', 'push', 'stop', 'currentTarget', 'closest', 'tagName', 'get', 'set', 'has', 'match', 'test', 'indexOf'].forEach((k) => used.delete(k));
  const nav = [...(sites.match(new RegExp(`'${slug}': \\{[\\s\\S]*?nav: \\[(.*?)\\],\\n`))?.[1] ?? '').matchAll(/, '(\w+)'\]/g)].map((m) => m[1]);
  nav.forEach((k) => used.add(k));
  for (const lang of Object.keys(ui)) {
    const d = read(`src/locales/${lang}/${slug}.ts`);
    const miss = [...used].filter((k) => !(k in d));
    if (miss.length) { bad++; console.log(`${slug} [${lang}] faltan: ${miss.join(', ')}`); }
    if (lang === 'en' && unused) {
      const rest = Object.keys(d).filter((k) => !used.has(k) && !new RegExp(`['"\`]${k}['"\`]`).test(code) && !/^(seo|site|h1|subtitle|title|description|heroTitle|hero_title|faq|how|step|feat|footer_seo|guide|sections|what|nextStep)/i.test(k));
      if (rest.length) console.log(`${slug} sin usar: ${rest.join(', ')}`);
    }
  }
  const missUi = [...usedUi].filter((k) => !(k in ui.en));
  if (missUi.length) { bad++; console.log(`${slug} comunes que faltan: ${missUi.join(', ')}`); }
}
console.log(bad ? `${bad} problemas` : 'Textos completos');
process.exit(bad ? 1 : 0);
