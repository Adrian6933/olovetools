import { simplify } from '../../drawsnap/lib/geometry';
import { pressureFor } from '../../drawsnap/lib/stroke';
import type { Desk } from './desk';
import { align, around, between, boxOf, grown, holds, meets, moved, newId, pick, route, sticky, stretched, withInside } from './geo';
import { textSize } from './look';
import { NOTE, type End, type Item, type Kind, type Rect, type Spot } from './types';

export type Grip = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'from' | 'to';
export type Way = 'top' | 'right' | 'bottom' | 'left';
const CORNERS: Grip[] = ['nw', 'ne', 'se', 'sw'], CURSOR: Record<Grip, string> = { nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize', n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', from: 'grab', to: 'grab' };
const DRAWS = new Set(['pen', 'marker', 'eraser', 'laser']), WRITES = new Set<Kind>(['note', 'box', 'oval', 'diamond', 'text', 'frame', 'arrow']);
export const PORT = 24;

/** The rectangle drawn around the selection. */
export const marked = (desk: Desk): Rect | null => { const list = desk.chosen; return list.length ? grown(around(list.map(i => boxOf(i, desk.find))), 6 / desk.view.k) : null; };
/** The round points to pull from, in the board's measures. */
export function grips(desk: Desk): { grip: Grip; at: Spot }[] {
  const list = desk.chosen, r = marked(desk);
  if (!r || desk.editing) return [];
  if (list.length === 1 && list[0].kind === 'arrow') { const b = route(list[0], desk.find); return [{ grip: 'from', at: b.a }, { grip: 'to', at: b.b }]; }
  if (list.every(i => i.kind === 'arrow')) return [];
  return CORNERS.map(grip => ({ grip, at: { x: grip.includes('w') ? r.x : r.x + r.w, y: grip.includes('n') ? r.y : r.y + r.h } }));
}
/** Points around a lone item to draw an arrow from. */
export function ports(desk: Desk): { way: Way; at: Spot }[] {
  const [i, more] = desk.chosen, r = marked(desk);
  if (!i || more || !r || desk.editing || i.kind === 'arrow' || i.kind === 'pen' || i.kind === 'frame') return [];
  const g = PORT / desk.view.k, x = r.x + r.w / 2, y = r.y + r.h / 2;
  return [{ way: 'top', at: { x, y: r.y - g } }, { way: 'right', at: { x: r.x + r.w + g, y } }, { way: 'bottom', at: { x, y: r.y + r.h + g } }, { way: 'left', at: { x: r.x - g, y } }];
}

type P = Spot & { p: number };
/** Reads a shape held still at the end of the stroke: a line, a circle, a square or a diamond. */
export function guess(pts: Spot[]): 'line' | 'oval' | 'box' | 'diamond' | null {
  if (pts.length < 6) return null;
  const first = pts[0], last = pts[pts.length - 1], b = around(pts.map(p => ({ ...p, w: 0, h: 0 })));
  let length = 0, area = 0;
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; if (i < pts.length - 1) length += Math.hypot(q.x - p.x, q.y - p.y); area += p.x * q.y - q.x * p.y; });
  const open = Math.hypot(last.x - first.x, last.y - first.y);
  if (open > length * 0.92) return 'line';
  if (open > length * 0.2 || b.w < 20 || b.h < 20) return null;
  const full = Math.abs(area) / 2 / (b.w * b.h);
  return full > 0.87 ? 'box' : full > 0.66 ? 'oval' : full > 0.4 ? 'diamond' : null;
}

interface Act { move: (p: Spot, e: PointerEvent) => void; up: (p: Spot, e: PointerEvent) => void; cancel: () => void }

