import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, Repeat, SkipBack, Square, ZoomIn, ZoomOut } from 'lucide-react';
import { Button, Chip, Select, Slider, cx } from '../../../components/ui';
import type { LottieJson } from '../types';

// ============================================================================
// The player.
//
// This lives in its own component on purpose: `enterFrame` fires up to 60 times
// a second, and every one of those used to re-render the entire 700-line page.
// Keeping the playhead state down here means playback never touches the palette,
// the layer tree or the SEO copy above and below it.
// ============================================================================

export interface StageHandle {
  /** Current playhead position, read straight off the animation instance. */
  getFrame: () => number;
  /** The element the SVG renderer draws into, for the SVG export. */
  getContainer: () => HTMLElement | null;
  getTotalFrames: () => number;
  pause: () => void;
}

interface StageProps {
  lottie: any;
  /** The document to render. A new identity here rebuilds the animation. */
  json: LottieJson | null;
  /** The pristine document, shown while the compare button is held. */
  compareJson: LottieJson | null;
  /** Trim range in frames, or null for the document's own range. */
  trim: [number, number] | null;
  t: any;
  onMeta: (meta: { totalFrames: number; frameRate: number; inPoint: number }) => void;
  onError: (message: string) => void;
}

type BgMode = 'checkered' | 'white' | 'dark' | 'custom';

const SPEED_PRESETS = [0.25, 0.5, 1, 1.5, 2];
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 8;

