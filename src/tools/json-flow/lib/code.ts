import type { CodeLang } from '../../../components/ui';
import type { JsonNode } from '../types';
import { toXml, toYaml } from './convert';
import { toGo, toJsonSchema, toTypeScript } from './schema';
import { printJsonLines } from './serialize';
import { buildTable, toDelimited } from './table';

interface S { type?: string | string[]; properties?: Record<string, S>; required?: string[]; items?: S; anyOf?: S[] }
const pascal = (n: string) => { const c = n.replace(/[^A-Za-z0-9]+(.)?/g, (_, x: string | undefined) => (x ? x.toUpperCase() : '')), h = c.charAt(0).toUpperCase() + c.slice(1); return /^[A-Za-z]/.test(h) ? h : `Type${h}`; };
const single = (n: string) => (/ies$/i.test(n) ? `${n.slice(0, -3)}y` : /(ss|sh|ch|x|z)es$/i.test(n) ? n.slice(0, -2) : /(ss|us|is)$/i.test(n) ? n : n.replace(/s$/i, '')), ident = (n: string) => /^[A-Za-z_$][\w$]*$/.test(n);
const split = (s: S): { kind: string; nullable: boolean } => { const t = Array.isArray(s.type) ? s.type : [s.type ?? (s.anyOf ? 'union' : 'any')]; return { kind: t.find(x => x !== 'null') ?? 'null', nullable: t.includes('null') }; };
const shape = (root: JsonNode): S => JSON.parse(toJsonSchema(root)) as S;

