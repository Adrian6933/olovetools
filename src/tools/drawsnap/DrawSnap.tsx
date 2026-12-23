import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowUpRight, ArrowUpToLine, Circle, Copy, Download, Eraser, FlipHorizontal2, Highlighter, ImagePlus, Keyboard, Maximize, Minimize, Minus, MousePointer2, Pencil, Redo2, Scan, Settings2, Square, Trash2, Triangle, Type as TypeIcon, Undo2, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Chip, ColorInput, Kbd, MenuItem, NextSteps, NumberInput, Popover, Progress, Row, Segmented, Select, Slider, Switch, Toaster, cx, downloadBlob, toast, useFilePicker } from '../../components/ui';
import { canEncodeMp4, encodeGif, encodeMp4 } from '../../lib/encode';
import type { BgPattern, Board as BoardSize, FreeShape, GeoShape, ImageShape, PendingImage, Pt, Shape, Surface, TextShape, ToolId, Viewport } from './types';
import { BOARD_PRESETS, isFree, isGeo } from './types';
import { boundsOf, constrain, hitTest, scaleShape, simplify, translateShape, unionBounds } from './lib/geometry';
import { pressureFor } from './lib/stroke';
import { SURFACE_COLORS, drawShape, paintPaper, paintShapes, renderToCanvas } from './lib/render';
import { exportSvg } from './lib/svg';
import { getBitmap, loadImageFile, releaseBitmaps } from './lib/images';
import { clearDoc, peekDoc, rehydrateImages, saveDoc, type SavedDoc } from './lib/persist';
import { TRACE_PRESETS } from './lib/trace';
import { imageDataFor, runTrace } from './lib/runTrace';
import { mirrored, type Symmetry } from './lib/symmetry';
import { useHandoffIntake } from '../../lib/useHandoff';

type TraceDetail = 'low' | 'medium' | 'high';

// Everything is stored in board coordinates and painted through a viewport, so
// resizing the window never clips the drawing and the export resolution is a
// deliberate choice instead of whatever the container happened to measure.

const TOOLS: Array<[ToolId, React.ReactNode, string, string]> = [
  ['select', <MousePointer2 />, 'tool_select', 'V'], ['pencil', <Pencil />, 'tool_pencil', 'P'], ['marker', <Highlighter />, 'tool_marker', 'B'], ['eraser', <Eraser />, 'tool_eraser', 'E'],
  ['line', <Minus />, 'tool_line', 'L'], ['arrow', <ArrowUpRight />, 'tool_arrow', 'A'], ['rect', <Square />, 'tool_rect', 'R'], ['ellipse', <Circle />, 'tool_circle', 'O'], ['triangle', <Triangle />, 'tool_triangle', 'G'], ['text', <TypeIcon />, 'tool_text', 'T'],
];

// --------------------------------------------------------------------------
// Document + history
// --------------------------------------------------------------------------
interface DocState {
  shapes: Shape[];
  past: Shape[][];
  future: Shape[][];
}

type DocAction =
  | { type: 'commit'; shapes: Shape[] }
  | { type: 'load'; shapes: Shape[] }
  | { type: 'undo' }
  | { type: 'redo' };

/**
 * History stores arrays of *references* to immutable shapes, not bitmaps: a
 * 1 000-shape board costs about 8 KB per undo step, so 120 steps fit in ~1 MB.
 */
const MAX_HISTORY = 120;

function docReducer(state: DocState, action: DocAction): DocState {
  switch (action.type) {
    case 'commit':
      return {
        shapes: action.shapes,
        past: [...state.past, state.shapes].slice(-MAX_HISTORY),
        future: [],
      };
    case 'load':
      return { shapes: action.shapes, past: [], future: [] };
    case 'undo': {
      if (!state.past.length) return state;
      return {
        shapes: state.past[state.past.length - 1],
        past: state.past.slice(0, -1),
        future: [state.shapes, ...state.future].slice(0, MAX_HISTORY),
      };
    }
    case 'redo': {
      if (!state.future.length) return state;
      return {
        shapes: state.future[0],
        past: [...state.past, state.shapes].slice(-MAX_HISTORY),
        future: state.future.slice(1),
      };
    }
    default:
      return state;
  }
}

