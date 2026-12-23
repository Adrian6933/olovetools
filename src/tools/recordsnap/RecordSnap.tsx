import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Mic, MicOff, Monitor, Pause, PictureInPicture2, Play, Square, Volume2, VolumeX } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Chip, Disclosure, Row, Segmented, Select, Slider, Switch, TextArea, Toaster, clock, cx } from '../../components/ui';
import { LevelMeter } from './components/LevelMeter';
import { Finish } from './components/Finish';
import { Prompter } from './components/Prompter';
import { FloatingControls, canFloat } from './components/FloatingControls';
import type { AudioSource, ContainerMode, DeviceOption, FpsMode, OverlayState, QualityMode, RecordMode, RecordingResult, RecordingStatus, ResolutionMode, SurfaceKind } from './types';
import { RES_CAP, audioBitrate, availableContainers, buildAudioGraph, capSize, captureDisplay, captureUser, codecLabel, createCompositor, createHiddenVideo, createTicker, destroyHiddenVideo, extFor, formatBitrate, formatBytes, listDevices, supportedMime, videoBitrate, type AudioGraph, type Compositor, type Ticker } from './lib/recorder';

const DEFAULT_OVERLAY: OverlayState = { x: 1, y: 1, size: 0.22, shape: 'circle', mirror: true, ring: true };

