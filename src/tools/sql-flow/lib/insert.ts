import { parseTable } from '../../../lib/table';
export type Engine = 'postgresql' | 'mysql' | 'sqlite' | 'transactsql' | 'plsql';
export interface InsertOptions { table: string; engine: Engine; header: boolean; create: boolean; blankNull: boolean; each: boolean }
export interface Built { sql: string; rows: number; columns: Array<{ name: string; type: string }> }
type Kind = 'int' | 'big' | 'num' | 'bool' | 'date' | 'time' | 'text';
const NAMES: Record<Engine, Record<Exclude<Kind, 'text'>, string>> = {
  postgresql: { int: 'INTEGER', big: 'BIGINT', num: 'NUMERIC', bool: 'BOOLEAN', date: 'DATE', time: 'TIMESTAMP' }, mysql: { int: 'INT', big: 'BIGINT', num: 'DECIMAL(18, 4)', bool: 'BOOLEAN', date: 'DATE', time: 'DATETIME' },
  sqlite: { int: 'INTEGER', big: 'INTEGER', num: 'REAL', bool: 'INTEGER', date: 'TEXT', time: 'TEXT' }, transactsql: { int: 'INT', big: 'BIGINT', num: 'DECIMAL(18, 4)', bool: 'BIT', date: 'DATE', time: 'DATETIME2' }, plsql: { int: 'NUMBER(10)', big: 'NUMBER(19)', num: 'NUMBER', bool: 'NUMBER(1)', date: 'DATE', time: 'TIMESTAMP' },
};
const kindOf = (v: string): Kind => (/^(true|false)$/i.test(v) ? 'bool' : /^-?(0|[1-9]\d{0,17})$/.test(v) ? (Math.abs(+v) > 2147483647 ? 'big' : 'int') : /^-?(0|[1-9]\d*)\.\d+$/.test(v) ? 'num' : /^\d{4}-(0\d|1[0-2])-([0-2]\d|3[01])$/.test(v) ? 'date' : /^\d{4}-\d\d-\d\d[ T]\d\d:\d\d(:\d\d(\.\d+)?)?$/.test(v) ? 'time' : 'text');
const widen = (a: Kind | null, b: Kind): Kind => { if (!a || a === b) return b; const n: Kind[] = ['int', 'big', 'num'], i = n.indexOf(a), j = n.indexOf(b); if (i >= 0 && j >= 0) return n[Math.max(i, j)]; return (a === 'date' && b === 'time') || (a === 'time' && b === 'date') ? 'time' : 'text'; };
const RESERVED = new Set('user order group table select from where index key date desc asc limit check default column primary references values'.split(' '));
const name = (s: string, i: number) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '').replace(/^(\d)/, '_$1') || `column_${i + 1}`;
const quote = (s: string, e: Engine) => (/^[a-z_][a-z0-9_]*$/.test(s) && !RESERVED.has(s) ? s : e === 'mysql' ? `\`${s.replace(/`/g, '``')}\`` : e === 'transactsql' ? `[${s.replace(/]/g, ']]')}]` : `"${s.replace(/"/g, '""')}"`);
/** Turns a table into the statements that create it and fill it. */
export function buildInsert(text: string, o: InsertOptions): Built {
  const all = parseTable(text); if (!all.length) return { sql: '', rows: 0, columns: [] };
  const width = Math.max(...all.map(r => r.length)), head = o.header ? all[0] : [], data = o.header ? all.slice(1) : all, used = new Map<string, number>();
  const cols = Array.from({ length: width }, (_, i) => { let n = name(head[i] ?? '', i); const k = used.get(n) ?? 0; used.set(n, k + 1); if (k) n = `${n}_${k + 1}`; let kind: Kind | null = null, max = 0; for (const r of data) { const v = r[i] ?? ''; if (!v) continue; if (kind !== 'text') kind = widen(kind, kindOf(v)); max = Math.max(max, v.length); } const k2 = kind ?? 'text'; const size = [50, 100, 255, 1000].find(x => x >= max), type = k2 !== 'text' ? NAMES[o.engine][k2] : o.engine === 'postgresql' || o.engine === 'sqlite' ? 'TEXT' : o.engine === 'transactsql' ? `NVARCHAR(${size ?? 'MAX'})` : o.engine === 'plsql' ? (size ? `VARCHAR2(${size})` : 'CLOB') : size ? `VARCHAR(${size})` : 'TEXT'; return { name: n, kind: k2, type }; });
  const table = o.table.split('.').map(p => quote(p.trim() || 'my_table', o.engine)).join('.'), list = cols.map(c => quote(c.name, o.engine)), text1 = (s: string) => `${o.engine === 'transactsql' && /[^\x00-\x7f]/.test(s) ? 'N' : ''}'${(o.engine === 'mysql' ? s.replace(/\\/g, '\\\\') : s).replace(/'/g, "''")}'`;
  const cell = (v: string, k: Kind) => (!v ? (o.blankNull || k !== 'text' ? 'NULL' : "''") : k === 'int' || k === 'big' || k === 'num' ? v : k === 'bool' ? (o.engine === 'postgresql' || o.engine === 'mysql' ? v.toUpperCase() : /true/i.test(v) ? '1' : '0') : o.engine === 'plsql' && k !== 'text' ? `${k === 'date' ? 'DATE' : 'TIMESTAMP'} '${v.replace('T', ' ')}'` : text1(v));
  const out: string[] = []; if (o.create) out.push(`CREATE TABLE ${table} (\n${cols.map((c, i) => `  ${list[i]} ${c.type}`).join(',\n')}\n);`);
  const values = data.map(r => `(${cols.map((c, i) => cell(r[i] ?? '', c.kind)).join(', ')})`), start = `INSERT INTO ${table} (${list.join(', ')})`;
  if (o.each || o.engine === 'plsql') for (const v of values) out.push(`${start} VALUES ${v};`); else for (let i = 0; i < values.length; i += 1000) out.push(`${start}\nVALUES\n  ${values.slice(i, i + 1000).join(',\n  ')};`);
  return { sql: out.join(o.each ? '\n' : '\n\n'), rows: data.length, columns: cols };
}
