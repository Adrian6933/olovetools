// Código de una herramienta, incluidos los componentes que toma prestados de otras.
import fs from 'node:fs';
import path from 'node:path';
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : []));
export function toolCode(slug) {
  const own = `src/tools/${slug}/`, seen = new Set(), queue = walk(own);
  const out = [];
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const code = fs.readFileSync(file, 'utf8');
    out.push(code);
    for (const [, spec] of code.matchAll(/from '(\.[^']+)'/g)) {
      const base = path.join(path.dirname(file), spec);
      if (!base.startsWith('src/tools/') || base.startsWith(own)) continue;
      const hit = [`${base}.tsx`, `${base}.ts`].find((p) => fs.existsSync(p));
      if (hit) queue.push(hit);
    }
  }
  return out.join('\n');
}
