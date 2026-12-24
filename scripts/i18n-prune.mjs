#!/usr/bin/env node
// Quita de los 9 idiomas las claves que ya no usa ni la interfaz ni la página de una herramienta rehecha.
//   node scripts/i18n-prune.mjs <herramienta>
import fs from 'node:fs';
import { toolCode } from './tool-code.mjs';
const slug = process.argv[2];
const code = toolCode(slug);
const PAGE = /^(title|name|h1|seoH1|siteLead|seo_title|seo_description|seoKeywords|faq|faqTitle|howTitle|featuresTitle|whatTitle|whatText[123]|sections|seo_title_exact|(step|feat)\d+(Title|Text)|nextStepTitle)$/;
const sites = fs.readFileSync('src/sites/sites.ts', 'utf8'), at = sites.indexOf(`  '${slug}': {`);
const menu = new Set([...(sites.slice(at, sites.indexOf('\n  },', at)).match(/nav: \[(.*)\],/)?.[1] ?? '').matchAll(/, ?'(\w+)'\]/g)].map((m) => m[1]));
const prefixes = [...code.matchAll(/t\[`([^`$]+)\$/g)].map((m) => m[1]);
// Bloques de la página antigua: su sitio lo ocupan stepN y featN.
const OLD = /^(steps|features|featureList|howSteps|how|howItWorks|guideSteps|formats|hero|shortcuts|description|subtitle|badge)$/;
// La página nueva cuenta tres pasos y cuatro ventajas; lo que pase de ahí es de la antigua.
const EXTRA = /^(step[4-9]|feat([5-9]|1\d))(Title|Text)$/;
// `clave_f` y `clave_n` son la misma frase en otro género.
const used = (k, d = {}) => (!d.step1Title && /^(guide|how)(Title|Steps)$/.test(k)) || (/_[fn]$/.test(k) && used(k.slice(0, -2))) || PAGE.test(k) || menu.has(k) || prefixes.some((p) => k.startsWith(p)) || new RegExp(`(^|[^\\w$])${k.replace(/[$.*+?^{}()|[\]\\]/g, '\\$&')}([^\\w$]|$)`).test(code);
let gone = new Set();
for (const lang of ['en', 'es', 'fr', 'de', 'pt', 'ru', 'hi', 'ja', 'zh']) {
  const p = `src/locales/${lang}/${slug}.ts`;
  const d = new Function('return (' + fs.readFileSync(p, 'utf8').replace(/^\uFEFF?\s*export\s+default\s*/, '').trim().replace(/;\s*$/, '') + ')')();
  for (const k of Object.keys(d)) if (!used(k, d) || EXTRA.test(k) || (d.siteLead && d.step1Title && OLD.test(k) && !new RegExp(`\\bt\\.${k}\\b`).test(code))) { delete d[k]; gone.add(k); }
  fs.writeFileSync(p, 'export default ' + JSON.stringify(d, null, 2) + ';\n');
}
console.log(`${slug}: ${gone.size} claves fuera`);
