import fs from 'node:fs';
import path from 'node:path';

const files = (dir) => fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(dir, e.name)] : [])) : [];
const KIT = path.join('src', 'components', 'ui'), LOOK_IN = [path.join('src', 'components'), path.join('src', 'tools')];
const find = (from, to) => [`${to}.tsx`, `${to}.ts`, path.join(to, 'index.ts'), to].map((x) => path.join(path.dirname(from), x)).find((x) => fs.existsSync(x) && fs.statSync(x).isFile());

/**
 * Todo el código de una herramienta que pide textos: su carpeta y las piezas de
 * src/components y de otras herramientas que importa. El kit de interfaz queda
 * fuera porque sus textos son los comunes.
 */
export function toolCode(slug) {
  const seen = new Set(), queue = files(path.join('src', 'tools', slug));
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    for (const [, to] of fs.readFileSync(file, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) {
      const next = find(file, to);
      if (next && !next.startsWith(KIT) && LOOK_IN.some((d) => next.startsWith(d + path.sep))) queue.push(next);
    }
  }
  return [...seen].map((f) => fs.readFileSync(f, 'utf8')).join('\n');
}
