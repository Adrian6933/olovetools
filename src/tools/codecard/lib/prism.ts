import type { Grammar, Token } from 'prismjs';
import { needsOf } from './langs';

const PARTS = import.meta.glob('/node_modules/prismjs/components/prism-{bash,c,csharp,cpp,clojure,css,clike,dart,diff,docker,elixir,erlang,fsharp,gdscript,git,glsl,go,graphql,groovy,haskell,hcl,markup,markup-templating,http,ini,java,javascript,json,jsx,julia,kotlin,latex,less,lua,makefile,markdown,matlab,nginx,objectivec,ocaml,perl,php,powershell,protobuf,python,r,regex,ruby,rust,scala,scss,solidity,sql,swift,shell-session,toml,tsx,typescript,vim,wgsl,yaml,zig}.js');
type Core = typeof import('prismjs');
let core: Promise<Core> | null = null, prism: Core | null = null; const parts = new Map<string, Promise<unknown>>();
const part = (id: string) => { let p = parts.get(id); if (!p) { p = PARTS[`/node_modules/prismjs/components/prism-${id}.js`]?.() ?? Promise.resolve(); parts.set(id, p); } return p; };
/** The grammars write on a global, and one that comes before what it needs breaks. */
export async function loadLang(id: string): Promise<void> {
  core ??= (async () => { (globalThis as { Prism?: unknown }).Prism = { manual: true, disableWorkerMessageHandler: true }; const m = await import('prismjs'), p = ((m as { default?: Core }).default ?? m) as Core; p.manual = true; (globalThis as { Prism?: unknown }).Prism = p; return prism = p; })(); await core; for (const d of needsOf(id)) await part(d); if (id) await part(id);
}
export const hasLang = (id: string): boolean => !!prism?.languages[id];

export interface Piece { s: string; names: string[] }
const names = (k: Token): string[] => [k.type, ...(Array.isArray(k.alias) ? k.alias : k.alias ? [k.alias] : [])];
/** The code cut in lines, each piece with the names of its token from the inside out. */
export function toLines(code: string, id: string): Piece[][] {
  const g = prism?.languages[id] as Grammar | undefined; let tokens: Array<string | Token> = [code]; if (g) try { tokens = prism!.tokenize(code, g); } catch { /* without colours */ } const out: Piece[][] = [[]];
  const walk = (k: string | Token | Array<string | Token>, n: string[]): void => { if (typeof k === 'string') k.split('\n').forEach((s, i) => { if (i) out.push([]); if (s) out[out.length - 1].push({ s, names: n }); }); else if (Array.isArray(k)) k.forEach(x => walk(x, n)); else walk(k.content as string, [...names(k), ...n]); }; walk(tokens, []); return out;
}
