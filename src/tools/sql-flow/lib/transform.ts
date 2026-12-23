// ============================================================================
// Transformaciones que trabajan sobre tokens, no sobre el texto plano.
// ----------------------------------------------------------------------------
// Minificar y comentar/descomentar con expresiones regulares es justo lo que
// rompía la versión anterior: cualquier `--`, coma o palabra clave dentro de
// una cadena o de un comentario se trataba como sintaxis. Partiendo del token
// stream, un literal es intocable por construcción.
// ============================================================================

import { tokenize, type Token } from './tokenizer';

const WORDLIKE = new Set(['keyword', 'type', 'function', 'identifier', 'number', 'param', 'variable']);
/** Caracteres que, pegados, formarían otro operador (`-` + `-` = comentario). */
const STICKY = /[-+*/<>=!|&~^%:@#]/;

export interface MinifyOptions {
  /** Fuera por defecto: en una query minificada un comentario de línea se come el resto. */
  stripComments: boolean;
}

/**
 * Deja la consulta en una sola línea sin espacios superfluos, conservando
 * intactos literales e identificadores citados.
 */
export function minify(sql: string, options: MinifyOptions = { stripComments: true }): string {
  const { tokens } = tokenize(sql);
  let out = '';
  let prev: Token | null = null;

  for (const token of tokens) {
    if (token.kind === 'whitespace') continue;
    if (token.kind === 'comment') {
      if (options.stripComments) continue;
      // Un comentario de línea sin salto detrás anularía todo lo que venga
      // después, así que al conservarlo se convierte en comentario de bloque.
      const body = token.text.replace(/^(--|#)\s?/, '').replace(/\*\//g, '* /');
      const text = token.text.startsWith('/*') ? token.text : `/* ${body} */`;
      out += (out && !out.endsWith(' ') ? ' ' : '') + text + ' ';
      prev = null;
      continue;
    }

    if (prev && needsSpace(prev, token)) out += ' ';
    out += token.text;
    prev = token;
  }

  return out.replace(/\s+;/g, ';').trim();
}

function needsSpace(prev: Token, next: Token): boolean {
  const a = prev.text[prev.text.length - 1];
  const b = next.text[0];
  if (WORDLIKE.has(prev.kind) && WORDLIKE.has(next.kind)) return true;
  // `SELECT'x'` es válido en algún dialecto pero ilegible y frágil.
  if (WORDLIKE.has(prev.kind) && (next.kind === 'string' || next.kind === 'quoted-identifier')) return true;
  if ((prev.kind === 'string' || prev.kind === 'quoted-identifier') && WORDLIKE.has(next.kind)) return true;
  if (STICKY.test(a) && STICKY.test(b)) return true;
  return false;
}

/**
 * Sustituye los parámetros por los valores que haya escrito el usuario.
 * Sólo toca tokens `param`/`variable`, así que un `:algo` dentro de una cadena
 * se queda como está.
 */
export function fillParams(sql: string, values: Record<string, string>): string {
  const { tokens } = tokenize(sql);
  let out = '';
  let positional = 0;
  for (const token of tokens) {
    let value: string | undefined;
    if (token.kind === 'param' || token.kind === 'variable') {
      // Los `?` se numeran igual que en analyze(), para que cada uno tenga su
      // propio valor en vez de compartir todos la misma casilla.
      const key = token.text === '?' ? `?${++positional}` : token.text;
      value = values[key];
    }
    out += value === undefined || value === '' ? token.text : value;
  }
  return out;
}

/** Moves the comma to the start of the next line, outside texts and comments. */
export function commasFirst(sql: string): string {
  const lines = sql.split('\n'), last = new Map<number, number>();
  for (const k of tokenize(sql).tokens) if (k.kind !== 'whitespace') last.set(k.line - 1, k.text === ',' ? k.col - 1 : -1);
  for (let i = lines.length - 2; i >= 0; i--) {
    const at = last.get(i) ?? -1, next = lines[i + 1]; if (at < 0 || !next?.trim() || /^\s*(--|\/\*)/.test(next)) continue;
    const pad = next.length - next.trimStart().length; lines[i] = lines[i].slice(0, at) + lines[i].slice(at + 1); lines[i + 1] = `${' '.repeat(Math.max(0, pad - 2))}, ${next.trimStart()}`;
  }
  return lines.map(l => l.trimEnd()).join('\n');
}
/** Pulls the query out of source code: quotes, line joins and written-out line breaks. */
export function fromCode(text: string): string | null {
  const t = text.trim(); if (!/^(?:[\w$.\s:]+=\s*)?[rbf$@]{0,2}(["'`])/.test(t) || !/["'`]\s*\)?\s*;?$/.test(t)) return null;
  const body = t.replace(/^[\w$.\s:]+=\s*/, ''), parts: string[] = [], re = /"""([\s\S]*?)"""|\'\'\'([\s\S]*?)\'\'\'|`((?:\\.|[^`\\])*)`|"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'/g; let m: RegExpExecArray | null, end = 0;
  while ((m = re.exec(body))) { if (!/^[\s+.&_,()rbf$@\\]*$/.test(body.slice(end, m.index))) return null; parts.push(m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5] ?? ''); end = re.lastIndex; }
  if (!parts.length || !/^[\s;)]*$/.test(body.slice(end))) return null;
  const sql = parts.join(/\n|\\n|\s$/.test(parts[0]) || parts.length === 1 ? '' : ' ').replace(/\\(n|r|t|.)/g, (_, c: string) => (c === 'n' ? '\n' : c === 'r' ? '' : c === 't' ? '\t' : c));
  return /^\s*(select|with|insert|update|delete|create|alter|drop|merge|exec|call|begin|explain)\b/i.test(sql) ? sql.trim() : null;
}
