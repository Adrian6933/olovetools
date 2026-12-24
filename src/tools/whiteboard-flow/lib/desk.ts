import { around, boxOf, center, grown, holds, meets, moved, newId, tidy, withInside, type Finder, type Guide } from './geo';
import { textSize } from './look';
import { rulerFor } from './paint';
import { EMPTY, LETTERS, NOTE, PEN, type Doc, type Item, type Kind, type Pen, type Rect, type Spot, type Tool, type View } from './types';

const DEEP = 200, BARS = { top: 56, bottom: 64 };
export const BARE = { top: 0, bottom: 0 };
/** What is on the screen but is not part of the board. */
export interface Over { guides: Guide[]; band: Rect | null; doomed: Set<string>; trail: (Spot & { at: number })[]; aim: string | null }

/**
 * The board and everything done to it. The drawing reads it straight away on
 * every frame; the buttons are told only when something they show has changed.
 */
export class Desk {
  doc: Doc = EMPTY;
  view: View = { x: 0, y: 0, k: 1 };
  tool: Tool = 'select';
  pen: Pen = PEN;
  selected = new Set<string>();
  editing: string | null = null;
  over: Over = { guides: [], band: null, doomed: new Set(), trail: [], aim: null };
  size = { w: 1, h: 1 };
  version = 0;
  private past: Doc[] = [];
  private next: Doc[] = [];
  private held: Doc | null = null;
  private byId = new Map<string, Item>();
  private ears = new Set<() => void>();
  private eyes = new Set<() => void>();

  subscribe = (f: () => void): (() => void) => { this.ears.add(f); return () => this.ears.delete(f); };
  /** Asks to be told to draw again. */
  look = (f: () => void): (() => void) => { this.eyes.add(f); return () => this.eyes.delete(f); };
  snapshot = (): number => this.version;
  find: Finder = id => this.byId.get(id);
  draw = (): void => this.eyes.forEach(f => f());
  tell = (): void => { this.version++; this.ears.forEach(f => f()); this.draw(); };

  get items(): Item[] { return this.doc.items; }
  get chosen(): Item[] { return this.items.filter(i => this.selected.has(i.id)); }
  get canUndo(): boolean { return this.past.length > 0; }
  get canRedo(): boolean { return this.next.length > 0; }
  get ruler() { return rulerFor(this.doc.hand); }

  private put(doc: Doc): void { this.doc = doc; this.byId = new Map(doc.items.map(i => [i.id, i])); }
  /** Starts something that will be a single step to undo. */
  hold(): void { this.held ??= this.doc; }
  /** Shows a change while it is being made. */
  live(items: Item[]): void { this.put({ ...this.doc, items }); this.draw(); }
  drop(): void { if (this.held && this.held !== this.doc) { this.past = [...this.past.slice(-DEEP), this.held]; this.next = []; } this.held = null; this.tell(); }
  letGo(): void { if (this.held) this.put(this.held); this.held = null; this.tell(); }
  change(items: Item[]): void { this.hold(); this.live(items); this.drop(); }
  each(f: (i: Item) => Item, ids = this.selected): void { this.change(this.items.map(i => (ids.has(i.id) ? f(i) : i))); }

  load(doc: Doc, view?: View): void { this.put(doc); this.past = []; this.next = []; this.held = null; this.selected = new Set(); this.editing = null; if (view) this.view = view; else this.fit(); this.tell(); }
  private jump(doc: Doc, from: Doc[], to: Doc[]): [Doc[], Doc[]] { const now = this.doc; this.put(doc); this.selected = new Set([...this.selected].filter(id => this.byId.has(id))); this.editing = null; this.held = null; return [from, [...to, now]]; }
  undo = (): void => { const doc = this.past.at(-1); if (doc) { [this.past, this.next] = this.jump(doc, this.past.slice(0, -1), this.next); this.tell(); } };
  redo = (): void => { const doc = this.next.at(-1); if (doc) { [this.next, this.past] = this.jump(doc, this.next.slice(0, -1), this.past); this.tell(); } };

  use(tool: Tool): void { this.write(null); this.tool = tool; if (tool !== 'select') this.selected = new Set(); this.over.trail = []; this.tell(); }
  select(ids: Iterable<string>): void { this.selected = new Set(ids); this.tell(); }
  /** Opens or closes the letters of an item. What was left empty goes away. */
  write(id: string | null): void {
    const before = this.editing ? this.find(this.editing) : undefined;
    if (this.editing === id) return;
    this.editing = null;
    if (before) {
      const text = before.text.replace(/\s+$/, '');
      if (before.kind === 'text' && !text.trim()) { this.put({ ...this.doc, items: this.items.filter(i => i.id !== before.id) }); this.selected.delete(before.id); }
      else if (text !== before.text) this.put({ ...this.doc, items: this.items.map(i => (i.id === before.id ? { ...i, text } : i)) });
    }
    // A text that came and went without a letter leaves no step to undo.
    const same = this.held && this.held.items.length === this.items.length && this.held.items.every((i, k) => i === this.items[k]);
    if (same) this.letGo(); else if (this.held) this.drop();
    if (id) { this.hold(); this.editing = id; this.selected = new Set([id]); }
    this.tell();
  }
  type(text: string): void { this.live(this.items.map(i => { if (i.id !== this.editing) return i; const n = { ...i, text }; return n.kind === 'text' ? textSize(n, this.ruler) : n; })); this.tell(); }