export function toZod(root: JsonNode): string {
  const z = (s: S, pad: string): string => { const { kind, nullable } = split(s); let out: string;
    if (kind === 'object') out = `z.object({\n${Object.entries(s.properties ?? {}).map(([k, v]) => `${pad}  ${ident(k) ? k : JSON.stringify(k)}: ${z(v, `${pad}  `)}${s.required?.includes(k) ? '' : '.optional()'},`).join('\n')}\n${pad}})`;
    else if (kind === 'array') out = `z.array(${s.items && (s.items.type || s.items.anyOf) ? z(s.items, pad) : 'z.unknown()'})`; else if (kind === 'union') out = `z.union([${s.anyOf!.map(x => z(x, pad)).join(', ')}])`;
    else out = kind === 'integer' ? 'z.number().int()' : kind === 'null' ? 'z.null()' : ['string', 'number', 'boolean'].includes(kind) ? `z.${kind}()` : 'z.unknown()';
    return nullable && kind !== 'null' ? `${out}.nullable()` : out; };
  return `import { z } from 'zod';\n\nexport const rootSchema = ${z(shape(root), '')};\n\nexport type Root = z.infer<typeof rootSchema>;\n`;
}
/** Classes for languages that need every object to have a name. */
function classes(root: JsonNode, word: Record<string, string>, list: (t: string) => string, maybe: (t: string) => string, write: (name: string, fields: Array<{ key: string; type: string; optional: boolean }>) => string): string {
  const made: string[] = [], names = new Set<string>();
  const of = (s: S, name: string): string => { const { kind, nullable } = split(s); let out: string;
    if (kind === 'object') { let n = pascal(name), i = 2; while (names.has(n)) n = `${pascal(name)}${i++}`; names.add(n); const at = made.push('') - 1; made[at] = write(n, Object.entries(s.properties ?? {}).map(([key, v]) => ({ key, type: of(v, key), optional: !s.required?.includes(key) }))); out = n; }
    else if (kind === 'array') out = list(s.items && (s.items.type || s.items.anyOf) ? of(s.items, single(name)) : word.any); else out = word[kind] ?? word.any;
    return nullable && kind !== 'null' ? maybe(out) : out; };
  const top = of(shape(root), 'Root'); return `${made.reverse().join('\n\n')}${names.has(top) ? '' : `\n\n${top}`}\n`;
}
const snake = (k: string) => k.replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[^A-Za-z0-9]+/g, '_').replace(/^(\d)/, '_$1').toLowerCase();
export const toPython = (root: JsonNode) => `from __future__ import annotations\n\nfrom typing import Any, Optional\n\nfrom pydantic import BaseModel, Field\n\n\n${classes(root, { string: 'str', integer: 'int', number: 'float', boolean: 'bool', any: 'Any', null: 'None' }, t => `list[${t}]`, t => `Optional[${t}]`, (n, f) => `class ${n}(BaseModel):\n${f.map(x => { const plain = snake(x.key), py = /^(class|from|import|def|return|if|else|for|in|is|not|and|or|pass|global|lambda|try|with|as|async|await|yield|del|raise|while|break|continue|none|true|false)$/.test(plain) ? `${plain}_` : plain, type = x.optional && !x.type.startsWith('Optional') ? `Optional[${x.type}]` : x.type; return `    ${py}: ${type}${py !== x.key ? ` = Field(${x.optional ? 'None, ' : ''}alias=${JSON.stringify(x.key)})` : x.optional ? ' = None' : ''}`; }).join('\n') || '    pass'}\n`)}`;
export const toCSharp = (root: JsonNode) => `using System.Text.Json.Serialization;\n\n${classes(root, { string: 'string', integer: 'long', number: 'double', boolean: 'bool', any: 'object', null: 'object' }, t => `List<${t}>`, t => `${t}?`, (n, f) => `public class ${n}\n{\n${f.map(x => `    [JsonPropertyName(${JSON.stringify(x.key)})]\n    public ${x.type}${x.optional && !x.type.endsWith('?') ? '?' : ''} ${pascal(x.key)} { get; set; }`).join('\n\n')}\n}`)}`;
export const toKotlin = (root: JsonNode) => `import kotlinx.serialization.*\n\n${classes(root, { string: 'String', integer: 'Long', number: 'Double', boolean: 'Boolean', any: 'JsonElement', null: 'JsonElement?' }, t => `List<${t}>`, t => `${t}?`, (n, f) => `@Serializable\ndata class ${n}(\n${f.map(x => { const k = x.key.replace(/[^A-Za-z0-9]+(.)?/g, (_, c: string | undefined) => (c ? c.toUpperCase() : '')); return `    ${k !== x.key ? `@SerialName(${JSON.stringify(x.key)}) ` : ''}val ${k}: ${x.type}${x.optional ? `${x.type.endsWith('?') ? '' : '?'} = null` : ''},`; }).join('\n')}\n)`)}`;
export function toSql(root: JsonNode, name = 'data'): string {
  const m = buildTable(root), col = (c: string) => `"${c.replace(/"/g, '""')}"`, val = (v: unknown) => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : typeof v === 'boolean' ? String(v).toUpperCase() : `'${(typeof v === 'object' ? JSON.stringify(v) : String(v)).replace(/'/g, "''")}'`);
  const type = (c: string) => { const v = m.rows.map(r => r[c]).filter(x => x !== null && x !== undefined); return v.length && v.every(x => typeof x === 'number') ? (v.every(x => Number.isInteger(x)) ? 'BIGINT' : 'NUMERIC') : v.length && v.every(x => typeof x === 'boolean') ? 'BOOLEAN' : 'TEXT'; };
  return `CREATE TABLE "${name}" (\n${m.columns.map(c => `  ${col(c)} ${type(c)}`).join(',\n')}\n);\n\nINSERT INTO "${name}" (${m.columns.map(col).join(', ')}) VALUES\n${m.rows.map(r => `  (${m.columns.map(c => val(r[c])).join(', ')})`).join(',\n')};\n`;
}
export type Target = 'yaml' | 'xml' | 'csv' | 'jsonl' | 'sql' | 'ts' | 'zod' | 'python' | 'go' | 'csharp' | 'kotlin' | 'schema';
export const TARGETS: Array<{ id: Target; label: string; ext: string; lang: CodeLang; make: (r: JsonNode) => string }> = [
  { id: 'yaml', label: 'YAML', ext: 'yaml', lang: 'yaml', make: r => toYaml(r) }, { id: 'xml', label: 'XML', ext: 'xml', lang: 'markup', make: r => toXml(r) }, { id: 'csv', label: 'CSV', ext: 'csv', lang: 'bash', make: r => toDelimited(buildTable(r)) },
  { id: 'jsonl', label: 'JSON Lines', ext: 'jsonl', lang: 'json', make: printJsonLines }, { id: 'sql', label: 'SQL', ext: 'sql', lang: 'sql', make: r => toSql(r) }, { id: 'ts', label: 'TypeScript', ext: 'ts', lang: 'typescript', make: r => toTypeScript(r) },
  { id: 'zod', label: 'Zod', ext: 'ts', lang: 'typescript', make: toZod }, { id: 'python', label: 'Python', ext: 'py', lang: 'python', make: toPython }, { id: 'go', label: 'Go', ext: 'go', lang: 'javascript', make: r => toGo(r) }, { id: 'csharp', label: 'C#', ext: 'cs', lang: 'typescript', make: toCSharp },
  { id: 'kotlin', label: 'Kotlin', ext: 'kt', lang: 'typescript', make: toKotlin }, { id: 'schema', label: 'JSON Schema', ext: 'schema.json', lang: 'json', make: r => toJsonSchema(r) },
];