export default function RecordSnap({ lang, t }: ToolProps) {
  const ui = t.ui;
  const [script, setScript] = useState('');
  const [floating, setFloating] = useState(false);
  // --- Capture settings (locked once sources are armed) --------------------
  const [mode, setMode] = useState<RecordMode>('screen');
  const [audioSource, setAudioSource] = useState<AudioSource>('mic');
  const [resolution, setResolution] = useState<ResolutionMode>('native');
  const [fps, setFps] = useState<FpsMode>(30);
  const [cameraId, setCameraId] = useState('');
  const [micId, setMicId] = useState('');
  const [voiceProcessing, setVoiceProcessing] = useState(true);

  // --- Encoder settings (free to change right up to the first frame) -------
  // Se averigua tras montar, no al renderizar: en el servidor no hay
  // MediaRecorder, asi que alli salia solo WEBM y desactivado, en el navegador
  // MP4 y WEBM, y React tiraba la hidratacion entera de la herramienta.
  const [containers, setContainers] = useState<ContainerMode[]>(['mp4', 'webm']);
  const [containersReady, setContainersReady] = useState(false);
  const [container, setContainer] = useState<ContainerMode>('mp4');
  const [quality, setQuality] = useState<QualityMode>('balanced');
  const [countdownSeconds, setCountdownSeconds] = useState(3);

  // --- Live, editable during the recording ---------------------------------
  const [overlay, setOverlay] = useState<OverlayState>(DEFAULT_OVERLAY);
  const [micMuted, setMicMuted] = useState(false);
  const [sysMuted, setSysMuted] = useState(false);

  // --- Machine state -------------------------------------------------------
  const [status, setStatus] = useState<RecordingStatus>('idle');
  const [countdown, setCountdown] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [bytes, setBytes] = useState(0);
  const [result, setResult] = useState<RecordingResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<{ cameras: DeviceOption[]; mics: DeviceOption[] }>({
    cameras: [],
    mics: [],
  });
  const [surface, setSurface] = useState<SurfaceKind>('unknown');
  const [showScreenPreview, setShowScreenPreview] = useState(true);
  const [supported, setSupported] = useState(true);

  // --- Refs ----------------------------------------------------------------
  const screenStreamRef = useRef<MediaStream | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const audioGraphRef = useRef<AudioGraph | null>(null);
  const compositorRef = useRef<Compositor | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const bytesRef = useRef(0);
  const hiddenScreenRef = useRef<HTMLVideoElement | null>(null);
  const hiddenCamRef = useRef<HTMLVideoElement | null>(null);
  const statsTickerRef = useRef<Ticker | null>(null);
  const resultUrlRef = useRef<string | null>(null);
  const targetRef = useRef({ w: 1280, h: 720 });
  const startedAtRef = useRef(0);
  const pausedTotalRef = useRef(0);
  const pauseStartedRef = useRef(0);
  const elapsedRef = useRef(0);
  const autoStartRef = useRef(false);
  const launchingRef = useRef(false);
  const overlayRef = useRef(overlay);
  overlayRef.current = overlay;

  const camPreviewRef = useRef<HTMLVideoElement | null>(null);
  const screenPreviewRef = useRef<HTMLVideoElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const isLive = status === 'recording' || status === 'paused';
  const isBusy = status !== 'idle' && status !== 'error' && status !== 'done';
  const needsCam = mode === 'camera' || mode === 'both';
  const needsScreen = mode === 'screen' || mode === 'both';
  const needsMic = audioSource === 'mic' || audioSource === 'both';
  const needsSystem = audioSource === 'system' || audioSource === 'both';

  // Igual que los formatos: el codec solo se sabe en el navegador. Mientras no
  // se ha montado vale '' en los dos lados y la fila del codec aparece despues.
  const activeMime = useMemo(
    () => (containersReady ? supportedMime(container) || supportedMime(container === 'mp4' ? 'webm' : 'mp4') || '' : ''),
    [container, containersReady]
  );
  // Before arming there is no real frame size yet, so the panel previews the
  // bitrate against the selected cap (or 1080p for "native").
  const plannedBitrate = useMemo(() => {
    const armedDims = status === 'armed' || status === 'recording' || status === 'paused';
    const dims = armedDims ? targetRef.current : RES_CAP[resolution] || { w: 1920, h: 1080 };
    return videoBitrate(dims.w, dims.h, fps, quality);
  }, [fps, quality, status, resolution]);

  // ==========================================================================
  // Capability check
  // ==========================================================================
  useEffect(() => {
    const ok =
      typeof MediaRecorder !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      !!navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function';
    setSupported(ok);
    const real = availableContainers();
    setContainers(real);
    setContainersReady(true);
    if (ok && real.length && !real.includes(container)) setContainer(real[0]);
    void listDevices().then(setDevices);
  }, []);

  // ==========================================================================
  // Teardown
  // ==========================================================================
  const teardown = useCallback(() => {
    statsTickerRef.current?.stop();
    statsTickerRef.current = null;

    compositorRef.current?.stop();
    compositorRef.current = null;

    destroyHiddenVideo(hiddenScreenRef.current);
    destroyHiddenVideo(hiddenCamRef.current);
    hiddenScreenRef.current = null;
    hiddenCamRef.current = null;

    audioGraphRef.current?.close();
    audioGraphRef.current = null;

    [screenStreamRef, camStreamRef].forEach(ref => {
      ref.current?.getTracks().forEach(track => {
        track.onended = null;
        track.stop();
      });
      ref.current = null;
    });

    if (camPreviewRef.current) camPreviewRef.current.srcObject = null;
    if (screenPreviewRef.current) screenPreviewRef.current.srcObject = null;
  }, []);

  useEffect(
    () => () => {
      teardown();
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    },
    [teardown]
  );

  // Leaving mid-recording loses the file — the browser gets to warn about that.
  useEffect(() => {
    if (!isLive && status !== 'armed') return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isLive, status]);

  // ==========================================================================
  // Arming: grab the sources and show them. Nothing is recorded yet.
  // ==========================================================================
  const failWith = useCallback(
    (err: any) => {
      teardown();
      const name = err?.name || '';
      const message =
        name === 'NotAllowedError'
          ? t.errorDenied
          : name === 'NotFoundError' || name === 'OverconstrainedError'
            ? t.errorNoDevice
            : err?.message || String(err);
      setError(message);
      setStatus('error');
      autoStartRef.current = false;
    },
    [teardown, t]
  );

  const arm = useCallback(
    async (autoStart = false) => {
      if (!supported) return;
      autoStartRef.current = autoStart;
      setError(null);
      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current);
        resultUrlRef.current = null;
      }
      setResult(null);
      setStatus('arming');

      try {
        let micStream: MediaStream | null = null;

        if (needsCam || needsMic) {
          const stream = await captureUser({
            video: needsCam,
            audio: needsMic,
            cameraId: cameraId || undefined,
            micId: micId || undefined,
            fps,
            resolution,
            voiceProcessing,
          });
          camStreamRef.current = stream;
          micStream = needsMic ? stream : null;
        }

        if (needsScreen) {
          const display = await captureDisplay({ fps, resolution, systemAudio: needsSystem });
          screenStreamRef.current = display.stream;
          setSurface(display.surface);
          // Mirroring a whole-monitor capture back into the page films itself.
          setShowScreenPreview(display.surface !== 'monitor');
          display.stream.getVideoTracks().forEach(track => {
            track.onended = () => handleSurfaceEnded();
          });
        }

        const systemAudioStream =
          needsSystem && screenStreamRef.current && screenStreamRef.current.getAudioTracks().length
            ? new MediaStream(screenStreamRef.current.getAudioTracks())
            : null;
        audioGraphRef.current = buildAudioGraph(micStream, systemAudioStream);
        audioGraphRef.current?.setMicMuted(micMuted);
        audioGraphRef.current?.setSystemMuted(sysMuted);

        // Work out the frame the encoder will actually see.
        const source =
          mode === 'camera'
            ? camStreamRef.current?.getVideoTracks()[0]
            : screenStreamRef.current?.getVideoTracks()[0];
        if (!source) throw new Error(t.errorNoTrack);
        const s = source.getSettings();
        targetRef.current = capSize(s.width || 1280, s.height || 720, resolution);

        if (mode === 'both') {
          const screenVideo = createHiddenVideo(new MediaStream(screenStreamRef.current!.getVideoTracks()));
          const camVideo = createHiddenVideo(new MediaStream(camStreamRef.current!.getVideoTracks()));
          hiddenScreenRef.current = screenVideo;
          hiddenCamRef.current = camVideo;
          await Promise.all([
            screenVideo.play().catch(() => undefined),
            camVideo.play().catch(() => undefined),
          ]);
          compositorRef.current = createCompositor({
            screen: screenVideo,
            cam: camVideo,
            width: targetRef.current.w,
            height: targetRef.current.h,
            fps,
            overlay: () => overlayRef.current,
          });
        }

        // Labels only exist after the first grant, so this is the useful moment.
        void listDevices().then(setDevices);
        setStatus('armed');
      } catch (err) {
        failWith(err);
      }
    },
    [
      supported,
      needsCam,
      needsMic,
      needsScreen,
      needsSystem,
      cameraId,
      micId,
      fps,
      resolution,
      voiceProcessing,
      mode,
      micMuted,
      sysMuted,
      failWith,
      t,
    ]
  );

  const disarm = useCallback(() => {
    teardown();
    autoStartRef.current = false;
    setStatus('idle');
    setElapsed(0);
    setBytes(0);
    setCountdown(0);
  }, [teardown]);

  // ==========================================================================
  // Recording
  // ==========================================================================
  const finalize = useCallback(
    (mime: string) => {
      const blob = new Blob(chunksRef.current, { type: mime });
      chunksRef.current = [];

      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      const url = URL.createObjectURL(blob);
      resultUrlRef.current = url;

      setResult({
        url,
        blob,
        mime,
        ext: extFor(mime),
        bytes: blob.size,
        duration: elapsedRef.current,
        width: targetRef.current.w,
        height: targetRef.current.h,
      });
      setStatus('done');
      teardown();
    },
    [teardown]
  );

  const launchRecorder = useCallback(() => {
    if (launchingRef.current) return;
    launchingRef.current = true;

    try {
      const stream = new MediaStream();
      const videoTrack =
        mode === 'both'
          ? compositorRef.current?.stream.getVideoTracks()[0]
          : mode === 'camera'
            ? camStreamRef.current?.getVideoTracks()[0]
            : screenStreamRef.current?.getVideoTracks()[0];
      if (!videoTrack) throw new Error(t.errorNoTrack);
      stream.addTrack(videoTrack);
      audioGraphRef.current?.tracks.forEach(track => stream.addTrack(track));

      const mime = activeMime;
      const options: MediaRecorderOptions = {
        ...(mime ? { mimeType: mime } : {}),
        // Without this MediaRecorder settles for ~2.5 Mbit/s at any resolution.
        videoBitsPerSecond: videoBitrate(targetRef.current.w, targetRef.current.h, fps, quality),
        ...(audioGraphRef.current ? { audioBitsPerSecond: audioBitrate(quality) } : {}),
      };

      chunksRef.current = [];
      bytesRef.current = 0;
      const recorder = new MediaRecorder(stream, options);
      recorderRef.current = recorder;

      recorder.ondataavailable = e => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
          bytesRef.current += e.data.size;
        }
      };
      recorder.onstop = () => finalize(recorder.mimeType || mime || 'video/webm');
      recorder.onerror = (e: any) => failWith(e?.error || new Error('MediaRecorder failed'));

      recorder.start(1000);

      startedAtRef.current = performance.now();
      pausedTotalRef.current = 0;
      pauseStartedRef.current = 0;
      elapsedRef.current = 0;
      setElapsed(0);
      setBytes(0);
      setStatus('recording');

      statsTickerRef.current?.stop();
      statsTickerRef.current = createTicker(250, () => {
        const paused = pauseStartedRef.current ? performance.now() - pauseStartedRef.current : 0;
        elapsedRef.current =
          (performance.now() - startedAtRef.current - pausedTotalRef.current - paused) / 1000;
        setElapsed(elapsedRef.current);
        setBytes(bytesRef.current);
      });
    } catch (err) {
      failWith(err);
    } finally {
      launchingRef.current = false;
    }
  }, [mode, activeMime, fps, quality, finalize, failWith, t]);

  const beginRecording = useCallback(
    (skipCountdown = false) => {
      if (status !== 'armed') return;
      if (skipCountdown || countdownSeconds <= 0) {
        launchRecorder();
        return;
      }
      setCountdown(countdownSeconds);
      setStatus('countdown');
    },
    [status, countdownSeconds, launchRecorder]
  );

  // The countdown lives in an effect, not inside a setState updater — that is
  // what used to fire the capture twice under StrictMode.
  useEffect(() => {
    if (status !== 'countdown') return;
    if (countdown <= 0) {
      launchRecorder();
      return;
    }
    const id = window.setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => window.clearTimeout(id);
  }, [status, countdown, launchRecorder]);

  // Auto-start path: "record immediately" skips the armed preview entirely.
  useEffect(() => {
    if (status === 'armed' && autoStartRef.current) {
      autoStartRef.current = false;
      launchRecorder();
    }
  }, [status, launchRecorder]);

  const pauseRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder?.state !== 'recording') return;
    recorder.pause();
    pauseStartedRef.current = performance.now();
    setStatus('paused');
  }, []);

  const resumeRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder?.state !== 'paused') return;
    recorder.resume();
    if (pauseStartedRef.current) {
      pausedTotalRef.current += performance.now() - pauseStartedRef.current;
      pauseStartedRef.current = 0;
    }
    setStatus('recording');
  }, []);

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current;
    // Settle the final duration here: the stats ticker only samples every 250ms
    // and it is about to be stopped.
    if (startedAtRef.current) {
      const paused = pauseStartedRef.current ? performance.now() - pauseStartedRef.current : 0;
      elapsedRef.current =
        (performance.now() - startedAtRef.current - pausedTotalRef.current - paused) / 1000;
    }
    statsTickerRef.current?.stop();
    statsTickerRef.current = null;
    if (recorder && recorder.state !== 'inactive') {
      setStatus('processing');
      recorder.stop();
    } else {
      disarm();
    }
  }, [disarm]);

  /** The user hit "Stop sharing" in the browser bar. */
  const handleSurfaceEnded = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') stopRecording();
    else disarm();
  }, [stopRecording, disarm]);

  const toggleMic = useCallback(() => {
    setMicMuted(prev => {
      audioGraphRef.current?.setMicMuted(!prev);
      return !prev;
    });
  }, []);

  const toggleSystem = useCallback(() => {
    setSysMuted(prev => {
      audioGraphRef.current?.setSystemMuted(!prev);
      return !prev;
    });
  }, []);

  // ==========================================================================
  // Keyboard shortcuts
  // ==========================================================================
  useEffect(() => {
    if (!isLive && status !== 'armed') return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (status === 'recording') pauseRecording();
        else if (status === 'paused') resumeRecording();
        else if (status === 'armed') beginRecording();
      } else if (e.key === 'Escape' && isLive) {
        e.preventDefault();
        stopRecording();
      } else if ((e.key === 'm' || e.key === 'M') && needsMic) {
        e.preventDefault();
        toggleMic();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isLive, status, needsMic, pauseRecording, resumeRecording, beginRecording, stopRecording, toggleMic]);

  // ==========================================================================
  // Preview wiring — bound in an effect so the element is guaranteed to exist.
  // The old code assigned srcObject before the <video> was mounted, which is
  // why the webcam preview was always black.
  // ==========================================================================
  useEffect(() => {
    const cam = camPreviewRef.current;
    if (cam && camStreamRef.current && mode === 'camera') {
      cam.srcObject = camStreamRef.current;
      cam.play().catch(() => undefined);
    }
    const screen = screenPreviewRef.current;
    if (screen && screenStreamRef.current && mode === 'screen' && showScreenPreview) {
      screen.srcObject = new MediaStream(screenStreamRef.current.getVideoTracks());
      screen.play().catch(() => undefined);
    }
  }, [status, mode, showScreenPreview]);

  // The composited canvas is the preview in "screen + webcam" mode, so what you
  // see is byte-for-byte what is being encoded.
  useEffect(() => {
    const host = canvasHostRef.current;
    const canvas = compositorRef.current?.canvas;
    if (!host || !canvas) return;
    canvas.className = 'max-w-full max-h-full touch-none cursor-move';
    host.appendChild(canvas);
    return () => {
      if (canvas.parentNode === host) host.removeChild(canvas);
    };
  }, [status, mode]);

  // ==========================================================================
  // Overlay dragging
  // ==========================================================================
  const moveOverlayTo = useCallback((clientX: number, clientY: number) => {
    const canvas = compositorRef.current?.canvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const px = ((clientX - rect.left) / rect.width) * canvas.width;
    const py = ((clientY - rect.top) / rect.height) * canvas.height;
    const short = Math.min(canvas.width, canvas.height);
    const box = short * overlayRef.current.size;
    const margin = short * 0.03;
    const spanX = canvas.width - box - margin * 2;
    const spanY = canvas.height - box - margin * 2;

    const clamp = (v: number) => Math.min(1, Math.max(0, v));
    setOverlay(prev => ({
      ...prev,
      x: spanX > 0 ? clamp((px - margin - box / 2) / spanX) : 0,
      y: spanY > 0 ? clamp((py - margin - box / 2) / spanY) : 0,
    }));
  }, []);

  const onOverlayPointerDown = (e: React.PointerEvent) => {
    if (mode !== 'both' || !compositorRef.current) return;
    draggingRef.current = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    moveOverlayTo(e.clientX, e.clientY);
  };
  const onOverlayPointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current) return;
    moveOverlayTo(e.clientX, e.clientY);
  };
  const onOverlayPointerUp = (e: React.PointerEvent) => {
    draggingRef.current = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      /* pointer already released */
    }
  };

  // ==========================================================================
  // Output
  // ==========================================================================
  const fileName = useCallback(
    (ext: string) => {
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      return `RecordSnap-${stamp}.${ext}`;
    },
    []
  );

  const startOver = useCallback(() => {
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = null;
    }
    setResult(null);
    setError(null);
    setElapsed(0);
    setBytes(0);
    setStatus('idle');
  }, []);

  const armed = status === 'armed', idle = status === 'idle' || status === 'error';
  const locked = !idle;
  const bubble = mode === 'both' && (armed || isLive || status === 'countdown');
  const main = 'ui-focus grid place-items-center rounded-full cursor-pointer transition-transform active:scale-95 disabled:opacity-40';

  if (!supported) return <p className="rounded-ui-xl bg-ui-surface shadow-ui-card p-8 text-center text-ui-muted">{t.unsupportedText}</p>;
  if (status === 'done' && result) return <><Toaster closeLabel={ui.close} /><Finish result={result} name={fileName(result.ext).replace(/\.\w+$/, '')} t={t} lang={lang} onAgain={startOver} /></>;

  return (
    <div className="space-y-5">
      <Toaster closeLabel={ui.close} />
      <div className="flex justify-center">
        <Segmented label={t.modeLabel} value={mode} onChange={setMode} options={[{ value: 'screen', label: t.modeScreen, disabled: locked }, { value: 'both', label: t.modeBoth, disabled: locked }, { value: 'camera', label: t.modeCamera, disabled: locked }]} />
      </div>

      {/* Stage */}
      <div className={cx('relative overflow-hidden rounded-[1.75rem] w-full aspect-video max-h-[max(24rem,calc(100dvh-17rem))] max-sm:aspect-[4/5] grid place-items-center transition-shadow', status === 'recording' ? 'shadow-[0_0_0_2px_var(--ui-accent)]' : 'shadow-ui-card', idle || status === 'arming' ? 'bg-ui-surface' : 'bg-black')}>
        {(idle || status === 'arming') && (
          <div className="flex flex-col items-center gap-6 px-6 text-center">
            <div className="relative h-28 w-44 text-ui-subtle" aria-hidden="true">
              {mode !== 'camera' && <Monitor className="absolute inset-0 m-auto w-28 h-28 stroke-[.7]" />}
              {mode === 'camera' && <Camera className="absolute inset-0 m-auto w-24 h-24 stroke-[.8]" />}
              {mode === 'both' && <span className="absolute right-6 bottom-5 grid place-items-center w-12 h-12 rounded-full bg-ui-raised shadow-ui-pop text-acc-text"><Camera className="w-5 h-5 stroke-[1.5]" /></span>}
            </div>
            {status === 'error' && <p role="alert" className="max-w-md text-sm text-ui-danger">{error}</p>}
            <button type="button" onClick={() => void arm()} disabled={status === 'arming'} aria-label={t.armBtn} className={cx(main, 'w-20 h-20 ring-4 ring-ui-text/85 ring-offset-0 p-1.5 bg-transparent')}><span className="block w-full h-full rounded-full bg-acc" /></button>
            <p className="text-[15px] text-ui-muted max-w-sm">{status === 'arming' ? t.armingBtn : t[`mode${mode === 'screen' ? 'Screen' : mode === 'both' ? 'Both' : 'Camera'}Desc`]}</p>
          </div>
        )}

        {!idle && status !== 'arming' && <>
          {mode === 'camera' && <video ref={camPreviewRef} muted playsInline className={cx('w-full h-full object-contain', overlay.mirror && '-scale-x-100')} />}
          {mode === 'screen' && (showScreenPreview ? <video ref={screenPreviewRef} muted playsInline className="w-full h-full object-contain" /> : (
            <div className="max-w-md text-center px-6 space-y-4 text-white/70"><p className="text-[15px]">{t.monitorWarning}</p><Button size="sm" className="bg-white/15! text-white!" onClick={() => setShowScreenPreview(true)}>{t.previewToggle}</Button></div>
          ))}
          {mode === 'both' && <div ref={canvasHostRef} className="absolute inset-0 grid place-items-center" onPointerDown={onOverlayPointerDown} onPointerMove={onOverlayPointerMove} onPointerUp={onOverlayPointerUp} onPointerCancel={onOverlayPointerUp} />}
          {mode === 'camera' && script.trim() && <Prompter text={script} running={status === 'recording'} t={t} />}
        </>}

        {status === 'countdown' && <div className="absolute inset-0 grid place-items-center bg-black/55 text-white"><span key={countdown} className="text-[9rem] leading-none font-semibold tabular-nums" aria-live="assertive">{countdown}</span><Button size="sm" className="absolute bottom-6 bg-white/15! text-white!" onClick={() => setCountdown(0)}>{t.skipCountdownBtn}</Button></div>}
        {status === 'processing' && <p className="absolute inset-0 grid place-items-center bg-black/70 text-white">{t.statusProcessing}</p>}
        {isLive && <span className="absolute top-4 start-4 flex items-center gap-2 rounded-full bg-black/60 backdrop-blur px-3.5 h-9 text-white text-[15px] tabular-nums"><span className={cx('w-2.5 h-2.5 rounded-full bg-[#ff453a]', status === 'recording' && 'animate-pulse')} />{clock(elapsed, false)}<span className="text-white/60 text-[13px]">{formatBytes(bytes)}</span></span>}
      </div>

      {/* Transport */}
      {(armed || isLive) && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {needsMic && <Button variant={micMuted ? 'danger' : 'secondary'} icon={micMuted ? <MicOff /> : <Mic />} onClick={toggleMic} title={t.shortcutMute}>{micMuted ? t.micUnmuteBtn : t.micMuteBtn}</Button>}
          {needsSystem && <Button variant={sysMuted ? 'danger' : 'secondary'} icon={sysMuted ? <VolumeX /> : <Volume2 />} onClick={toggleSystem}>{sysMuted ? t.sysUnmuteBtn : t.sysMuteBtn}</Button>}
          {armed ? <>
            <button type="button" onClick={() => beginRecording()} aria-label={t.startBtn} title={t.startBtn} className={cx(main, 'w-16 h-16 ring-[3px] ring-ui-text/85 p-1')}><span className="block w-full h-full rounded-full bg-acc" /></button>
            <Button onClick={disarm}>{t.changeSourcesBtn}</Button>
          </> : <>
            <Button icon={status === 'paused' ? <Play /> : <Pause />} onClick={status === 'paused' ? resumeRecording : pauseRecording} title={t.shortcutPause}>{status === 'paused' ? t.resumeBtn : t.pauseBtn}</Button>
            <button type="button" onClick={stopRecording} aria-label={t.stopBtn} title={t.shortcutStop} className={cx(main, 'w-16 h-16 ring-[3px] ring-ui-text/85')}><span className="block w-6 h-6 rounded-md bg-acc" /></button>
            {canFloat() && <Button icon={<PictureInPicture2 />} onClick={() => setFloating(f => !f)}>{t.floatBtn}</Button>}
          </>}
          <LevelMeter active={armed || isLive} read={() => audioGraphRef.current?.level() ?? 0} />
        </div>
      )}
      {isLive && floating && <FloatingControls onClosed={() => setFloating(false)} time={clock(elapsed, false)} paused={status === 'paused'} onPause={status === 'paused' ? resumeRecording : pauseRecording} onStop={stopRecording} t={t} />}

      {bubble && (
        <div className="rounded-ui-xl bg-ui-surface shadow-ui-card grid md:grid-cols-[1.4fr_1fr_1fr] md:divide-x max-md:divide-y divide-ui-border">
          <Row label={t.overlaySize} hint={t.overlayDragHint}><Slider className="w-32" label={t.overlaySize} min={10} max={45} value={Math.round(overlay.size * 100)} onChange={v => setOverlay(o => ({ ...o, size: v / 100 }))} /></Row>
          <Row><Segmented label={t.overlayTitle} value={overlay.shape} onChange={shape => setOverlay(o => ({ ...o, shape }))} options={[{ value: 'circle', label: t.overlayCircle }, { value: 'rounded', label: t.overlayRounded }]} /></Row>
          <Row><Chip active={overlay.mirror} onClick={() => setOverlay(o => ({ ...o, mirror: !o.mirror }))}>{t.overlayMirror}</Chip><Chip active={overlay.ring} onClick={() => setOverlay(o => ({ ...o, ring: !o.ring }))}>{t.overlayRing}</Chip></Row>
        </div>
      )}

      {/* Settings, only while nothing is captured */}
      {idle && <>
        <div className="rounded-ui-xl bg-ui-surface shadow-ui-card grid md:grid-cols-3 md:divide-x max-md:divide-y divide-ui-border">
          <Row label={t.labelAudioSource}><Select label={t.labelAudioSource} value={audioSource} onChange={setAudioSource} options={(mode === 'camera' ? ['none', 'mic'] : ['none', 'mic', 'system', 'both']).map(v => ({ value: v as AudioSource, label: t[`audio${v[0].toUpperCase()}${v.slice(1)}`] }))} /></Row>
          <Row label={t.labelMic}><Select className="max-w-44" label={t.labelMic} value={micId} disabled={!needsMic} onChange={setMicId} options={[{ value: '', label: t.optionDefault }, ...devices.mics.map(d => ({ value: d.deviceId, label: d.label }))]} /></Row>
          {needsCam
            ? <Row label={t.labelCamera}><Select className="max-w-44" label={t.labelCamera} value={cameraId} onChange={setCameraId} options={[{ value: '', label: t.optionDefault }, ...devices.cameras.map(d => ({ value: d.deviceId, label: d.label }))]} /></Row>
            : <Row label={t.labelCountdown}><Select label={t.labelCountdown} value={String(countdownSeconds)} onChange={v => setCountdownSeconds(Number(v))} options={['0', '3', '5', '10'].map(v => ({ value: v, label: v === '0' ? t.countdownOff : `${v} s` }))} /></Row>}
        </div>
        {mode === 'camera' && (
          <Disclosure title={t.scriptTitle} hint={t.scriptHint}><TextArea rows={5} value={script} onChange={e => setScript(e.target.value)} aria-label={t.scriptTitle} placeholder={t.scriptPlaceholder} className="px-4! pb-4!" /></Disclosure>
        )}
        <Disclosure title={t.settingsTitle} hint={`${resolution === 'native' ? t.resNative : resolution}, ${fps} fps, ${container.toUpperCase()}`}>
          <div className="grid md:grid-cols-2 md:gap-x-6">
            <Row label={t.labelResolution}><Select label={t.labelResolution} value={resolution} onChange={setResolution} options={[{ value: 'native', label: t.resNative }, { value: '1440p', label: t.res1440p }, { value: '1080p', label: t.res1080p }, { value: '720p', label: t.res720p }]} /></Row>
            <Row label={t.labelFps}><Segmented label={t.labelFps} value={String(fps)} onChange={v => setFps(Number(v) as FpsMode)} options={['15', '24', '30', '60'].map(v => ({ value: v, label: v }))} /></Row>
            <Row label={t.labelQuality} hint={formatBitrate(plannedBitrate)}><Select label={t.labelQuality} value={quality} onChange={setQuality} options={[{ value: 'eco', label: t.qualityEco }, { value: 'balanced', label: t.qualityBalanced }, { value: 'high', label: t.qualityHigh }, { value: 'max', label: t.qualityMax }]} /></Row>
            <Row label={t.labelFormat} hint={activeMime && codecLabel(activeMime)}><Segmented label={t.labelFormat} value={container} onChange={setContainer} options={(['mp4', 'webm'] as ContainerMode[]).map(v => ({ value: v, label: v.toUpperCase(), disabled: !containers.includes(v) }))} /></Row>
            {needsCam && <Row label={t.labelCountdown}><Select label={t.labelCountdown} value={String(countdownSeconds)} onChange={v => setCountdownSeconds(Number(v))} options={['0', '3', '5', '10'].map(v => ({ value: v, label: v === '0' ? t.countdownOff : `${v} s` }))} /></Row>}
            {needsMic && <Row label={t.voiceProcessingLabel} hint={t.voiceProcessingHint}><Switch label={t.voiceProcessingLabel} checked={voiceProcessing} onChange={setVoiceProcessing} /></Row>}
          </div>
        </Disclosure>
      </>}
    </div>
  );
}