  /** A new item as the pen is now. */
  born(kind: Kind, at: Rect, more: Partial<Item> = {}): Item {
    const { ink, fill, size, dash, route, heads } = this.pen, base: Item = { id: newId(), kind, ...at, ink, size, text: '' };
    if (kind === 'note') return { ...base, ink: ink === 'ink' ? 'yellow' : ink, ...more };
    if (kind === 'arrow') return { ...base, dash, route, heads, ...more };
    if (kind === 'text') return textSize({ ...base, px: LETTERS[size], ...more }, this.ruler);
    return kind === 'pen' || kind === 'image' || kind === 'frame' ? { ...base, ...more } : { ...base, fill, dash, ...more };
  }
  add(items: Item[], choose = true): void { this.write(null); if (choose) { this.tool = 'select'; this.selected = new Set(items.map(i => i.id)); } this.change([...this.items, ...items]); }

  /** Adds things that came from outside, next to everything when there is no room in the middle. */
  bring(items: Item[]): void {
    const r = around(items), taken = this.items.some(i => i.kind !== 'arrow' && meets(i, r)), a = this.all, list = taken ? items.map(i => moved(i, a.x + a.w + 60 - r.x, 0)) : items;
    this.add(list);
    if (taken || items.length > 4) this.fit();
  }
  /** Changes the look of what is selected, and of what comes next. */
  dressUp(part: Partial<Pen>): void {
    this.pen = { ...this.pen, ...part };
    if (!this.selected.size) return this.tell();
    this.each(i => {
      const n: Item = { ...i, ...('ink' in part && { ink: part.ink! }), ...('size' in part && { size: part.size! }) };
      if (i.kind === 'box' || i.kind === 'oval' || i.kind === 'diamond') { if ('fill' in part) n.fill = part.fill; if ('dash' in part) n.dash = part.dash; }
      if (i.kind === 'arrow') { if ('dash' in part) n.dash = part.dash; if ('route' in part) n.route = part.route; if ('heads' in part) n.heads = part.heads; }
      return i.kind === 'text' && 'size' in part ? textSize({ ...n, px: LETTERS[part.size!] }, this.ruler) : n;
    });
  }
  setHand(hand: boolean): void { this.hold(); this.put({ hand, items: this.items }); this.put({ hand, items: this.items.map(i => (i.kind === 'text' ? textSize(i, this.ruler) : i)) }); this.drop(); }

  /** Takes items away, and the arrows that were stuck to them. */
  without(ids: Set<string>): Item[] { return this.items.filter(i => !ids.has(i.id) && !(i.from?.on && ids.has(i.from.on)) && !(i.to?.on && ids.has(i.to.on))); }
  remove = (ids = this.selected): void => { if (!ids.size) return; const rest = this.without(ids); this.selected = new Set(); this.editing = null; this.change(rest); };
  clear(): void { this.selected = new Set(); this.editing = null; this.change([]); }

  /** Copies with names of their own; arrows keep hold only of what came with them. */
  copies(list: Item[], dx = 24, dy = 24): Item[] {
    const names = new Map(list.map(i => [i.id, newId()])), end = (e: Item['from']) => e && (e.on && names.has(e.on) ? { ...e, on: names.get(e.on) } : { x: e.x + dx, y: e.y + dy });
    return list.map(i => { const p = i.kind === 'arrow' ? boxOf(i, this.find) : i; return { ...moved(i, dx, dy), id: names.get(i.id)!, ...(i.from && { from: end(i.from.on && !names.has(i.from.on) ? { x: p.x, y: p.y } : i.from) }), ...(i.to && { to: end(i.to.on && !names.has(i.to.on) ? { x: p.x + p.w, y: p.y + p.h } : i.to) }) }; });
  }
  /** The selection with what its frames carry. */
  carried(): Item[] { const ids = withInside(this.selected, this.items, this.find); return this.items.filter(i => ids.has(i.id)); }
  duplicate = (): void => { const list = this.copies(this.carried()); if (list.length) this.add(list); };
  nudge(dx: number, dy: number): void { const ids = withInside(this.selected, this.items, this.find); this.each(i => moved(i, dx, dy), ids); }
  stack(front: boolean): void { const mine = this.chosen, rest = this.items.filter(i => !this.selected.has(i.id)); this.change(front ? [...rest, ...mine] : [...mine, ...rest]); }
  tidy = (): void => { const done = new Map(tidy(this.chosen.filter(i => i.kind !== 'arrow' && i.kind !== 'pen')).map(i => [i.id, i])); this.change(this.items.map(i => done.get(i.id) ?? i)); };
  alignTo(side: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom'): void {
    const a = around(this.chosen.filter(i => i.kind !== 'arrow'));
    this.each(i => (i.kind === 'arrow' ? i : moved(i, side === 'left' ? a.x - i.x : side === 'right' ? a.x + a.w - i.x - i.w : side === 'center' ? a.x + a.w / 2 - i.x - i.w / 2 : 0, side === 'top' ? a.y - i.y : side === 'bottom' ? a.y + a.h - i.y - i.h : side === 'middle' ? a.y + a.h / 2 - i.y - i.h / 2 : 0)));
  }