const uid = () => `s_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const COLORS = ['#ffffff', '#1d1d1f', '#f43f5e', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#ec4899'];

const PAINT_TOOLS: ToolId[] = ['pencil', 'marker', 'eraser'];
const GEO_TOOLS: ToolId[] = ['line', 'arrow', 'rect', 'ellipse', 'triangle'];

interface LiveOp {
  kind: 'free' | 'geo' | 'move' | 'scale' | 'marquee' | 'objectErase';
  shape?: Shape;
  /** Board-space anchor for the current gesture. */
  origin: { x: number; y: number };
  last?: { x: number; y: number; t: number };
  pressure: number;
  /** Snapshot of the shapes being moved/scaled, keyed by id. */
  originals?: Map<string, Shape>;
  current?: { x: number; y: number };
  /** True for the temporary eraser (Alt / right button). */
  forcedEraser?: boolean;
}

export default function DrawSnap({ lang, t }: ToolProps) {
  const ui = t.ui;
  const [symmetry, setSymmetry] = useState<Symmetry>('off');
  const symRef = useRef(symmetry);
  symRef.current = symmetry;
  const [replay, setReplay] = useState<number | null>(null);
  const [full, setFull] = useState(false);
  const [doc, dispatch] = useReducer(docReducer, { shapes: [], past: [], future: [] });

  // Tool + brush -----------------------------------------------------------
  const [tool, setTool] = useState<ToolId>('pencil');
  const [color, setColor] = useState('#ffffff');
  const [width, setWidth] = useState(6);
  const [opacity, setOpacity] = useState(1);
  const [fill, setFill] = useState(false);
  const [eraserMode, setEraserMode] = useState<'pixel' | 'object'>('pixel');

  // Paper ------------------------------------------------------------------
  const [board, setBoard] = useState<BoardSize>({ w: 1920, h: 1080 });
  const [surface, setSurface] = useState<Surface>('dark');
  const [pattern, setPattern] = useState<BgPattern>('dots');

  // Viewport ---------------------------------------------------------------
  const [view, setView] = useState<Viewport>({ scale: 0.5, tx: 0, ty: 0 });
  const [selection, setSelection] = useState<string[]>([]);

  // Chrome -----------------------------------------------------------------
  const [pending, setPending] = useState<PendingImage | null>(null);
  const [busy, setBusy] = useState(false);
  const [traceDetail, setTraceDetail] = useState<TraceDetail>('medium');
  const [sampleColor, setSampleColor] = useState(false);
  const [keepPhoto, setKeepPhoto] = useState(true);
  const [restorable, setRestorable] = useState<SavedDoc | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [compare, setCompare] = useState(false);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [textEditor, setTextEditor] = useState<{ id?: string; x: number; y: number; value: string } | null>(null);
  const [exportScale, setExportScale] = useState(2);
  const [exportSurface, setExportSurface] = useState<'board' | 'transparent' | 'light'>('board');
  const [exportPattern, setExportPattern] = useState(false);

  // Imperative plumbing ----------------------------------------------------
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ringRef = useRef<HTMLSpanElement>(null);
  const inkRef = useRef<HTMLCanvasElement | null>(null);
  const frameRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const liveRef = useRef<LiveOp | null>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ dist: number; scale: number; cx: number; cy: number } | null>(null);
  const panRef = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);
  const rafRef = useRef<number | null>(null);
  const inkSigRef = useRef('');
  const inkListRef = useRef<Shape[] | null>(null);
  /** Bitmap key of the staged import, so cancelling frees exactly that one. */
  const pendingKeyRef = useRef<string | null>(null);
  const viewRef = useRef(view);
  viewRef.current = view;
  const spaceRef = useRef(spaceHeld);
  spaceRef.current = spaceHeld;

  const visibleShapes = useMemo(
    () => (compare ? doc.shapes.filter(s => s.type === 'image') : doc.shapes),
    [doc.shapes, compare]
  );

  // Read-only snapshot for the imperative renderer. Assigned during render, so
  // it is never a stale mirror of state.
  const renderRef = useRef({ board, surface, pattern, view, shapes: visibleShapes, selection });
  renderRef.current = { board, surface, pattern, view, shapes: visibleShapes, selection };

  const commit = useCallback((shapes: Shape[]) => dispatch({ type: 'commit', shapes }), []);

  const flash = useCallback((message: string) => { toast.info(message); }, []);

  // -------------------------------------------------------------------------
  // Rendering
  // -------------------------------------------------------------------------
  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    const ink = inkRef.current;
    const frame = frameRef.current;
    if (!canvas || !ink || !frame) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { board: bd, surface: sf, pattern: pt, view: vw, shapes, selection: sel } = renderRef.current;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const k = dpr * vw.scale;

    // --- ink layer (committed artwork), rebuilt only when it actually changed
    const sig = `${vw.scale}|${vw.tx}|${vw.ty}|${ink.width}|${ink.height}`;
    const inkCtx = ink.getContext('2d');
    if (inkCtx) {
      const prev = inkListRef.current;
      const appendOnly =
        sig === inkSigRef.current &&
        prev !== null &&
        shapes.length > prev.length &&
        prev.every((s, i) => s === shapes[i]);

      if (appendOnly) {
        inkCtx.setTransform(k, 0, 0, k, dpr * vw.tx, dpr * vw.ty);
        inkCtx.save();
        inkCtx.beginPath();
        inkCtx.rect(0, 0, bd.w, bd.h);
        inkCtx.clip();
        for (const s of shapes.slice(prev.length)) drawShape(inkCtx, s);
        inkCtx.restore();
      } else if (sig !== inkSigRef.current || prev !== shapes) {
        inkCtx.setTransform(1, 0, 0, 1, 0, 0);
        inkCtx.clearRect(0, 0, ink.width, ink.height);
        inkCtx.setTransform(k, 0, 0, k, dpr * vw.tx, dpr * vw.ty);
        inkCtx.save();
        inkCtx.beginPath();
        inkCtx.rect(0, 0, bd.w, bd.h);
        inkCtx.clip();
        paintShapes(inkCtx, shapes);
        inkCtx.restore();
      }
      inkSigRef.current = sig;
      inkListRef.current = shapes;
    }

    // --- live stroke on top of a copy of the ink, so a live eraser cuts ink
    //     without punching a hole through the paper underneath
    const live = liveRef.current;
    let composite: HTMLCanvasElement = ink;
    if (live?.shape) {
      const fctx = frame.getContext('2d');
      if (fctx) {
        fctx.setTransform(1, 0, 0, 1, 0, 0);
        fctx.clearRect(0, 0, frame.width, frame.height);
        fctx.drawImage(ink, 0, 0);
        fctx.setTransform(k, 0, 0, k, dpr * vw.tx, dpr * vw.ty);
        fctx.save();
        fctx.beginPath();
        fctx.rect(0, 0, bd.w, bd.h);
        fctx.clip();
        for (const s of mirrored(live.shape, symRef.current, bd, uid)) drawShape(fctx, s);
        fctx.restore();
        composite = frame;
      }
    }

    // --- paper, artwork, overlay
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(k, 0, 0, k, dpr * vw.tx, dpr * vw.ty);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, bd.w, bd.h);
    ctx.clip();
    paintPaper(ctx, bd, sf, pt);
    ctx.restore();

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(composite, 0, 0);

    ctx.setTransform(k, 0, 0, k, dpr * vw.tx, dpr * vw.ty);

    // Dim everything outside the paper. Ink is clipped to the board (on screen
    // and on export alike), so the edge has to be unmistakable — otherwise a
    // stroke started in the margin just silently disappears.
    ctx.save();
    ctx.beginPath();
    ctx.rect(-1e6, -1e6, 2e6, 2e6);
    ctx.rect(0, 0, bd.w, bd.h);
    const css = getComputedStyle(canvas);
    const accent = css.getPropertyValue('--ui-accent').trim() || '#ff7a59';
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = css.getPropertyValue('--color-ui-bg').trim() || '#000';
    ctx.fill('evenodd');
    ctx.restore();

    ctx.lineWidth = 1 / vw.scale;
    ctx.strokeStyle = 'rgba(128,128,128,0.45)';
    ctx.strokeRect(0, 0, bd.w, bd.h);

    if (symRef.current !== 'off') {
      const n = symRef.current === 'x' ? 1 : symRef.current === 'xy' ? 2 : symRef.current === 'r6' ? 6 : 8;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, bd.w, bd.h);
      ctx.clip();
      ctx.beginPath();
      const r = Math.hypot(bd.w, bd.h);
      for (let i = 0; i < n; i++) {
        const a = n > 2 ? -Math.PI / 2 + ((i + 0.5) * 2 * Math.PI) / n : Math.PI / 2 + (i * Math.PI) / 2;
        const back = n > 2 ? 0 : r;
        ctx.moveTo(bd.w / 2 - Math.cos(a) * back, bd.h / 2 - Math.sin(a) * back);
        ctx.lineTo(bd.w / 2 + Math.cos(a) * r, bd.h / 2 + Math.sin(a) * r);
      }
      ctx.globalAlpha = 0.6;
      ctx.setLineDash([4 / vw.scale, 6 / vw.scale]);
      ctx.strokeStyle = accent;
      ctx.stroke();
      ctx.restore();
    }

    if (sel.length) {
      const picked = shapes.filter(s => sel.includes(s.id));
      const box = unionBounds(picked);
      if (box) {
        ctx.setLineDash([6 / vw.scale, 5 / vw.scale]);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5 / vw.scale;
        ctx.strokeRect(box.x, box.y, box.w, box.h);
        ctx.setLineDash([]);
        const handle = 9 / vw.scale;
        ctx.fillStyle = accent;
        ctx.fillRect(box.x + box.w - handle / 2, box.y + box.h - handle / 2, handle, handle);
      }
    }

    if (live?.kind === 'marquee' && live.current) {
      ctx.setLineDash([5 / vw.scale, 4 / vw.scale]);
      ctx.strokeStyle = accent;
      ctx.fillStyle = 'rgba(140,140,140,0.18)';
      ctx.lineWidth = 1.5 / vw.scale;
      const x = Math.min(live.origin.x, live.current.x);
      const y = Math.min(live.origin.y, live.current.y);
      const w = Math.abs(live.current.x - live.origin.x);
      const h = Math.abs(live.current.y - live.origin.y);
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
      ctx.setLineDash([]);
    }
  }, []);

  /**
   * requestAnimationFrame never fires while the tab reports hidden, which left
   * the canvas blank when the page was opened in a background tab. Painting
   * synchronously in that case costs nothing and fixes it.
   */
  const schedule = useCallback(() => {
    if (rafRef.current !== null) return;
    if (typeof document !== 'undefined' && document.hidden) {
      paint();
      return;
    }
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      paint();
    });
  }, [paint]);

  // Repaint after every state change.
  useEffect(schedule);

  // -------------------------------------------------------------------------
  // Sizing
  // -------------------------------------------------------------------------
  const resize = useCallback(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const rect = wrap.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width === w && canvas.height === h) return;

    canvas.width = w;
    canvas.height = h;
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;

    if (!inkRef.current) inkRef.current = document.createElement('canvas');
    if (!frameRef.current) frameRef.current = document.createElement('canvas');
    inkRef.current.width = w;
    inkRef.current.height = h;
    frameRef.current.width = w;
    frameRef.current.height = h;
    inkSigRef.current = '';
    inkListRef.current = null;
    schedule();
  }, [schedule]);

  const fit = useCallback(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const { board: bd } = renderRef.current;
    const scale = Math.min(rect.width / bd.w, rect.height / bd.h) * 0.94;
    setView({ scale, tx: (rect.width - bd.w * scale) / 2, ty: (rect.height - bd.h * scale) / 2 });
  }, []);

  useEffect(() => {
    resize();
    fit();
    const observer = new ResizeObserver(resize);
    if (wrapRef.current) observer.observe(wrapRef.current);
    // ResizeObserver is throttled to zero in hidden tabs, so keep the plain
    // listener as well instead of trusting one mechanism.
    window.addEventListener('resize', resize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [resize, fit]);

  // Refit when the paper size changes.
  useEffect(() => {
    fit();
  }, [board.w, board.h, fit]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      releaseBitmaps();
    };
  }, []);

  // -------------------------------------------------------------------------
  // Autosave
  // -------------------------------------------------------------------------
  useEffect(() => {
    const saved = peekDoc();
    if (saved) setRestorable(saved);
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      saveDoc({ board, surface, pattern, shapes: doc.shapes });
    }, 1200);
    return () => window.clearTimeout(id);
  }, [doc.shapes, board, surface, pattern]);

  const restore = useCallback(async () => {
    if (!restorable) return;
    await rehydrateImages(restorable.images);
    setBoard(restorable.board);
    setSurface(restorable.surface);
    setPattern(restorable.pattern);
    dispatch({ type: 'load', shapes: restorable.shapes });
    setRestorable(null);
    inkSigRef.current = '';
    inkListRef.current = null;
  }, [restorable]);

  // -------------------------------------------------------------------------
  // Coordinates
  // -------------------------------------------------------------------------
  const toBoard = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const v = viewRef.current;
    return { x: (clientX - rect.left - v.tx) / v.scale, y: (clientY - rect.top - v.ty) / v.scale };
  }, []);

  const zoomAt = useCallback((factor: number, clientX?: number, clientY?: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = (clientX ?? rect.left + rect.width / 2) - rect.left;
    const cy = (clientY ?? rect.top + rect.height / 2) - rect.top;
    setView(prev => {
      const scale = Math.max(0.05, Math.min(8, prev.scale * factor));
      const ratio = scale / prev.scale;
      return { scale, tx: cx - (cx - prev.tx) * ratio, ty: cy - (cy - prev.ty) * ratio };
    });
  }, []);

  // Non-passive wheel listener: React registers wheel passively, so
  // preventDefault() from a JSX handler is ignored and the page scrolls away
  // under the cursor mid-zoom.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return; // plain wheel keeps scrolling the page
      event.preventDefault();
      zoomAt(event.deltaY < 0 ? 1.12 : 1 / 1.12, event.clientX, event.clientY);
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  // -------------------------------------------------------------------------
  // Drawing
  // -------------------------------------------------------------------------
  const effectiveTool = useCallback(
    (forcedEraser: boolean): ToolId => (forcedEraser ? 'eraser' : tool),
    [tool]
  );

  // The marker is wider than the pencil by nature, but it never rewrites the
  // user's own settings the way the old tool did when you clicked it.
  const makeFree = (type: FreeShape['type'], p: Pt): FreeShape => ({
    id: uid(),
    type,
    points: [p],
    color,
    width: type === 'marker' ? width * 2.2 : width,
    opacity,
  });

  const makeGeo = (type: GeoShape['type'], a: Pt): GeoShape => ({
    id: uid(),
    type,
    a,
    b: a,
    color,
    width,
    opacity,
    fill,
  });

  const eraseObjectsAt = useCallback(
    (point: { x: number; y: number }) => {
      const slack = 6 / viewRef.current.scale;
      const survivors = doc.shapes.filter(s => !hitTest(s, point, slack));
      if (survivors.length !== doc.shapes.length) commit(survivors);
    },
    [doc.shapes, commit]
  );

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // The pointer can already be gone (fast taps, synthetic events); capture
      // is an optimisation, not a requirement.
    }
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    // Two fingers: pinch-zoom / pan, and cancel whatever stroke started.
    if (pointersRef.current.size === 2) {
      const [a, b] = Array.from(pointersRef.current.values());
      liveRef.current = null;
      panRef.current = null;
      pinchRef.current = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        scale: viewRef.current.scale,
        cx: (a.x + b.x) / 2,
        cy: (a.y + b.y) / 2,
      };
      schedule();
      return;
    }

    const panning = spaceRef.current || event.button === 1;
    if (panning) {
      panRef.current = { x: event.clientX, y: event.clientY, tx: view.tx, ty: view.ty };
      return;
    }

    const forcedEraser = event.altKey || event.button === 2;
    const active = effectiveTool(forcedEraser);
    const point = toBoard(event.clientX, event.clientY);
    const pt: Pt = { x: point.x, y: point.y, p: event.pointerType === 'pen' ? event.pressure || 0.5 : 1 };

    if (active === 'eraser' && eraserMode === 'object' && !forcedEraser) {
      eraseObjectsAt(point);
      liveRef.current = { kind: 'objectErase', origin: point, pressure: 1 };
      return;
    }

    if (active === 'text') {
      const existing = [...doc.shapes].reverse().find(s => s.type === 'text' && hitTest(s, point, 4)) as
        | TextShape
        | undefined;
      setTextEditor(
        existing
          ? { id: existing.id, x: existing.a.x, y: existing.a.y, value: existing.text }
          : { x: point.x, y: point.y, value: '' }
      );
      return;
    }

    if (active === 'select') {
      const box = unionBounds(doc.shapes.filter(s => selection.includes(s.id)));
      const handleSize = 12 / viewRef.current.scale;
      if (
        box &&
        Math.abs(point.x - (box.x + box.w)) < handleSize &&
        Math.abs(point.y - (box.y + box.h)) < handleSize
      ) {
        const originals = new Map(doc.shapes.filter(s => selection.includes(s.id)).map(s => [s.id, s]));
        liveRef.current = { kind: 'scale', origin: { x: box.x, y: box.y }, pressure: 1, originals, current: point };
        return;
      }

      const hit = [...doc.shapes].reverse().find(s => hitTest(s, point, 6 / viewRef.current.scale));
      if (hit) {
        const next = event.shiftKey
          ? selection.includes(hit.id)
            ? selection.filter(id => id !== hit.id)
            : [...selection, hit.id]
          : selection.includes(hit.id)
          ? selection
          : [hit.id];
        setSelection(next);
        const originals = new Map(doc.shapes.filter(s => next.includes(s.id)).map(s => [s.id, s]));
        liveRef.current = { kind: 'move', origin: point, pressure: 1, originals, current: point };
      } else {
        if (!event.shiftKey) setSelection([]);
        liveRef.current = { kind: 'marquee', origin: point, pressure: 1, current: point };
      }
      schedule();
      return;
    }

    if (PAINT_TOOLS.includes(active)) {
      const shape = makeFree(active as FreeShape['type'], pt);
      if (forcedEraser) {
        shape.type = 'eraser';
        shape.width = width * 1.6;
        shape.opacity = 1;
      }
      liveRef.current = {
        kind: 'free',
        shape,
        origin: point,
        last: { x: point.x, y: point.y, t: performance.now() },
        pressure: pt.p,
        forcedEraser,
      };
    } else if (GEO_TOOLS.includes(active)) {
      liveRef.current = { kind: 'geo', shape: makeGeo(active as GeoShape['type'], pt), origin: point, pressure: 1 };
    }
    schedule();
  };

  /**
   * The brush ring is moved by touching the DOM node directly. Holding the
   * cursor position in state would re-render the whole workspace on every
   * pointermove — and would also blow away the in-flight move preview stored
   * in renderRef.
   */
  const moveRing = (clientX: number, clientY: number) => {
    const ring = ringRef.current;
    const wrap = wrapRef.current;
    if (!ring || !wrap) return;
    if (!PAINT_TOOLS.includes(tool)) {
      ring.style.display = 'none';
      return;
    }
    const rect = wrap.getBoundingClientRect();
    const size = Math.max(6, (tool === 'marker' ? width * 2.2 : width) * viewRef.current.scale);
    ring.style.display = 'block';
    ring.style.width = `${size}px`;
    ring.style.height = `${size}px`;
    ring.style.transform = `translate(${clientX - rect.left - size / 2}px, ${clientY - rect.top - size / 2}px)`;
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointersRef.current.has(event.pointerId)) {
      pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }
    moveRing(event.clientX, event.clientY);

    // Pinch
    if (pinchRef.current && pointersRef.current.size === 2) {
      const [a, b] = Array.from(pointersRef.current.values());
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const factor = dist / pinchRef.current.dist;
      const cx = (a.x + b.x) / 2 - rect.left;
      const cy = (a.y + b.y) / 2 - rect.top;
      setView(prev => {
        const scale = Math.max(0.05, Math.min(8, pinchRef.current!.scale * factor));
        const ratio = scale / prev.scale;
        return { scale, tx: cx - (cx - prev.tx) * ratio, ty: cy - (cy - prev.ty) * ratio };
      });
      return;
    }

    if (panRef.current) {
      const start = panRef.current;
      setView(prev => ({ ...prev, tx: start.tx + (event.clientX - start.x), ty: start.ty + (event.clientY - start.y) }));
      return;
    }

    const live = liveRef.current;
    if (!live) return;
    const point = toBoard(event.clientX, event.clientY);

    if (live.kind === 'objectErase') {
      eraseObjectsAt(point);
      return;
    }

    if (live.kind === 'free' && live.shape && isFree(live.shape)) {
      const now = performance.now();
      const last = live.last!;
      const dt = Math.max(1, now - last.t);
      const speed = Math.hypot(point.x - last.x, point.y - last.y) / dt;
      const pressure = pressureFor(event.pointerType, event.pressure, speed, live.pressure);
      live.pressure = pressure;
      live.last = { x: point.x, y: point.y, t: now };

      // getCoalescedEvents recovers the samples the browser batched away —
      // without it, fast strokes come out as visible straight segments.
      const samples =
        typeof event.nativeEvent.getCoalescedEvents === 'function'
          ? event.nativeEvent.getCoalescedEvents()
          : [event.nativeEvent];
      for (const sample of samples.length ? samples : [event.nativeEvent]) {
        const p = toBoard(sample.clientX, sample.clientY);
        live.shape.points.push({ x: p.x, y: p.y, p: pressure });
      }
    } else if (live.kind === 'geo' && live.shape && isGeo(live.shape)) {
      const raw: Pt = { x: point.x, y: point.y, p: 1 };
      live.shape.b = event.shiftKey
        ? constrain(live.shape.a, raw, live.shape.type === 'line' || live.shape.type === 'arrow' ? 'line' : 'box')
        : raw;
    } else if (live.kind === 'move' && live.originals?.size) {
      const dx = point.x - live.origin.x;
      const dy = point.y - live.origin.y;
      const moved = doc.shapes.map(s => {
        const original = live.originals!.get(s.id);
        return original ? translateShape(original, dx, dy) : s;
      });
      inkListRef.current = null;
      renderRef.current = { ...renderRef.current, shapes: moved };
      live.current = point;
      schedule();
      return;
    } else if (live.kind === 'scale' && live.originals?.size) {
      const box = unionBounds(Array.from(live.originals.values()));
      if (box) {
        const from = Math.hypot(box.w, box.h) || 1;
        const to = Math.hypot(point.x - box.x, point.y - box.y) || 1;
        const factor = Math.max(0.05, to / from);
        const scaled = doc.shapes.map(s => {
          const original = live.originals!.get(s.id);
          return original ? scaleShape(original, { x: box.x, y: box.y }, factor) : s;
        });
        inkListRef.current = null;
        renderRef.current = { ...renderRef.current, shapes: scaled };
        live.current = point;
        schedule();
      }
      return;
    } else if (live.kind === 'marquee') {
      live.current = point;
    }

    schedule();
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (canvas?.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    pointersRef.current.delete(event.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
    panRef.current = null;

    const live = liveRef.current;
    liveRef.current = null;
    if (!live) {
      schedule();
      return;
    }

    if (live.kind === 'free' && live.shape && isFree(live.shape)) {
      const shape = live.shape;
      // Simplify on commit: a four-second scribble arrives as ~900 samples and
      // leaves as ~120 without any visible change.
      shape.points = simplify(shape.points, 0.6);
      commit([...doc.shapes, ...mirrored(shape, symmetry, board, uid)]);
    } else if (live.kind === 'geo' && live.shape && isGeo(live.shape)) {
      const shape = live.shape;
      const tiny = Math.hypot(shape.b.x - shape.a.x, shape.b.y - shape.a.y) < 2;
      if (!tiny) commit([...doc.shapes, ...mirrored(shape, symmetry, board, uid)]);
    } else if ((live.kind === 'move' || live.kind === 'scale') && live.originals?.size) {
      const next = renderRef.current.shapes;
      if (next !== doc.shapes) commit(next as Shape[]);
    } else if (live.kind === 'marquee' && live.current) {
      const x = Math.min(live.origin.x, live.current.x);
      const y = Math.min(live.origin.y, live.current.y);
      const w = Math.abs(live.current.x - live.origin.x);
      const h = Math.abs(live.current.y - live.origin.y);
      if (w > 4 || h > 4) {
        const inside = doc.shapes.filter(s => {
          const b = boundsOf(s);
          return b.x + b.w >= x && b.x <= x + w && b.y + b.h >= y && b.y <= y + h;
        });
        setSelection(inside.map(s => s.id));
      }
    }
    schedule();
  };

  // -------------------------------------------------------------------------
  // Text editing
  // -------------------------------------------------------------------------
  const commitText = useCallback(() => {
    if (!textEditor) return;
    const value = textEditor.value.trim();
    const existing = textEditor.id;
    if (!value) {
      if (existing) commit(doc.shapes.filter(s => s.id !== existing));
      setTextEditor(null);
      return;
    }
    if (existing) {
      commit(doc.shapes.map(s => (s.id === existing ? { ...(s as TextShape), text: value } : s)));
    } else {
      const shape: TextShape = {
        id: uid(),
        type: 'text',
        a: { x: textEditor.x, y: textEditor.y, p: 1 },
        text: value,
        size: Math.max(14, width * 4),
        color,
        width,
        opacity,
      };
      commit([...doc.shapes, shape]);
    }
    setTextEditor(null);
  }, [textEditor, doc.shapes, commit, color, width, opacity]);

  // -------------------------------------------------------------------------
  // Intake — nothing runs until the user asks for it
  // -------------------------------------------------------------------------
  const stageFile = useCallback(
    async (file: File, from?: string) => {
      const loaded = await loadImageFile(file);
      if (!loaded) {
        flash(t.errorUnsupported);
        return;
      }
      // Only the previous *staged* bitmap is freed — anything already on the
      // board keeps its pixels.
      if (pendingKeyRef.current) releaseBitmaps([pendingKeyRef.current]);
      pendingKeyRef.current = loaded.key;
      setPending({ name: loaded.name, url: loaded.url, width: loaded.width, height: loaded.height, from });
    },
    [flash, t]
  );

  const discardPending = useCallback(() => {
    if (pendingKeyRef.current) releaseBitmaps([pendingKeyRef.current]);
    pendingKeyRef.current = null;
    setPending(null);
  }, []);

  useHandoffIntake((file, from) => {
    void stageFile(file, from);
  });

  const placeImage = useCallback(
    (key: string, img: PendingImage): ImageShape => {
      const bd = renderRef.current.board;
      const fitScale = Math.min((bd.w * 0.8) / img.width, (bd.h * 0.8) / img.height, 1);
      const w = img.width * fitScale;
      const h = img.height * fitScale;
      return {
        id: uid(),
        type: 'image',
        a: { x: (bd.w - w) / 2, y: (bd.h - h) / 2, p: 1 },
        b: { x: (bd.w + w) / 2, y: (bd.h + h) / 2, p: 1 },
        src: key,
        color: '#ffffff',
        width: 1,
        opacity: 1,
      };
    },
    []
  );

  const handlePlace = useCallback(() => {
    const key = pendingKeyRef.current;
    if (!pending || !key) return;
    commit([...doc.shapes, placeImage(key, pending)]);
    // The bitmap now belongs to the board, so it must NOT be released here.
    pendingKeyRef.current = null;
    setPending(null);
    setTool('pencil');
  }, [pending, doc.shapes, commit, placeImage]);

  const handleTrace = useCallback(async () => {
    const key = pendingKeyRef.current;
    if (!pending || !key || busy) return;

    setBusy(true);
    try {
      const img = getBitmap(key);
      if (!img) throw new Error('missing bitmap');

      const prepared = imageDataFor(img);
      if (!prepared) throw new Error('no image data');

      const preset = { ...TRACE_PRESETS[traceDetail], sampleColor };
      const result = await runTrace(prepared.data, preset);

      const bd = renderRef.current.board;
      const fitScale = Math.min((bd.w * 0.8) / pending.width, (bd.h * 0.8) / pending.height, 1);
      const drawW = pending.width * fitScale;
      const drawH = pending.height * fitScale;
      const offsetX = (bd.w - drawW) / 2;
      const offsetY = (bd.h - drawH) / 2;
      // Trace space is the downscaled bitmap; map it onto the placed picture.
      const k = drawW / (pending.width * prepared.scale);

      const strokes: Shape[] = result.paths.map(path => ({
        id: uid(),
        type: 'pencil' as const,
        points: path.points.map(p => ({ x: offsetX + p.x * k, y: offsetY + p.y * k, p: 0.85 })),
        color: path.color || color,
        width: Math.max(1, width * 0.5),
        opacity: 1,
      }));

      const base = keepPhoto ? [...doc.shapes, placeImage(key, pending)] : doc.shapes;
      commit([...base, ...strokes]);
      if (keepPhoto) {
        // The board owns the bitmap now; releasing it would blank the photo.
        pendingKeyRef.current = null;
        setPending(null);
      } else {
        discardPending();
      }
      setTool('select');
      flash(
        t.traceDone
          .replace('{n}', String(strokes.length))
          .replace('{ms}', String(result.ms))
          .replace('{thread}', result.offThread ? ` · ${t.traceWorker}` : '')
      );
    } catch {
      flash(t.traceFailed);
    } finally {
      setBusy(false);
    }
  }, [pending, busy, traceDetail, sampleColor, keepPhoto, doc.shapes, commit, placeImage, discardPending, color, width, flash, t]);

  const openFiles = (files: FileList | File[] | null) => {
    const list = Array.from(files || []);
    if (list.length) void stageFile(list[0]);
  };

  // Paste an image straight onto the board.
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const item = Array.from(event.clipboardData?.items || []).find(i => i.type.startsWith('image/'));
      if (!item) return;
      const file = item.getAsFile();
      if (file) {
        event.preventDefault();
        void stageFile(file, 'clipboard');
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [stageFile]);

  // -------------------------------------------------------------------------
  // Actions
  // -------------------------------------------------------------------------
  const deleteSelection = useCallback(() => {
    if (!selection.length) return;
    commit(doc.shapes.filter(s => !selection.includes(s.id)));
    setSelection([]);
  }, [selection, doc.shapes, commit]);

  const duplicateSelection = useCallback(() => {
    if (!selection.length) return;
    const copies = doc.shapes
      .filter(s => selection.includes(s.id))
      .map(s => ({ ...translateShape(s, 24, 24), id: uid() }));
    commit([...doc.shapes, ...copies]);
    setSelection(copies.map(s => s.id));
  }, [selection, doc.shapes, commit]);

  const applyToSelection = useCallback(
    (patch: Partial<Pick<Shape, 'color' | 'width' | 'opacity'>>) => {
      if (!selection.length) return;
      commit(doc.shapes.map(s => (selection.includes(s.id) ? ({ ...s, ...patch } as Shape) : s)));
    },
    [selection, doc.shapes, commit]
  );

  const clearBoard = useCallback(() => {
    if (!doc.shapes.length) return;
    commit([]);
    setSelection([]);
    clearDoc();
  }, [doc.shapes.length, commit]);

  // -------------------------------------------------------------------------
  // Export
  // -------------------------------------------------------------------------
  const exportSurfaceValue: Surface =
    exportSurface === 'board' ? surface : exportSurface === 'light' ? 'light' : 'transparent';

  const buildCanvas = useCallback(
    (scale: number) =>
      renderToCanvas({
        board,
        shapes: doc.shapes,
        surface: exportSurfaceValue,
        pattern: exportPattern ? pattern : 'none',
        scale,
      }),
    [board, doc.shapes, exportSurfaceValue, exportPattern, pattern]
  );

  const download = downloadBlob;

  const exportPng = useCallback(() => {
    const canvas = buildCanvas(exportScale);
    canvas.toBlob(blob => {
      if (!blob) return;
      download(blob, `drawsnap-${Date.now()}.png`);
      flash(
        t.exportedPng
          .replace('{w}', String(canvas.width))
          .replace('{h}', String(canvas.height))
      );
    }, 'image/png');
  }, [buildCanvas, exportScale, flash, t]);

  const exportSvgFile = useCallback(() => {
    const markup = exportSvg({
      board,
      shapes: doc.shapes,
      surface: exportSurfaceValue,
      pattern: exportPattern ? pattern : 'none',
    });
    download(new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }), `drawsnap-${Date.now()}.svg`);
    flash(t.exportedSvg.replace('{n}', String(doc.shapes.length)));
  }, [board, doc.shapes, exportSurfaceValue, exportPattern, pattern, flash, t]);

  const copyPng = useCallback(async () => {
    try {
      const canvas = buildCanvas(exportScale);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('encode');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      flash(t.copied);
    } catch {
      flash(t.copyFailed);
    }
  }, [buildCanvas, exportScale, flash, t]);

  const getResult = useCallback(async () => {
    const canvas = buildCanvas(2);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
    return blob ? { blob, name: `drawsnap-${Date.now()}.png` } : null;
  }, [buildCanvas]);

  // -------------------------------------------------------------------------
  // Keyboard
  // -------------------------------------------------------------------------
  useEffect(() => {
    const isTyping = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (isTyping(event.target)) return;
      const meta = event.ctrlKey || event.metaKey;

      if (meta && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        dispatch({ type: event.shiftKey ? 'redo' : 'undo' });
        return;
      }
      if (meta && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        dispatch({ type: 'redo' });
        return;
      }
      if (meta && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        duplicateSelection();
        return;
      }
      if (meta && event.key === '0') {
        event.preventDefault();
        fit();
        return;
      }
      if (meta) return;

      switch (event.key) {
        case ' ':
          setSpaceHeld(true);
          event.preventDefault();
          break;
        case 'Delete':
        case 'Backspace':
          deleteSelection();
          break;
        case 'Escape':
          setSelection([]);
          setTextEditor(null);
          break;
        case '[':
          setWidth(w => Math.max(1, w - 1));
          break;
        case ']':
          setWidth(w => Math.min(80, w + 1));
          break;
        case '+':
        case '=':
          zoomAt(1.15);
          break;
        case '-':
          zoomAt(1 / 1.15);
          break;
        default: {
          const key = event.key.toLowerCase();
          const map: Record<string, ToolId> = {
            v: 'select',
            p: 'pencil',
            b: 'marker',
            e: 'eraser',
            l: 'line',
            a: 'arrow',
            r: 'rect',
            o: 'ellipse',
            g: 'triangle',
            t: 'text',
          };
          if (map[key]) setTool(map[key]);
          if (key === 'h') setCompare(true);
        }
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === ' ') setSpaceHeld(false);
      if (event.key.toLowerCase() === 'h') setCompare(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [deleteSelection, duplicateSelection, fit, zoomAt]);

  // A light page gets a light sheet and dark ink to start with.
  useEffect(() => {
    if (document.documentElement.dataset.theme === 'light') { setSurface('light'); setColor('#1d1d1f'); }
    if (window.innerHeight > window.innerWidth * 1.2 && !peekDoc()) setBoard({ w: 1080, h: 1440 });
    const mo = new MutationObserver(() => schedule());
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const fs = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', fs);
    return () => { mo.disconnect(); document.removeEventListener('fullscreenchange', fs); };
  }, [schedule]);
  useEffect(schedule, [symmetry, schedule]);

  const rootRef = useRef<HTMLDivElement>(null);
  const pick = useFilePicker('image/*');
  const picked = useMemo(() => doc.shapes.filter(s => selection.includes(s.id)), [doc.shapes, selection]);
  const restack = (front: boolean) => { const rest = doc.shapes.filter(s => !selection.includes(s.id)); commit(front ? [...rest, ...picked] : [...picked, ...rest]); };
  const setInk = (c: string) => { setColor(c); if (selection.length) applyToSelection({ color: c }); };

  /** Replays the drawing stroke by stroke into a video or a GIF. */
  const exportReplay = async (kind: 'gif' | 'mp4') => {
    const all = doc.shapes;
    if (!all.length || replay !== null) return;
    const k = Math.min(1, (kind === 'gif' ? 640 : 1280) / Math.max(board.w, board.h));
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round((board.w * k) / 2) * 2, height: Math.round((board.h * k) / 2) * 2 });
    const ctx = canvas.getContext('2d')!;
    const cost = all.map(s => (isFree(s) ? Math.min(40, 4 + s.points.length / 3) : 8));
    const total = cost.reduce((a, c) => a + c, 0);
    const fps = kind === 'gif' ? 15 : 30, hold = fps;
    const frames = Math.round(Math.min(fps * 12, Math.max(fps * 2, (total * fps) / 60))) + hold;
    const sheet: Surface = surface === 'transparent' ? 'light' : surface;
    const layer = Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height });
    const lx = layer.getContext('2d')!;
    const draw = (i: number) => {
      let left = Math.min(1, (i + 1) / (frames - hold)) * total;
      const now: Shape[] = [];
      for (let n = 0; n < all.length && left > 0; left -= cost[n++]) {
        const s = all[n];
        now.push(isFree(s) && left < cost[n] ? { ...s, points: s.points.slice(0, Math.max(2, Math.ceil((s.points.length * left) / cost[n]))) } : s);
      }
      lx.setTransform(1, 0, 0, 1, 0, 0); lx.clearRect(0, 0, layer.width, layer.height); lx.setTransform(k, 0, 0, k, 0, 0);
      paintShapes(lx, now);
      ctx.setTransform(k, 0, 0, k, 0, 0); paintPaper(ctx, board, sheet, exportPattern ? pattern : 'none');
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layer, 0, 0);
    };
    setReplay(0);
    try {
      const opts = { canvas, frames, fps, draw, onProgress: (p: number) => setReplay(p * 100) };
      downloadBlob(kind === 'gif' ? await encodeGif(opts) : await encodeMp4(opts), `drawsnap.${kind}`);
    } catch { toast.error(ui.failed); } finally { setReplay(null); }
  };

  const cursor = spaceHeld ? 'grab' : tool === 'select' ? 'default' : tool === 'text' ? 'text' : 'none';
  const bar = 'pointer-events-auto flex items-center gap-0.5 p-1 rounded-full bg-ui-raised/90 backdrop-blur-xl shadow-ui-pop';
  const shortcuts: Array<{ keys: string; label: string }> = Array.isArray(t.shortcuts) ? t.shortcuts : [];
  const swatch = (c: string, on: boolean, click: () => void) => <button key={c} type="button" aria-label={c} aria-pressed={on} onClick={click} className={cx('ui-focus w-7 h-7 shrink-0 rounded-full cursor-pointer shadow-[inset_0_0_0_1px_rgba(128,128,128,.4)] transition-transform active:scale-90', on && 'outline-2 outline-offset-2 outline-acc-text')} style={{ background: c }} />;

  return (
    <div className="space-y-5">
      <Toaster closeLabel={ui.close} />
      <div ref={rootRef} className={cx('relative w-full overflow-hidden bg-ui-bg', full ? 'h-dvh' : 'h-[calc(100dvh-11.5rem)] min-h-[520px] rounded-ui-xl shadow-ui-card')}>
        <div
          ref={wrapRef} className={cx('absolute inset-0', dragOver && 'ring-2 ring-inset ring-acc-text')}
          onDragOver={e => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)}
          onDrop={e => { e.preventDefault(); setDragOver(false); openFiles(e.dataTransfer?.files || null); }}
        >
          <canvas
            ref={canvasRef} className="absolute inset-0 touch-none select-none" style={{ cursor }} aria-label={t.label_tools}
            onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerCancel={handlePointerUp}
            onPointerLeave={() => { if (ringRef.current) ringRef.current.style.display = 'none'; }} onContextMenu={e => e.preventDefault()}
          />
          <span ref={ringRef} aria-hidden="true" className="pointer-events-none absolute top-0 left-0 rounded-full border border-white/70 mix-blend-difference" style={{ display: 'none' }} />
          {textEditor && (
            <textarea
              autoFocus value={textEditor.value} onChange={e => setTextEditor({ ...textEditor, value: e.target.value })} onBlur={commitText} placeholder={t.textPlaceholder}
              onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); setTextEditor(null); } if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); commitText(); } }}
              className="absolute z-20 min-w-36 resize rounded-lg px-1 outline-2 outline-acc-text bg-transparent"
              style={{ left: textEditor.x * view.scale + view.tx - 4, top: textEditor.y * view.scale + view.ty, fontSize: Math.max(12, width * 4 * view.scale), lineHeight: 1.25, color }}
            />
          )}
        </div>

        {!doc.shapes.length && !pending && !restorable && <p className="pointer-events-none absolute inset-0 grid place-items-center text-center px-10 text-[17px] text-ui-subtle">{t.emptyHint}</p>}

        {/* Top: history, paper, export */}
        <div className="absolute inset-x-3 top-3 z-20 flex items-start justify-between gap-2 pointer-events-none">
          <div className={bar}>
            <Button size="icon-sm" variant="ghost" aria-label={t.btn_undo} title={`${t.btn_undo} (Ctrl Z)`} disabled={!doc.past.length} icon={<Undo2 />} onClick={() => dispatch({ type: 'undo' })} />
            <Button size="icon-sm" variant="ghost" aria-label={t.btn_redo} title={t.btn_redo} disabled={!doc.future.length} icon={<Redo2 />} onClick={() => dispatch({ type: 'redo' })} />
            <Button size="icon-sm" variant="ghost" aria-label={t.btn_clear} title={t.btn_clear} disabled={!doc.shapes.length} icon={<Trash2 />} onClick={clearBoard} />
          </div>
          <div className={bar}>
            <Button size="icon-sm" variant="ghost" aria-label={t.importBtn} title={t.importBtn} icon={<ImagePlus />} onClick={async () => openFiles(await pick())} />
            <Popover label={t.symmetry} trigger={p => <Button {...p} size="icon-sm" variant={symmetry === 'off' ? 'ghost' : 'primary'} aria-label={t.symmetry} title={t.symmetry} icon={<FlipHorizontal2 />} />}>
              <p className="text-[15px] font-medium mb-1">{t.symmetry}</p>
              <p className="text-[13px] text-ui-muted mb-3">{t.symmetryHint}</p>
              <Segmented fill label={t.symmetry} value={symmetry} onChange={setSymmetry} options={[{ value: 'off', label: '1' }, { value: 'x', label: '2' }, { value: 'xy', label: '4' }, { value: 'r6', label: '6' }, { value: 'r8', label: '8' }]} />
            </Popover>
            <Popover label={t.label_paper} trigger={p => <Button {...p} size="icon-sm" variant="ghost" aria-label={t.label_paper} title={t.label_paper} icon={<Settings2 />} />}>
              <div className="space-y-4">
                <Segmented fill label={t.label_paper} value={surface} onChange={setSurface} options={[{ value: 'dark', label: ui.dark }, { value: 'light', label: ui.light }, { value: 'transparent', label: t.exportBgTransparent }]} />
                <Segmented fill label={t.label_grid} value={pattern} onChange={setPattern} options={(['none', 'dots', 'grid', 'lines'] as BgPattern[]).map(v => ({ value: v, label: t[`pattern${v[0].toUpperCase()}${v.slice(1)}`] }))} />
                <div className="flex flex-wrap gap-1.5">{BOARD_PRESETS.map(b => <Chip key={b.id} active={board.w === b.w && board.h === b.h} onClick={() => setBoard({ w: b.w, h: b.h })}>{b.label}</Chip>)}</div>
                <div className="grid grid-cols-2 gap-2"><NumberInput label={ui.width} unit="px" min={64} max={8000} value={board.w} onChange={w => setBoard(b => ({ ...b, w }))} /><NumberInput label={ui.height} unit="px" min={64} max={8000} value={board.h} onChange={h => setBoard(b => ({ ...b, h }))} /></div>
              </div>
            </Popover>
            <Popover label={t.shortcutsTitle} trigger={p => <Button {...p} size="icon-sm" variant="ghost" aria-label={t.shortcutsTitle} title={t.shortcutsTitle} icon={<Keyboard />} className="max-md:hidden!" />}>
              <ul className="space-y-2 text-[13px] text-ui-muted">{shortcuts.map(s => <li key={s.keys} className="flex justify-between gap-3"><span>{s.label}</span><Kbd>{s.keys}</Kbd></li>)}</ul>
            </Popover>
            <Button size="icon-sm" variant="ghost" aria-label={ui.fullscreen} title={ui.fullscreen} className="max-md:hidden!" icon={full ? <Minimize /> : <Maximize />} onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : rootRef.current?.requestFullscreen?.())} />
            <Popover label={ui.export} trigger={p => <Button {...p} size="sm" variant="primary" disabled={!doc.shapes.length} icon={<Download />} aria-label={ui.export} className="ms-1"><span className="max-sm:hidden">{ui.export}</span></Button>}>
              {close => (
                <div className="space-y-3">
                  <div className="-mx-2">
                    <MenuItem hint={`${board.w * exportScale} × ${board.h * exportScale}`} onClick={() => { close(); exportPng(); }}>PNG</MenuItem>
                    <MenuItem hint={t.vector} onClick={() => { close(); exportSvgFile(); }}>SVG</MenuItem>
                    <MenuItem hint="PNG" onClick={() => { close(); void copyPng(); }}>{ui.copyImage}</MenuItem>
                    {canEncodeMp4() && <MenuItem hint={t.replayHint} onClick={() => { close(); void exportReplay('mp4'); }}>MP4</MenuItem>}
                    <MenuItem hint={t.replayHint} onClick={() => { close(); void exportReplay('gif'); }}>GIF</MenuItem>
                  </div>
                  <Segmented fill label={ui.size} value={String(exportScale)} onChange={v => setExportScale(Number(v))} options={['1', '2', '3', '4'].map(v => ({ value: v, label: `${v}×` }))} />
                  <Select label={ui.background} value={exportSurface} onChange={v => setExportSurface(v as typeof exportSurface)} options={[{ value: 'board', label: t.exportBgBoard }, { value: 'transparent', label: t.exportBgTransparent }, { value: 'light', label: t.exportBgLight }]} />
                  <Row label={<span className="text-sm">{t.exportGrid}</span>}><Switch label={t.exportGrid} checked={exportPattern} onChange={setExportPattern} /></Row>
                </div>
              )}
            </Popover>
          </div>
        </div>

        {/* Selection */}
        {selection.length > 0 && (
          <div className="absolute top-16 inset-x-0 z-10 flex justify-center pointer-events-none">
            <div className={bar}>
              <span className="px-3 text-[13px] text-ui-muted tabular-nums">{t.selectionCount.replace('{n}', String(selection.length))}</span>
              <Button size="icon-sm" variant="ghost" aria-label={t.duplicate} title={t.duplicate} icon={<Copy />} onClick={duplicateSelection} />
              <Button size="icon-sm" variant="ghost" aria-label={t.bringFront} title={t.bringFront} icon={<ArrowUpToLine />} onClick={() => restack(true)} />
              <Button size="icon-sm" variant="ghost" aria-label={t.sendBack} title={t.sendBack} icon={<ArrowDownToLine />} onClick={() => restack(false)} />
              <Button size="icon-sm" variant="ghost" aria-label={t.deleteSelected} title={t.deleteSelected} icon={<Trash2 />} onClick={deleteSelection} />
              <Button size="icon-sm" variant="ghost" aria-label={t.clearSelection} title={t.clearSelection} icon={<X />} onClick={() => setSelection([])} />
            </div>
          </div>
        )}

        {/* Tools: a rail on desktop, a strip on phones */}
        <div role="toolbar" aria-label={t.label_tools} className={cx(bar, 'absolute z-10 md:flex-col md:start-3 md:top-1/2 md:-translate-y-1/2 max-md:bottom-[4.25rem] max-md:inset-x-3 max-md:overflow-x-auto no-scrollbar md:rounded-[1.4rem]!')}>
          {TOOLS.map(([id, icon, key, k]) => (
            <button key={id} type="button" aria-label={t[key]} aria-pressed={tool === id} title={`${t[key]} (${k})`} onClick={() => setTool(id)} className={cx('ui-focus shrink-0 grid place-items-center w-10 h-10 max-md:flex-1 rounded-full cursor-pointer transition-colors [&>svg]:w-[18px] [&>svg]:h-[18px]', tool === id ? 'bg-acc text-acc-ink' : 'text-ui-muted hover:bg-ui-fill hover:text-ui-text')}>{icon}</button>
          ))}
        </div>

        {/* Ink */}
        <div className="absolute bottom-3 inset-x-3 z-10 flex justify-center items-end gap-2 pointer-events-none">
          <div className={cx(bar, 'px-3! gap-2.5! max-w-full overflow-x-auto no-scrollbar min-h-12')}>
            {tool === 'eraser'
              ? <Segmented label={t.eraserMode} value={eraserMode} onChange={setEraserMode} options={[{ value: 'pixel', label: t.eraserPixel }, { value: 'object', label: t.eraserObject }]} />
              : <>{COLORS.map(c => swatch(c, color === c, () => setInk(c)))}<label className="relative w-7 h-7 shrink-0 rounded-full cursor-pointer bg-[conic-gradient(red,yellow,lime,aqua,blue,magenta,red)]"><input type="color" aria-label={t.label_color} value={color} onChange={e => setInk(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" /></label></>}
            <span className="w-px h-6 bg-ui-border-strong shrink-0" />
            <label className="flex items-center gap-2 shrink-0 text-[13px] text-ui-muted"><span className="grid place-items-center w-7 h-7"><span className="rounded-full bg-ui-text" style={{ width: Math.max(3, Math.min(26, width * 0.6)), height: Math.max(3, Math.min(26, width * 0.6)) }} /></span>
              <input type="range" aria-label={t.label_brush_size} min={1} max={80} value={width} onChange={e => setWidth(Number(e.target.value))} onPointerUp={() => applyToSelection({ width })} onKeyUp={() => applyToSelection({ width })} className="ui-range w-24" style={{ '--p': `${((width - 1) / 79) * 100}%` } as React.CSSProperties} />
            </label>
            {tool !== 'eraser' && <Popover side="top" align="center" label={t.label_opacity} className="fixed! bottom-20! start-1/2!" trigger={p => <Button {...p} size="sm" variant="ghost">{Math.round(opacity * 100)} %</Button>}>
              <Slider label={t.label_opacity} min={5} max={100} value={Math.round(opacity * 100)} onChange={v => { setOpacity(v / 100); applyToSelection({ opacity: v / 100 }); }} />
              {GEO_TOOLS.includes(tool) && <Row label={<span className="text-sm">{t.label_fill}</span>}><Switch label={t.label_fill} checked={fill} onChange={setFill} /></Row>}
            </Popover>}
            {['rect', 'ellipse', 'triangle'].includes(tool) && <Chip active={fill} onClick={() => setFill(!fill)}>{t.label_fill}</Chip>}
          </div>
          <div className={cx(bar, 'max-lg:hidden! min-h-12')}>
            <Button size="icon-sm" variant="ghost" aria-label={t.zoomOut} title={t.zoomOut} icon={<ZoomOut />} onClick={() => zoomAt(1 / 1.2)} />
            <button type="button" onClick={fit} title={t.zoomFit} aria-label={t.zoomFit} className="ui-focus px-1 min-w-12 h-8 rounded-full text-[13px] tabular-nums cursor-pointer hover:bg-ui-fill">{Math.round(view.scale * 100)} %</button>
            <Button size="icon-sm" variant="ghost" aria-label={t.zoomIn} title={t.zoomIn} icon={<ZoomIn />} onClick={() => zoomAt(1.2)} />
            <Button size="icon-sm" variant="ghost" aria-label={t.zoomFit} title={t.zoomFit} icon={<Scan />} onClick={fit} />
          </div>
        </div>

        {/* A saved board, or a picture waiting to land */}
        {(restorable || pending || replay !== null) && (
          <div className="absolute inset-0 z-30 grid place-items-center bg-ui-bg/60 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-ui-xl bg-ui-raised shadow-ui-pop p-6 space-y-4 max-h-full overflow-auto">
              {replay !== null ? <><p className="text-[15px] font-medium">{ui.working}</p><Progress label={ui.working} value={replay} /></>
                : pending ? (
                  <>
                    <img src={pending.url} alt="" className="w-full max-h-44 object-contain rounded-ui-sm bg-ui-fill" />
                    <p className="text-[13px] text-ui-muted truncate">{pending.name}</p>
                    <Button fill icon={<ImagePlus />} onClick={handlePlace} disabled={busy}>{t.placeBtn}</Button>
                    <div className="space-y-3 pt-4 border-t border-ui-border">
                      <p className="text-[15px] font-medium">{t.traceTitle}</p>
                      <Segmented fill label={t.traceTitle} value={traceDetail} onChange={setTraceDetail} options={[{ value: 'low', label: t.traceLow }, { value: 'medium', label: t.traceMedium }, { value: 'high', label: t.traceHigh }]} />
                      <Row label={<span className="text-sm">{t.traceSampleColor}</span>}><Switch label={t.traceSampleColor} checked={sampleColor} onChange={setSampleColor} /></Row>
                      <Row label={<span className="text-sm">{t.traceKeepPhoto}</span>}><Switch label={t.traceKeepPhoto} checked={keepPhoto} onChange={setKeepPhoto} /></Row>
                      <Button fill variant="secondary" disabled={busy} icon={<Pencil />} onClick={() => void handleTrace()}>{busy ? t.traceRunning : t.traceBtn}</Button>
                    </div>
                    <Button fill variant="ghost" onClick={discardPending}>{t.discard}</Button>
                  </>
                ) : restorable && (
                  <>
                    <p className="text-[15px]">{t.restoreFound.replace('{n}', String(restorable.shapes.length))}</p>
                    <div className="flex gap-2"><Button onClick={() => void restore()}>{t.restoreBtn}</Button><Button variant="secondary" onClick={() => { clearDoc(); setRestorable(null); }}>{t.restoreDismiss}</Button></div>
                  </>
                )}
            </div>
          </div>
        )}
      </div>
      {doc.shapes.length > 0 && <NextSteps t={t} lang={lang} from="drawsnap" steps={[['compresssnap', 'nextCompress'], ['cropsnap', 'nextCrop'], ['formatflow', 'nextFormat'], ['meme-bolt', 'nextMeme']]} getResult={getResult} />}
    </div>
  );
}
