import { center, holds, newId, rows } from './geo';
import { FILLS, INKS, KINDS, ROUTES, SIZES, type Doc, type End, type Item } from './types';

const one = <T,>(list: readonly T[], v: unknown, other: T): T => (list.includes(v as T) ? (v as T) : other);
const num = (v: unknown, most = 1e6): number | null => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= most ? v : null);
const end = (v: any): End | undefined => { const x = num(v?.x), y = num(v?.y); return x === null || y === null ? undefined : { x, y, ...(typeof v.on === 'string' && { on: v.on }) }; };

/** Reads a board from outside and keeps only what makes sense. */
export function revive(raw: any): Doc | null {
  if (!raw || !Array.isArray(raw.items) || raw.items.length > 5000) return null;
  const items: Item[] = [], ids = new Set<string>();
  for (const r of raw.items) {
    const x = num(r?.x), y = num(r?.y), w = num(r?.w, 1e5), h = num(r?.h, 1e5);
    if (x === null || y === null || w === null || h === null || w < 0 || h < 0 || !KINDS.includes(r.kind) || typeof r.id !== 'string' || ids.has(r.id)) continue;
    const i: Item = { id: r.id, kind: r.kind, x, y, w, h, ink: one(INKS, r.ink, 'ink'), size: one(SIZES, r.size, 2), text: typeof r.text === 'string' ? r.text.slice(0, 20_000) : '' };
    if (r.kind === 'pen') { if (!Array.isArray(r.pts) || r.pts.length < 3 || r.pts.length % 3 || r.pts.some((v: unknown) => num(v) === null)) continue; i.pts = r.pts; i.marker = !!r.marker; }
    if (r.kind === 'arrow') { i.from = end(r.from); i.to = end(r.to); if (!i.from || !i.to) continue; i.route = one(ROUTES, r.route, 'curve'); i.heads = one(['end', 'both', 'none'] as const, r.heads, 'end'); }
    if (r.kind === 'image') { if (typeof r.file !== 'string') continue; i.file = r.file; }
    if (r.kind === 'text') { i.px = Math.min(1000, Math.max(4, num(r.px) ?? 22)); i.wide = !!r.wide; }
    if (r.kind === 'box' || r.kind === 'oval' || r.kind === 'diamond') i.fill = one(FILLS, r.fill, 'soft');
    if (r.dash) i.dash = true;
    ids.add(i.id);
    items.push(i);
  }
  for (const i of items) for (const k of ['from', 'to'] as const) if (i[k]?.on && !ids.has(i[k]!.on!)) i[k] = { x: i[k]!.x, y: i[k]!.y };
  return items.length ? { items, hand: !!raw.hand } : null;
}

const round = (v: number) => Math.round(v * 10) / 10;
/** The board with short numbers, for a link or a file. */
export function slim(doc: Doc, images = true): Doc {
  const spot = (e?: End) => e && { x: round(e.x), y: round(e.y), ...(e.on && { on: e.on }) };
  return { hand: doc.hand, items: doc.items.filter(i => images || i.kind !== 'image').map(i => ({ ...i, x: round(i.x), y: round(i.y), w: round(i.w), h: round(i.h), ...(i.pts && { pts: i.pts.map((v, k) => (k % 3 === 2 ? Math.round(v * 100) / 100 : round(v))) }), ...(i.from && { from: spot(i.from) }), ...(i.to && { to: spot(i.to) }) })) };
}

/** Boards from when there were only notes in three columns. `names` titles them. */
export function fromOld(raw: any, names: Record<string, string>): Doc | null {
  if (!raw || !Array.isArray(raw.nodes) || !raw.nodes.length) return null;
  const inks: Record<string, string> = { slate: 'grey', purple: 'violet' }, nodes = raw.nodes.filter((n: any) => n && typeof n.text === 'string' && n.kind !== 'image');
  const items: any[] = nodes.map((n: any) => ({ id: String(n.id ?? newId()), kind: 'note', x: Number(n.x) || 0, y: Number(n.y) || 0, w: Number(n.w) || 208, h: Number(n.h) || 132, ink: inks[n.color] ?? n.color, size: 1, text: n.text }));
  if (raw.layout !== 'free') ['todo', 'inprogress', 'done'].forEach((c, k) => { const mine = nodes.filter((n: any) => n.column === c); if (mine.length) items.unshift({ id: newId(), kind: 'frame', x: k * 264 - 24, y: -24, w: 256, h: Math.max(...nodes.map((n: any) => (Number(n.y) || 0) + (Number(n.h) || 132))) + 48, ink: 'ink', size: 2, text: names[c] ?? '' }); });
  for (const e of Array.isArray(raw.edges) ? raw.edges : []) items.push({ id: String(e.id ?? newId()), kind: 'arrow', x: 0, y: 0, w: 0, h: 0, ink: 'ink', size: 2, text: '', from: { x: 0, y: 0, on: e.from }, to: { x: 0, y: 0, on: e.to } });
  return revive({ items });
}

/** What is written, as a list: a heading for each frame and a line for each note. */
export function toText(items: Item[]): string {
  const said = items.filter(i => i.text.trim() && i.kind !== 'arrow' && i.kind !== 'frame'), used = new Set<string>();
  const list = (l: Item[]) => rows(l).flat().map(i => { used.add(i.id); return `- ${i.text.trim().replace(/\n/g, '\n  ')}`; }).join('\n');
  const parts = rows(items.filter(i => i.kind === 'frame')).flat().map(f => { const mine = said.filter(i => !used.has(i.id) && holds(f, center(i))); return mine.length || f.text ? `## ${f.text}\n\n${list(mine)}`.trim() : ''; });
  return `${[list(said.filter(i => !used.has(i.id))), ...parts].filter(Boolean).join('\n\n')}\n`;
}
/** Lines pasted from somewhere else, without their bullets or numbers. */
export const toLines = (text: string): string[] => text.split(/\r?\n/).map(l => l.replace(/^\s*(?:[-*•–]|\d+[.)]|\[[ x]\])\s+/i, '').trim()).filter(Boolean);