  /** One more like this one next to it, joined with an arrow: how a map of ideas grows. */
  branch(from: Item, way: 'right' | 'bottom' | 'left' | 'top', at?: Spot): void {
    const w = from.kind === 'text' || from.kind === 'image' ? NOTE : from.w, h = from.kind === 'text' || from.kind === 'image' ? NOTE / 2 : from.h, gap = 90, side = way === 'right' || way === 'left', kind = from.kind === 'text' || from.kind === 'image' ? 'box' : from.kind;
    const r: Rect = at ? { x: at.x - w / 2, y: at.y - h / 2, w, h } : { x: from.x + (way === 'right' ? from.w + gap : way === 'left' ? -w - gap : (from.w - w) / 2), y: from.y + (way === 'bottom' ? from.h + gap : way === 'top' ? -h - gap : (from.h - h) / 2), w, h };
    // Steps aside while the place is taken, first down, or right for the ones below.
    for (let n = 0; n < 60 && this.items.some(i => i.kind !== 'arrow' && i.kind !== 'frame' && i.kind !== 'pen' && i.x < r.x + r.w && r.x < i.x + i.w && i.y < r.y + r.h && r.y < i.y + i.h); n++) { if (side) r.y += h + 24; else r.x += w + 24; }
    const child: Item = { ...from, id: newId(), kind, ...r, text: '', ...(kind === 'box' && from.kind !== 'box' && { fill: 'soft' as const, px: undefined, file: undefined }) }, line = this.born('arrow', { x: 0, y: 0, w: 0, h: 0 }, { ink: this.pen.ink, size: 2, from: { ...center(from), on: from.id }, to: { ...center(child), on: child.id } });
    this.write(null);
    this.change([...this.items, line, child]);
    this.show(child);
    this.write(child.id);
  }

  toBoard = (x: number, y: number): Spot => ({ x: (x - this.view.x) / this.view.k, y: (y - this.view.y) / this.view.k });
  get seen(): Rect { const a = this.toBoard(0, 0), b = this.toBoard(this.size.w, this.size.h); return { ...a, w: b.x - a.x, h: b.y - a.y }; }
  /** Zooms leaving still the point under the fingers. */
  zoom(k: number, x = this.size.w / 2, y = this.size.h / 2): void { const n = Math.min(8, Math.max(0.05, k)), r = n / this.view.k; this.view = { k: n, x: x - (x - this.view.x) * r, y: y - (y - this.view.y) * r }; this.tell(); }
  pan(dx: number, dy: number): void { this.view = { ...this.view, x: this.view.x + dx, y: this.view.y + dy }; this.draw(); }
  /** The view that shows a rectangle whole, clear of the bars unless there are none. */
  viewOf(r: Rect, most = 1.25, pad = 24, bars = BARS): View { const w = this.size.w - pad * 2, h = this.size.h - pad * 2 - bars.top - bars.bottom, k = Math.min(most, Math.max(0.05, Math.min(w / Math.max(1, r.w), h / Math.max(1, r.h)))); return { k, x: this.size.w / 2 - (r.x + r.w / 2) * k, y: pad + bars.top + h / 2 - (r.y + r.h / 2) * k }; }
  get all(): Rect { return around(this.items.map(i => { const b = boxOf(i, this.find); return i.kind === 'frame' ? grown(b, 16) : b; })); }
  fit = (): void => { this.view = this.items.length ? this.viewOf(this.all) : { x: this.size.w / 2, y: this.size.h / 2, k: 1 }; this.tell(); };
  /** Moves the board only when the item is out of sight. */
  show(i: Rect): void { const s = this.seen; if (holds(s, i) && holds(s, { x: i.x + i.w, y: i.y + i.h })) return; this.view = { ...this.view, x: this.size.w / 2 - (i.x + i.w / 2) * this.view.k, y: this.size.h / 2 - (i.y + i.h / 2) * this.view.k }; this.tell(); }
}