export const Stage = forwardRef<StageHandle, StageProps>(function Stage(
  { lottie, json, compareJson, trim, t, onMeta, onError },
  ref
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<any>(null);
  const frameRef = useRef(0);

  // Mirrors of the transport state, so the build effect can read the latest
  // values without depending on them (depending on them would rebuild the whole
  // animation every time the user nudged the speed).
  const isPlayingRef = useRef(false);
  const speedRef = useRef(1);
  const loopRef = useRef(true);
  const reverseRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [totalFrames, setTotalFrames] = useState(0);
  const [frameRate, setFrameRate] = useState(30);
  const [loop, setLoop] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [reverse, setReverse] = useState(false);
  const [comparing, setComparing] = useState(false);

  const [bgMode, setBgMode] = useState<BgMode>('checkered');
  const [customBg, setCustomBg] = useState('#1e1e24');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  // The document actually mounted right now: the edited one, or the original
  // while the user holds the compare button.
  const activeJson = comparing && compareJson ? compareJson : json;

  useImperativeHandle(
    ref,
    () => ({
      getFrame: () => Math.round(frameRef.current),
      getContainer: () => containerRef.current,
      getTotalFrames: () => totalFrames,
      pause: () => {
        animRef.current?.pause();
        setIsPlaying(false);
      },
    }),
    [totalFrames]
  );

  // -------------------------------------------------------------------------
  // Build / rebuild the animation
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (!lottie || !containerRef.current || !activeJson) return;

    // Resume where we left off: rebuilding after a colour change should not
    // throw the user back to frame 0.
    const resumeFrame = frameRef.current;
    const wasPlaying = isPlayingRef.current;
    let instance: any = null;

    try {
      instance = lottie.loadAnimation({
        container: containerRef.current,
        renderer: 'svg',
        loop: true,
        autoplay: false,
        // lottie mutates the data it is handed (it compiles properties onto it),
        // so it never gets the caller's copy.
        animationData: structuredClone(activeJson),
        rendererSettings: {
          preserveAspectRatio: 'xMidYMid meet',
          // Without this, blurs and drop shadows get clipped by the default
          // filter region — the single most common "it looks wrong here" bug.
          filterSize: {
            width: '300%',
            height: '300%',
            x: '-100%',
            y: '-100%',
          },
          // The SVG carries the animation's own name for screen readers.
          title: activeJson.nm || 'Lottie animation',
        },
      });
    } catch (err: any) {
      onError(err?.message || 'Failed to build the animation');
      return;
    }

    animRef.current = instance;

    // Frame-exact scrubbing: without this lottie interpolates between frames and
    // `enterFrame` reports fractional times that make the slider jitter.
    instance.setSubframe(false);

    const total = Math.round(instance.getDuration(true) || activeJson.op || 100);
    const rate = instance.frameRate || activeJson.fr || 30;
    setTotalFrames(total);
    setFrameRate(rate);
    onMeta({ totalFrames: total, frameRate: rate, inPoint: instance.firstFrame || 0 });

    // A Lottie can fail *after* it parses — a broken expression, an asset that
    // will not decode. The old try/catch only ever saw synchronous throws.
    const onDataFailed = () => onError(t.error_render);
    instance.addEventListener('data_failed', onDataFailed);
    instance.addEventListener('error', onDataFailed);

    // Throttled playhead: the raw event fires per frame, the React state
    // follows it ten times a second. The ref stays exact for exports.
    let pending: ReturnType<typeof setTimeout> | undefined;
    const onEnterFrame = (event: any) => {
      frameRef.current = event.currentTime;
      if (pending !== undefined) return;
      pending = setTimeout(() => {
        pending = undefined;
        setCurrentFrame(Math.round(frameRef.current));
      }, 100);
    };
    instance.addEventListener('enterFrame', onEnterFrame);

    // Restore the playhead and the transport state.
    instance.setSpeed(speedRef.current);
    instance.setDirection(reverseRef.current ? -1 : 1);
    instance.setLoop(loopRef.current);
    const target = resumeFrame > 0 && resumeFrame < total ? resumeFrame : 0;
    if (wasPlaying) instance.goToAndPlay(target, true);
    else instance.goToAndStop(target, true);

    return () => {
      clearTimeout(pending);
      instance.removeEventListener('enterFrame', onEnterFrame);
      instance.removeEventListener('data_failed', onDataFailed);
      instance.removeEventListener('error', onDataFailed);
      instance.destroy();
      // Nulling this matters: the old code left the ref pointing at a destroyed
      // instance, so the transport buttons kept calling methods on it.
      if (animRef.current === instance) animRef.current = null;
    };
    // `speed`, `loop` and `reverse` are applied imperatively below — listing
    // them here would rebuild the whole animation every time they change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lottie, activeJson]);

  isPlayingRef.current = isPlaying;
  speedRef.current = speed;
  loopRef.current = loop;
  reverseRef.current = reverse;

  // -------------------------------------------------------------------------
  // Transport, applied without rebuilding
  // -------------------------------------------------------------------------
  useEffect(() => {
    animRef.current?.setSpeed(speed);
  }, [speed]);

  useEffect(() => {
    animRef.current?.setDirection(reverse ? -1 : 1);
  }, [reverse]);

  useEffect(() => {
    animRef.current?.setLoop(loop);
  }, [loop]);

  useEffect(() => {
    const anim = animRef.current;
    if (!anim) return;
    if (trim) anim.setSegment(trim[0], trim[1]);
    else anim.resetSegments(true);
  }, [trim, activeJson]);

  // -------------------------------------------------------------------------
  // Controls
  // -------------------------------------------------------------------------
  const play = useCallback(() => {
    const anim = animRef.current;
    if (!anim) return;
    anim.play();
    setIsPlaying(true);
  }, []);

  const pause = useCallback(() => {
    const anim = animRef.current;
    if (!anim) return;
    anim.pause();
    setIsPlaying(false);
    setCurrentFrame(Math.round(frameRef.current));
  }, []);

  const togglePlay = useCallback(() => {
    if (isPlayingRef.current) pause();
    else play();
  }, [pause, play]);

  const seek = useCallback((frame: number) => {
    const anim = animRef.current;
    if (!anim) return;
    const clamped = Math.max(0, Math.min(frame, Math.max(0, (anim.totalFrames || 1) - 1)));
    anim.goToAndStop(clamped, true);
    frameRef.current = clamped;
    setCurrentFrame(clamped);
    setIsPlaying(false);
  }, []);

  const step = useCallback(
    (delta: number) => {
      seek(Math.round(frameRef.current) + delta);
    },
    [seek]
  );

  const stop = useCallback(() => {
    const anim = animRef.current;
    if (!anim) return;
    anim.stop();
    frameRef.current = 0;
    setCurrentFrame(0);
    setIsPlaying(false);
  }, []);

  // -------------------------------------------------------------------------
  // Zoom & pan
  // -------------------------------------------------------------------------
  const fit = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const zoomBy = useCallback((factor: number, origin?: { x: number; y: number }) => {
    setZoom(prevZoom => {
      const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prevZoom * factor));
      if (origin) {
        // Keep the point under the cursor pinned while the scale changes.
        const ratio = next / prevZoom;
        setPan(prevPan => ({
          x: origin.x - (origin.x - prevPan.x) * ratio,
          y: origin.y - (origin.y - prevPan.y) * ratio,
        }));
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    // Registered natively because React's onWheel is passive, and a passive
    // listener cannot preventDefault the page scroll.
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey && !event.shiftKey && Math.abs(event.deltaY) < 4) return;
      event.preventDefault();
      const rect = viewport.getBoundingClientRect();
      zoomBy(event.deltaY < 0 ? 1.12 : 1 / 1.12, {
        x: event.clientX - rect.left - rect.width / 2,
        y: event.clientY - rect.top - rect.height / 2,
      });
    };
    viewport.addEventListener('wheel', onWheel, { passive: false });
    return () => viewport.removeEventListener('wheel', onWheel);
  }, [zoomBy]);

  const dragRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const onPointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0 && event.button !== 1) return;
    dragRef.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y };
    (event.target as Element).setPointerCapture?.(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    setPan({ x: drag.panX + (event.clientX - drag.x), y: drag.panY + (event.clientY - drag.y) });
  };

  const endDrag = (event: React.PointerEvent) => {
    dragRef.current = null;
    (event.target as Element).releasePointerCapture?.(event.pointerId);
  };

  // -------------------------------------------------------------------------
  // Keyboard shortcuts, scoped to the stage
  // -------------------------------------------------------------------------
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
      // Only act when the pointer is over the player, so the page stays usable.
      if (!viewportRef.current?.matches(':hover') && !hostRef.current?.contains(document.activeElement)) {
        return;
      }

      const jump = event.shiftKey ? 10 : 1;
      switch (event.key) {
        case ' ':
          event.preventDefault();
          togglePlay();
          break;
        case 'ArrowLeft':
          event.preventDefault();
          step(-jump);
          break;
        case 'ArrowRight':
          event.preventDefault();
          step(jump);
          break;
        case 'Home':
          event.preventDefault();
          seek(0);
          break;
        case 'End':
          event.preventDefault();
          seek(totalFrames - 1);
          break;
        case 'l':
        case 'L':
          setLoop(value => !value);
          break;
        case 'r':
        case 'R':
          setReverse(value => !value);
          break;
        case '+':
        case '=':
          zoomBy(1.2);
          break;
        case '-':
        case '_':
          zoomBy(1 / 1.2);
          break;
        case '0':
          fit();
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fit, seek, step, togglePlay, totalFrames, zoomBy]);

  // -------------------------------------------------------------------------
  // Rendering
  // -------------------------------------------------------------------------
  const last = Math.max(1, totalFrames - 1);
  const swatch = (mode: BgMode, label: string, style: React.CSSProperties, cls = '') => (
    <button key={mode} type="button" aria-label={label} title={label} aria-pressed={bgMode === mode} onClick={() => setBgMode(mode)} style={style} className={cx('ui-focus relative w-7 h-7 rounded-full cursor-pointer ring-1 ring-ui-border-strong', bgMode === mode && 'ring-[3px] ring-acc-text', cls)}>
      {mode === 'custom' && <input type="color" value={customBg} onChange={e => { setCustomBg(e.target.value); setBgMode('custom'); }} aria-label={label} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />}
    </button>
  );

  return (
    <div ref={hostRef} className="rounded-ui-xl bg-ui-surface shadow-ui-card overflow-hidden" tabIndex={-1}>
      <div
        ref={viewportRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className={cx('relative w-full h-[46vh] min-h-72 lg:h-[56vh] overflow-hidden touch-none cursor-grab active:cursor-grabbing', bgMode === 'checkered' && 'ui-checker')}
        style={bgMode === 'checkered' ? undefined : { backgroundColor: bgMode === 'white' ? '#ffffff' : bgMode === 'dark' ? '#16161a' : customBg }}
      >
        <div className="absolute inset-0 flex items-center justify-center origin-center" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}>
          <div ref={containerRef} className="w-full h-full" />
        </div>
        {comparing && <span className="absolute top-3 start-3 px-3 py-1.5 rounded-full bg-ui-raised text-[13px] font-medium pointer-events-none">{t.compare_badge}</span>}
        <div className="absolute top-3 end-3 flex items-center gap-1 rounded-full bg-ui-raised/90 backdrop-blur p-1 shadow-ui-knob" onPointerDown={e => e.stopPropagation()}>
          <Button size="icon-sm" variant="ghost" aria-label={t.zoom_out} title={t.zoom_out} icon={<ZoomOut />} onClick={() => zoomBy(1 / 1.25)} />
          <button type="button" onClick={fit} title={t.zoom_fit} className="ui-focus min-w-12 h-9 rounded-full text-[13px] tabular-nums cursor-pointer hover:bg-ui-fill">{Math.round(zoom * 100)} %</button>
          <Button size="icon-sm" variant="ghost" aria-label={t.zoom_in} title={t.zoom_in} icon={<ZoomIn />} onClick={() => zoomBy(1.25)} />
        </div>
        {compareJson && (
          <button type="button" onPointerDown={e => { e.stopPropagation(); setComparing(true); }} onPointerUp={() => setComparing(false)} onPointerLeave={() => setComparing(false)} title={t.compare_hint} className="ui-focus absolute bottom-3 end-3 h-9 px-3.5 rounded-full bg-ui-raised/90 backdrop-blur text-[13px] font-medium cursor-pointer select-none shadow-ui-knob">{t.compare_label}</button>
        )}
      </div>

      <div className="px-4 pt-4 pb-4 space-y-3">
        <div className="flex items-center gap-3 text-[13px] text-ui-muted tabular-nums">
          <span className="w-10">{currentFrame}</span>
          <Slider label={t.label_timeline} min={0} max={last} value={Math.min(currentFrame, last)} onChange={seek} />
          <span className="shrink-0 text-end">{totalFrames} <span className="text-ui-subtle">({(frameRate > 0 ? totalFrames / frameRate : 0).toFixed(2)} s)</span></span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div className="flex items-center gap-1">
            <Button size="icon-sm" variant="ghost" aria-label={t.btn_rewind} title={t.btn_rewind} icon={<SkipBack />} onClick={() => seek(0)} />
            <Button size="icon-sm" variant="ghost" aria-label={t.btn_prev_frame} title={t.btn_prev_frame} icon={<ChevronLeft />} onClick={() => step(-1)} />
            <Button size="icon" variant="primary" aria-label={isPlaying ? t.btn_pause : t.btn_play} icon={isPlaying ? <Pause fill="currentColor" /> : <Play fill="currentColor" />} onClick={togglePlay} />
            <Button size="icon-sm" variant="ghost" aria-label={t.btn_next_frame} title={t.btn_next_frame} icon={<ChevronRight />} onClick={() => step(1)} />
            <Button size="icon-sm" variant="ghost" aria-label={t.btn_stop} title={t.btn_stop} icon={<Square />} onClick={stop} />
          </div>
          <div className="flex items-center gap-2">
            <Chip active={loop} onClick={() => setLoop(v => !v)}><Repeat />{t.label_loop}</Chip>
            <Chip active={reverse} onClick={() => setReverse(v => !v)}>{t.label_reverse}</Chip>
            <Select label={t.label_speed} value={String(speed)} onChange={v => setSpeed(Number(v))} options={SPEED_PRESETS.map(v => ({ value: String(v), label: `${v}×` }))} />
          </div>
          <div className="flex items-center gap-2" role="group" aria-label={t.label_bg_color}>
            {swatch('checkered', t.bg_checkered, {}, 'ui-checker')}
            {swatch('white', t.bg_white, { background: '#fff' })}
            {swatch('dark', t.bg_dark, { background: '#16161a' })}
            {swatch('custom', t.bg_custom, { background: bgMode === 'custom' ? customBg : 'conic-gradient(#ff5f57,#ffd60a,#30d158,#0a84ff,#bf5af2,#ff5f57)' })}
          </div>
        </div>
      </div>
    </div>
  );
});