/** Turns what fingers, mouse and pen do on the board into changes. */
export function listen(el: HTMLElement, desk: Desk): () => void {
  const down = new Map<number, Spot>();
  let act: Act | null = null, pinch: { d: number; c: Spot } | null = null, space = false, penSeen = false, tapped = { at: 0, x: 0, y: 0 };
  const local = (e: { clientX: number; clientY: number }): Spot => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const board = (e: { clientX: number; clientY: number }): Spot => { const s = local(e); return desk.toBoard(s.x, s.y); };
  const reach = (px: number) => px / desk.view.k;

  const panning = (e: PointerEvent): Act => { let last = local(e); el.style.cursor = 'grabbing'; return { move: (_, ev) => { const s = local(ev); desk.pan(s.x - last.x, s.y - last.y); last = s; }, up: () => { el.style.cursor = ''; desk.tell(); }, cancel: () => desk.tell() }; };

  /** Sticks to its neighbours unless Ctrl is held. */
  const guided = (r: Rect, mine: Set<string>, free: boolean) => {
    if (free) return { dx: 0, dy: 0, guides: [] };
    const seen = desk.seen;
    return align(r, desk.items.filter(i => !mine.has(i.id) && i.kind !== 'arrow' && i.kind !== 'pen' && meets(i, seen)), reach(6));
  };

  function moving(start: Spot, e: PointerEvent, wasOnly: string | null): Act {
    let ids = withInside(desk.selected, desk.items, desk.find), from = desk.items, off = false;
    const whole = () => around(from.filter(i => ids.has(i.id) && i.kind !== 'arrow'));
    let box = whole();
    const begin = () => {
      off = true;
      desk.hold();
      if (e.altKey) { const list = desk.copies(from.filter(i => ids.has(i.id)), 0, 0); desk.live([...from, ...list]); desk.selected = new Set(list.map(i => i.id)); ids = desk.selected; from = desk.items; box = whole(); }
    };
    return {
      move: (p, ev) => {
        if (!off && Math.hypot(p.x - start.x, p.y - start.y) < reach(4)) return;
        if (!off) begin();
        let dx = p.x - start.x, dy = p.y - start.y;
        if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
        const g = guided({ ...box, x: box.x + dx, y: box.y + dy }, ids, ev.ctrlKey || ev.metaKey || ev.shiftKey);
        desk.over.guides = g.guides;
        desk.live(from.map(i => (ids.has(i.id) ? moved(i, dx + g.dx, dy + g.dy) : i)));
      },
      up: () => { desk.over.guides = []; if (off) desk.drop(); else if (wasOnly && WRITES.has(desk.find(wasOnly)?.kind ?? 'pen')) desk.write(wasOnly); },
      cancel: () => { desk.over.guides = []; desk.letGo(); },
    };
  }

  function stretching(grip: Grip, start: Spot): Act {
    const from = desk.items, ids = withInside(desk.selected, from, desk.find), list = from.filter(i => ids.has(i.id)), a = around(desk.chosen.map(i => boxOf(i, desk.find))), only = desk.chosen.length === 1 ? desk.chosen[0] : null;
    if (only?.kind === 'frame') return framing(only, grip, start);
    const locked = !only || only.kind === 'image' || only.kind === 'text' || only.kind === 'pen', x0 = grip.includes('w') ? a.x + a.w : a.x, y0 = grip.includes('n') ? a.y + a.h : a.y, sx = grip.includes('w') ? -1 : 1, sy = grip.includes('n') ? -1 : 1;
    desk.hold();
    return {
      move: (p, ev) => {
        const dx = (p.x - start.x) * sx, dy = (p.y - start.y) * sy, least = 12;
        if (only?.kind === 'text' && (grip === 'e' || grip === 'w')) { const w = Math.max(20, a.w + dx), n = textSize({ ...only, wide: true, w }, desk.ruler); return desk.live(from.map(i => (i.id === only.id ? { ...n, x: sx < 0 ? x0 - w : a.x } : i))); }
        let w = grip === 'n' || grip === 's' ? a.w : Math.max(least, a.w + dx), h = grip === 'e' || grip === 'w' ? a.h : Math.max(least, a.h + dy);
        if (locked !== ev.shiftKey && grip.length === 2) { const k = Math.max(w / Math.max(1, a.w), h / Math.max(1, a.h)); w = a.w * k; h = a.h * k; }
        const b: Rect = { x: sx < 0 ? x0 - w : x0, y: sy < 0 ? y0 - h : y0, w, h }, done = new Map(list.map(i => [i.id, stretched(i, a, b)]));
        desk.live(from.map(i => done.get(i.id) ?? i));
      },
      up: () => desk.drop(), cancel: () => desk.letGo(),
    };
  }
  /** A frame changes size around what it holds, without touching it. */
  function framing(frame: Item, grip: Grip, start: Spot): Act {
    const from = desk.items;
    desk.hold();
    return { move: p => { const dx = p.x - start.x, dy = p.y - start.y, l = grip.includes('w') ? dx : 0, u = grip.includes('n') ? dy : 0, w = Math.max(80, frame.w + (grip.includes('e') ? dx : -l)), h = Math.max(80, frame.h + (grip.includes('s') ? dy : -u)); desk.live(from.map(i => (i.id === frame.id ? { ...i, x: grip.includes('w') ? frame.x + frame.w - w : frame.x, y: grip.includes('n') ? frame.y + frame.h - h : frame.y, w, h } : i))); }, up: () => desk.drop(), cancel: () => desk.letGo() };
  }

  const endAt = (p: Spot, not?: string): End => { const i = sticky(desk.items.filter(x => x.id !== not), p, reach(10)); desk.over.aim = i?.id ?? null; return i ? { ...p, on: i.id } : p; };
  function pulling(arrow: Item, which: 'from' | 'to'): Act {
    const from = desk.items;
    desk.hold();
    return { move: p => { const e = endAt(p, arrow[which === 'from' ? 'to' : 'from']?.on); desk.live(from.map(i => (i.id === arrow.id ? { ...i, [which]: e } : i))); }, up: () => { desk.over.aim = null; desk.drop(); }, cancel: () => { desk.over.aim = null; desk.letGo(); } };
  }
  function drawingArrow(start: Spot, first: End, tapped?: () => void): Act {
    const from = desk.items, line = desk.born('arrow', { ...start, w: 0, h: 0 }, { from: first, to: start });
    let far = false;
    desk.hold();
    return {
      move: (p, e) => { if (!far && Math.hypot(p.x - start.x, p.y - start.y) < reach(8)) return; far = true; let to = endAt(p, first.on); if (e.shiftKey && !to.on) to = straight(start, p); desk.live([...from, { ...line, to }]); },
      up: p => { desk.over.aim = null; if (!far) { desk.letGo(); return tapped?.(); } const to = desk.find(line.id)?.to, source = first.on ? desk.find(first.on) : undefined; if (tapped && source && !to?.on) { desk.letGo(); return desk.branch(source, 'right', p); } desk.tool = 'select'; desk.selected = new Set([line.id]); desk.drop(); },
      cancel: () => { desk.over.aim = null; desk.letGo(); },
    };
  }
  const straight = (a: Spot, b: Spot): Spot => { const l = Math.hypot(b.x - a.x, b.y - a.y), turn = Math.round(Math.atan2(b.y - a.y, b.x - a.x) / (Math.PI / 12)) * (Math.PI / 12); return { x: a.x + Math.cos(turn) * l, y: a.y + Math.sin(turn) * l }; };

  function placing(kind: Kind, start: Spot): Act {
    const from = desk.items, base = desk.born(kind, { ...start, w: 1, h: 1 }), usual = kind === 'note' ? [NOTE, NOTE] : kind === 'frame' ? [640, 400] : [180, kind === 'diamond' ? 140 : 100];
    let far = false;
    desk.hold();
    const put = (r: Rect) => desk.live([...from, kind === 'text' ? textSize({ ...base, ...r, wide: far, h: base.h }, desk.ruler) : { ...base, ...r }]);
    return {
      move: (p, e) => {
        if (!far && Math.hypot(p.x - start.x, p.y - start.y) < reach(8)) return;
        far = true;
        const r = between(start, p), m = Math.max(r.w, r.h);
        if ((kind === 'note') !== e.shiftKey && kind !== 'text' && kind !== 'frame') { r.w = r.h = m; if (p.x < start.x) r.x = start.x - m; if (p.y < start.y) r.y = start.y - m; }
        put(r);
      },
      up: () => {
        const now = far ? desk.find(base.id)! : null;
        if (!now || (kind !== 'text' && (now.w < 24 || now.h < 24))) { far = false; put(kind === 'text' ? { ...start, y: start.y - base.h / 2, w: base.w, h: base.h } : { x: start.x - usual[0] / 2, y: start.y - usual[1] / 2, w: usual[0], h: usual[1] }); }
        desk.tool = 'select';
        desk.selected = new Set([base.id]);
        if (kind === 'frame') { desk.drop(); desk.write(base.id); } else { desk.editing = base.id; desk.tell(); }
      },
      cancel: () => desk.letGo(),
    };
  }

  function inking(first: PointerEvent): Act {
    const from = desk.items, marker = desk.tool === 'marker', pts: P[] = [], id = newId();
    let when = first.timeStamp, still: ReturnType<typeof setTimeout> | undefined, done: Item | null = null;
    desk.hold();
    const add = (e: PointerEvent) => { const p = board(e), o = pts.at(-1), dt = Math.max(1, e.timeStamp - when), speed = o ? (Math.hypot(p.x - o.x, p.y - o.y) * desk.view.k) / dt : 0; when = e.timeStamp; if (!o || Math.hypot(p.x - o.x, p.y - o.y) > reach(1)) pts.push({ ...p, p: pressureFor(e.pointerType, e.pressure, speed, o?.p ?? 0.6) }); };
    const item = (list: P[]): Item => { const b = around(list.map(p => ({ ...p, w: 0, h: 0 }))); return desk.born('pen', b, { id, marker, pts: list.flatMap(p => [p.x - b.x, p.y - b.y, p.p]) }); };
    const show = (i: Item) => desk.live([...from, i]);
    // Holding still at the end asks for the clean shape.
    const settle = () => { const what = guess(pts), { x, y, w, h } = item(pts), b = { x, y, w, h }; if (!what || marker) return; done = what === 'line' ? desk.born('arrow', b, { id, from: pts[0], to: pts.at(-1)!, heads: 'none', route: 'straight' }) : desk.born(what, b, { id, fill: 'none' }); show(done); };
    add(first);
    show(item(pts));
    return {
      move: (p, e) => {
        if (done) return;
        if (e.shiftKey) { const q = straight(pts[0], p); pts.splice(1); pts.push({ ...q, p: 0.6 }); }
        else { const before = pts.length; for (const c of e.getCoalescedEvents?.() ?? []) add(c); if (pts.length === before) add(e); if (pts.length === before) return; }
        clearTimeout(still);
        still = setTimeout(settle, 550);
        show(item(pts));
      },
      up: () => { clearTimeout(still); if (!done) show(item(pts.length > 4 ? simplify(pts, reach(0.35)) : pts)); desk.drop(); },
      cancel: () => { clearTimeout(still); desk.letGo(); },
    };
  }
  function erasing(first: Spot): Act {
    let last = first;
    const rub = (p: Spot) => { const steps = Math.ceil(Math.hypot(p.x - last.x, p.y - last.y) / reach(8)) || 1; for (let k = 1; k <= steps; k++) { const q = { x: last.x + ((p.x - last.x) * k) / steps, y: last.y + ((p.y - last.y) * k) / steps }, i = pick(desk.items.filter(x => !desk.over.doomed.has(x.id)), q, reach(8), desk.find); if (i) desk.over.doomed.add(i.id); } last = p; desk.draw(); };
    rub(first);
    return { move: rub, up: () => { const ids = desk.over.doomed; desk.over.doomed = new Set(); desk.remove(ids); desk.draw(); }, cancel: () => { desk.over.doomed = new Set(); desk.draw(); } };
  }
  const pointing = (): Act => { const add = (p: Spot) => { desk.over.trail.push({ ...p, at: performance.now() }); desk.draw(); }; return { move: add, up: () => undefined, cancel: () => undefined }; };
  function banding(start: Spot, keep: Set<string>): Act {
    return { move: p => { const b = between(start, p); desk.over.band = b; desk.selected = new Set([...keep, ...desk.items.filter(i => { const r = boxOf(i, desk.find); return i.kind === 'frame' ? holds(b, r) && holds(b, { x: r.x + r.w, y: r.y + r.h }) : meets(b, r); }).map(i => i.id)]); desk.draw(); }, up: () => { desk.over.band = null; desk.tell(); }, cancel: () => { desk.over.band = null; desk.tell(); } };
  }

  /** The grip under a point: the round ones first, then the edges. */
  function gripAt(p: Spot, touch: boolean): Grip | null {
    const all = grips(desk), near = all.find(g => Math.hypot(g.at.x - p.x, g.at.y - p.y) <= reach(touch ? 18 : 10));
    if (near) return near.grip;
    const r = marked(desk);
    if (!r || all.length !== 4 || Math.min(r.w, r.h) < reach(36)) return null;
    const edge = reach(touch ? 10 : 5), only = desk.chosen.length === 1 ? desk.chosen[0].kind : null, inX = p.x > r.x && p.x < r.x + r.w, inY = p.y > r.y && p.y < r.y + r.h;
    if (only === 'image' || only === 'pen') return null;
    if (inY && Math.abs(p.x - r.x) < edge) return 'w';
    if (inY && Math.abs(p.x - r.x - r.w) < edge) return 'e';
    if (only !== 'text' && inX && Math.abs(p.y - r.y) < edge) return 'n';
    return only !== 'text' && inX && Math.abs(p.y - r.y - r.h) < edge ? 's' : null;
  }
  const portAt = (p: Spot, touch: boolean) => ports(desk).find(q => Math.hypot(q.at.x - p.x, q.at.y - p.y) <= reach(touch ? 18 : 11));

  function begin(e: PointerEvent, p: Spot): Act | null {
    const touch = e.pointerType === 'touch', tool = desk.tool;
    if (e.button === 1 || space || tool === 'hand' || (touch && penSeen && DRAWS.has(tool))) return panning(e);
    if (e.button) return null;
    if (tool === 'pen' || tool === 'marker') return inking(e);
    if (tool === 'eraser') return erasing(p);
    if (tool === 'laser') return pointing();
    if (tool === 'arrow') return drawingArrow(p, endAt(p));
    if (tool !== 'select' && tool !== 'image') return placing(tool, p);
    const port = portAt(p, touch), only = desk.chosen[0];
    if (port) return drawingArrow(port.at, { ...port.at, on: only.id }, () => desk.branch(desk.find(only.id)!, port.way));
    const grip = gripAt(p, touch);
    if (grip === 'from' || grip === 'to') return pulling(only, grip);
    if (grip) return stretching(grip, p);
    const hit = pick(desk.items, p, reach(touch ? 12 : 6), desk.find);
    if (!hit) {
      const r = marked(desk);
      if (r && desk.selected.size > 1 && holds(r, p)) return moving(p, e, null);
      const kept = e.shiftKey ? new Set(desk.selected) : new Set<string>();
      if (desk.selected.size !== kept.size) desk.select(kept);
      return touch ? panning(e) : banding(p, kept);
    }
    const only1 = desk.selected.size === 1 && desk.selected.has(hit.id) && !e.shiftKey;
    if (e.shiftKey) { const s = new Set(desk.selected); if (!s.delete(hit.id)) s.add(hit.id); desk.select(s); } else if (!desk.selected.has(hit.id)) desk.select([hit.id]);
    return moving(p, e, only1 ? hit.id : null);
  }

  const onDown = (e: PointerEvent) => {
    if (e.target !== el) return;
    e.preventDefault();
    if (document.activeElement instanceof HTMLElement && document.activeElement !== el) document.activeElement.blur();
    el.focus({ preventScroll: true });
    el.setPointerCapture(e.pointerId);
    if (e.pointerType === 'pen') penSeen = true;
    down.set(e.pointerId, local(e));
    if (down.size === 2) { act?.cancel(); act = null; const [a, b] = [...down.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), c: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }; return; }
    if (down.size > 2) return;
    const editing = desk.editing;
    if (editing) desk.write(null);
    const p = board(e), now = performance.now(), twice = now - tapped.at < 350 && Math.hypot(e.clientX - tapped.x, e.clientY - tapped.y) < 24;
    tapped = { at: twice ? 0 : now, x: e.clientX, y: e.clientY };
    if (twice && desk.tool === 'select' && !e.button) {
      const hit = pick(desk.items, p, reach(8), desk.find);
      if (hit) { if (WRITES.has(hit.kind)) desk.write(hit.id); } else { act = placing('text', p); act.up(p, e); act = null; }
      return;
    }
    act = begin(e, p);
  };
  const onMove = (e: PointerEvent) => {
    if (!down.has(e.pointerId)) { if (e.pointerType !== 'touch') hover(e); return; }
    down.set(e.pointerId, local(e));
    if (pinch && down.size >= 2) {
      const [a, b] = [...down.values()], d = Math.hypot(a.x - b.x, a.y - b.y), c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      desk.pan(c.x - pinch.c.x, c.y - pinch.c.y);
      desk.zoom((desk.view.k * d) / Math.max(1, pinch.d), c.x, c.y);
      pinch = { d, c };
      return;
    }
    act?.move(board(e), e);
  };
  const onUp = (e: PointerEvent) => {
    if (!down.delete(e.pointerId)) return;
    if (pinch) { if (!down.size) { pinch = null; desk.tell(); } return; }
    const now = act;
    act = null;
    if (e.type === 'pointercancel') now?.cancel(); else now?.up(board(e), e);
  };
  const hover = (e: PointerEvent) => {
    const p = board(e), { tool } = desk;
    if (tool === 'laser') { desk.over.trail.push({ ...p, at: performance.now() }); desk.draw(); }
    if (tool === 'arrow') { const was = desk.over.aim; endAt(p); if (was !== desk.over.aim) desk.draw(); }
    const grip = tool === 'select' ? gripAt(p, false) : null;
    el.style.cursor = space || tool === 'hand' ? 'grab' : tool !== 'select' ? (tool === 'text' ? 'text' : 'crosshair') : portAt(p, false) ? 'pointer' : grip ? CURSOR[grip] : pick(desk.items, p, reach(6), desk.find) ? 'move' : 'default';
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const s = local(e), unit = e.deltaMode === 1 ? 32 : 1;
    if (e.ctrlKey || e.metaKey) desk.zoom(desk.view.k * Math.exp(-Math.max(-60, Math.min(60, e.deltaY * unit)) / 110), s.x, s.y);
    else { desk.pan(-(e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * unit, e.shiftKey && !e.deltaX ? 0 : -e.deltaY * unit); }
  };
  const onKey = (e: KeyboardEvent) => { if (e.key !== ' ' || (e.target as HTMLElement).closest?.('input, textarea, button, a, select')) return; space = e.type === 'keydown'; if (el.matches(':hover, :focus')) e.preventDefault(); el.style.cursor = space ? 'grab' : ''; };
  const list: [EventTarget, string, (e: any) => void, AddEventListenerOptions?][] = [[el, 'pointerdown', onDown], [el, 'pointermove', onMove], [el, 'pointerup', onUp], [el, 'pointercancel', onUp], [el, 'wheel', onWheel, { passive: false }], [window, 'keydown', onKey], [window, 'keyup', onKey]];
  list.forEach(([on, n, f, o]) => on.addEventListener(n, f, o));
  return () => list.forEach(([on, n, f]) => on.removeEventListener(n, f));
}
