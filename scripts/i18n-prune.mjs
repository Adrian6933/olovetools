#!/usr/bin/env node
// Quita de los 9 idiomas las claves que ya no usa ni la interfaz ni la página de una herramienta rehecha.
//   node scripts/i18n-prune.mjs <herramienta>
import fs from 'node:fs';
import path from 'node:path';
const slug = process.argv[2];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : []));
const code = walk(`src/tools/${slug}`).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const PAGE = /^(title|name|h1|seoH1|siteLead|seo_title|seo_description|seoKeywords|faq|faqTitle|howTitle|featuresTitle|whatTitle|sections|(step|feat)\d+(Title|Text)|nextStepTitle)$/;
const prefixes = [...code.matchAll(/t\[`([^`$]+)\$/g)].map((m) => m[1]);
// Bloques de la página antigua: su sitio lo ocupan stepN y featN.
const OLD = /^(steps|features|featureList|howSteps|how|howItWorks|guideSteps|formats|hero|shortcuts|description|subtitle|badge)$/;
const used = (k) => PAGE.test(k) || prefixes.some((p) => k.startsWith(p)) || new RegExp(`(^|[^\\w$])${k.replace(/[$.*+?^{}()|[\]\\]/g, '\\$&')}([^\\w$]|$)`).test(code);
let gone = new Set();
for (const lang of ['en', 'es', 'fr', 'de', 'pt', 'ru', 'hi', 'ja', 'zh']) {
  const p = `src/locales/${lang}/${slug}.ts`;
  const d = new Function('return (' + fs.readFileSync(p, 'utf8').replace(/^\uFEFF?\s*export\s+default\s*/, '').trim().replace(/;\s*$/, '') + ')')();
  for (const k of Object.keys(d)) if (!used(k) || (d.siteLead && d.step1Title && OLD.test(k))) { delete d[k]; gone.add(k); }
  fs.writeFileSync(p, 'export default ' + JSON.stringify(d, null, 2) + ';\n');
}
console.log(`${slug}: ${gone.size} claves fuera`);
