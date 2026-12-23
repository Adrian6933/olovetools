import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Eye, EyeOff, Info, Redo2, Undo2, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Chip, ColorInput, CopyButton, DropZone, Group, NextSteps, NumberInput, Progress, Row, Segmented, Slider, Stat, Switch, TextArea, TextInput, Toaster, buttonClass, cx, toast, useFilePicker } from '../../components/ui';
import { canEncodeMp4 } from '../../lib/encode';
import { Stage, type StageHandle } from './components/Stage';
import { Gallery } from './components/Gallery';
import { PRESETS } from './utils/presetAnimations';
import {
  applyColorMap,
  applyHiddenLayers,
  countLayers,
  describeLayers,
  extractColorRefs,
  groupSwatches,
  isLightHex,
} from './utils/colorHelper';
import {
  LARGE_FILE_BYTES,
  LottieParseError,
  baseName,
  formatBytes,
  readLottieFile,
  readLottieText,
} from './utils/lottieFile';
import { DEFAULT_OPTIMIZE, optimizeLottie } from './utils/optimize';
import {
  canRecordWebm,
  downloadBlob,
  exportCurrentSvg,
  exportDotLottie,
  exportFramePng,
  exportFrameSequenceZip,
  exportMotion,
  exportWebm,
} from './utils/exporters';
import { buildEmbedSnippet, type EmbedFlavor } from './utils/embed';
import { buildDiagnostics, telegramFindings } from './utils/validate';
import type {
  ColorSwatch,
  EditState,
  Finding,
  LottieJson,
  OptimizeOptions,
  OptimizeResult,
  StagedFile,
} from './types';

import { useHandoffIntake } from '../../lib/useHandoff';

interface OpenDocument {
  /** Pristine, never mutated. Every edit is expressed as a patch over this. */
  json: LottieJson;
  name: string;
  source: StagedFile['source'];
}

const ACCEPT = '.json,.lottie,.tgs,.gz,application/json';
const EMPTY_EDIT: EditState = { colors: {}, hiddenLayers: [], trim: null, fps: null };

const PRESET_KEYS = ['spinner', 'square', 'circle', 'gradient'] as const;
type PresetKey = (typeof PRESET_KEYS)[number];

const PRESET_META: Record<PresetKey, string> = { spinner: 'preset_bars', square: 'preset_square', circle: 'preset_circle', gradient: 'preset_gradient' };

/** Cheap structural equality for the (deliberately tiny) edit state. */
function sameEdit(a: EditState, b: EditState): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function interpolate(template: string, count?: number): string {
  return count === undefined ? template : template.replace(/\{n\}/g, String(count));
}

export default function LottieViewer({ lang, t }: ToolProps) {
  const [lottie, setLottie] = useState<any>(null);

  // --- Intake --------------------------------------------------------------
  const [doc, setDoc] = useState<OpenDocument | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [busyReading, setBusyReading] = useState(false);
  const [gallery, setGallery] = useState<StagedFile[]>([]);
  const [urlInput, setUrlInput] = useState('');
  /** Remote file the open document came from, for the share link. */
  const [docUrl, setDocUrl] = useState<string | null>(null);

  // --- Edit state ----------------------------------------------------------
  const [edit, setEdit] = useState<EditState>(EMPTY_EDIT);
  const [committed, setCommitted] = useState<EditState>(EMPTY_EDIT);
  const [history, setHistory] = useState<EditState[]>([EMPTY_EDIT]);
  const [historyIndex, setHistoryIndex] = useState(0);

  // --- Player metadata (pushed up from the Stage) --------------------------
  const [meta, setMeta] = useState({ totalFrames: 0, frameRate: 30, inPoint: 0 });

  // --- Optimizer -----------------------------------------------------------
  const [optimizeOptions, setOptimizeOptions] = useState<OptimizeOptions>(DEFAULT_OPTIMIZE);
  const [optimized, setOptimized] = useState<OptimizeResult | null>(null);
  const [optimizing, setOptimizing] = useState(false);

  // --- Export --------------------------------------------------------------
  const [exportWidth, setExportWidth] = useState(512);
  const [exportTransparent, setExportTransparent] = useState(true);
  const [exportBg, setExportBg] = useState('#0a0a0f');
  const [exportBusy, setExportBusy] = useState<string | null>(null);
  const [exportProgress, setExportProgress] = useState(0);
  const [embedFlavor, setEmbedFlavor] = useState<EmbedFlavor>('webComponent');

  const stageRef = useRef<StageHandle>(null);
  const workspaceRef = useRef<HTMLElement | null>(null);

  // -------------------------------------------------------------------------
  // lottie-web is imported lazily: it is the single heaviest dependency on the
  // page and nothing above the fold needs it.
  // -------------------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    import('lottie-web').then(module => {
      if (!cancelled) setLottie((module as any).default || module);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // -------------------------------------------------------------------------
  // Derived document data. Computed once per document, not per keystroke.
  // -------------------------------------------------------------------------
  const colorRefs = useMemo(() => (doc ? extractColorRefs(doc.json) : []), [doc]);
  const swatches = useMemo(() => groupSwatches(colorRefs), [colorRefs]);
  const layers = useMemo(() => (doc ? describeLayers(doc.json) : []), [doc]);

  // -------------------------------------------------------------------------
  // Debounced commit. Dragging a colour picker fires continuously; the player
  // only rebuilds once the user settles, and only committed states enter the
  // undo history.
  // -------------------------------------------------------------------------
  const committedRef = useRef(committed);
  committedRef.current = committed;
  const historyRef = useRef({ history, historyIndex });
  historyRef.current = { history, historyIndex };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (sameEdit(edit, committedRef.current)) return;
      setCommitted(edit);
      const { history: past, historyIndex: index } = historyRef.current;
      const next = [...past.slice(0, index + 1), edit].slice(-60);
      setHistory(next);
      setHistoryIndex(next.length - 1);
    }, 140);
    return () => clearTimeout(timer);
  }, [edit]);

  /**
   * The document handed to the player: a single copy of the original with the
   * committed patches written into it. Patching walks only the recorded colour
   * paths, so this stays cheap on multi-megabyte files.
   */
  const renderJson = useMemo(() => {
    if (!doc) return null;
    const copy = structuredClone(doc.json) as LottieJson;
    applyColorMap(copy, colorRefs, committed.colors);
    applyHiddenLayers(copy, committed.hiddenLayers);
    if (committed.fps) copy.fr = committed.fps;
    return copy;
  }, [doc, colorRefs, committed]);

  /** What every export and the embed snippet operate on. */
  const exportJson = optimized?.json ?? renderJson;

  const hasEdits = useMemo(() => !sameEdit(committed, EMPTY_EDIT), [committed]);

  // -------------------------------------------------------------------------
  // Intake
  // -------------------------------------------------------------------------
  const resetEdits = useCallback(() => {
    setEdit(EMPTY_EDIT);
    setCommitted(EMPTY_EDIT);
    setHistory([EMPTY_EDIT]);
    setHistoryIndex(0);
    setOptimized(null);
  }, []);

  const stageFile = useCallback(
    async (file: File) => {
      setBusyReading(true);
      try {
        if (file.size > LARGE_FILE_BYTES) {
          toast.error(
            interpolate(
              t.error_too_large,
              Math.round(file.size / (1024 * 1024))
            )
          );
          return;
        }
        const result = await readLottieFile(file);
        // Straight into the player: people come here to see it play. The
        // checks still run and show up in the inspector.
        resetEdits();
        setGallery([]);
        setDocUrl(null);
        setDoc({ json: result.json, name: result.name, source: result.source });
        window.setTimeout(() => workspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
      } catch (err: any) {
        const key = err instanceof LottieParseError ? err.key : 'error_no_lottie';
        toast.error(t[key]);
      } finally {
        setBusyReading(false);
      }
    },
    [t, resetEdits]
  );

  /** Several files at once become a gallery; one goes straight to the player. */
  const stageFiles = useCallback(
    async (files: File[]) => {
      if (files.length <= 1) {
        if (files[0]) await stageFile(files[0]);
        return;
      }
      setBusyReading(true);
      const read: StagedFile[] = [];
      let failed = 0;
      for (const file of files.slice(0, 60)) {
        if (file.size > LARGE_FILE_BYTES) {
          failed += 1;
          continue;
        }
        try {
          read.push(await readLottieFile(file));
        } catch {
          failed += 1;
        }
      }
      setBusyReading(false);
      if (read.length === 1) {
        resetEdits();
        setDoc({ json: read[0].json, name: read[0].name, source: read[0].source });
      } else if (read.length) {
        setDoc(null);
        setGallery(read);
      }
      if (failed) toast.error(interpolate(t.galleryFailed, failed));
    },
    [stageFile, resetEdits, t]
  );

  /** Fetches a .json / .lottie / .tgs from a link, then opens it like a file. */
  const openFromUrl = useCallback(
    async (raw: string) => {
      const url = raw.trim();
      if (!/^https?:\/\//i.test(url)) {
        toast.error(t.urlInvalid);
        return;
      }
      setBusyReading(true);
      try {
        const res = await fetch(url, { mode: 'cors' });
        if (!res.ok) throw new Error(String(res.status));
        const blob = await res.blob();
        const name = decodeURIComponent(new URL(url).pathname.split('/').pop() || 'animation.json') || 'animation.json';
        const file = new File([blob], /\.(json|lottie|tgs|gz)$/i.test(name) ? name : `${name}.json`, { type: blob.type });
        await stageFile(file);
        setDocUrl(url);
      } catch {
        setBusyReading(false);
        toast.error(t.urlFailed);
      }
    },
    [stageFile, t]
  );

  // `?url=` opens a remote animation straight away: a link that plays it.
  useEffect(() => {
    try {
      const param = new URLSearchParams(window.location.search).get('url');
      if (param) {
        setUrlInput(param);
        void openFromUrl(param);
      }
    } catch {
      /* malformed query string */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Receives a file handed over by another tool in the suite.
  useHandoffIntake(file => {
    void stageFile(file);
  });

  const loadPreset = useCallback(
    (key: PresetKey) => {
      resetEdits();
      const json = PRESETS[key] as LottieJson;
      setDoc({ json, name: `${t[PRESET_META[key]]}.json`, source: 'json' });
    },
    [resetEdits]
  );

  const openPasted = useCallback(() => {
    try {
      const result = readLottieText(pasteText);
      resetEdits();
      setDoc({ json: result.json, name: result.name, source: 'paste' });
      setPasteOpen(false);
      setPasteText('');
    } catch (err: any) {
      const key = err instanceof LottieParseError ? err.key : 'error_invalid_json';
      toast.error(t[key]);
    }
  }, [pasteText, resetEdits, t]);

  // -------------------------------------------------------------------------
  // Editing
  // -------------------------------------------------------------------------
  const setColor = useCallback((hex: string, next: string) => {
    setEdit(prev => {
      const colors = { ...prev.colors };
      if (next.toLowerCase() === hex) delete colors[hex];
      else colors[hex] = next.toLowerCase();
      return { ...prev, colors };
    });
  }, []);

  const toggleLayer = useCallback((index: number) => {
    setEdit(prev => {
      const hidden = prev.hiddenLayers.includes(index)
        ? prev.hiddenLayers.filter(value => value !== index)
        : [...prev.hiddenLayers, index];
      return { ...prev, hiddenLayers: hidden };
    });
  }, []);

  const applyHistory = useCallback(
    (index: number) => {
      const target = history[index];
      if (!target) return;
      setHistoryIndex(index);
      setEdit(target);
      setCommitted(target);
    },
    [history]
  );

  const undo = useCallback(() => applyHistory(historyIndex - 1), [applyHistory, historyIndex]);
  const redo = useCallback(() => applyHistory(historyIndex + 1), [applyHistory, historyIndex]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      const target = event.target as HTMLElement | null;
      if (target?.tagName === 'TEXTAREA' || target?.tagName === 'INPUT') return;
      event.preventDefault();
      if (key === 'y' || event.shiftKey) redo();
      else undo();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [redo, undo]);

  // -------------------------------------------------------------------------
  // Optimizer
  // -------------------------------------------------------------------------
  const runOptimize = useCallback(() => {
    if (!renderJson) return;
    setOptimizing(true);
    // A tick of breathing room so the button can show its spinner before the
    // synchronous pass blocks the thread.
    setTimeout(() => {
      try {
        setOptimized(optimizeLottie(renderJson, optimizeOptions));
      } finally {
        setOptimizing(false);
      }
    }, 20);
  }, [optimizeOptions, renderJson]);

  // Any further edit invalidates a previous optimization result.
  useEffect(() => {
    setOptimized(null);
  }, [committed]);

  // -------------------------------------------------------------------------
  // Export
  // -------------------------------------------------------------------------
  const background = exportTransparent ? null : exportBg;
  const currentName = doc ? baseName(doc.name) : 'animation';
  const frameRange = useMemo<[number, number]>(() => {
    const last = Math.max(0, meta.totalFrames - 1);
    if (committed.trim) return [committed.trim[0], Math.min(committed.trim[1], last)];
    return [0, last];
  }, [committed.trim, meta.totalFrames]);

  const withBusy = useCallback(async (id: string, run: () => Promise<void>) => {
    setExportBusy(id);
    setExportProgress(0);
    try {
      await run();
    } catch (err: any) {
      toast.error(err?.message || 'Export failed');
    } finally {
      setExportBusy(null);
      setExportProgress(0);
    }
  }, []);

  const doExportJson = useCallback(() => {
    if (!exportJson) return;
    downloadBlob(
      new Blob([JSON.stringify(exportJson)], { type: 'application/json' }),
      `${currentName}${optimized ? '_optimized' : '_edited'}.json`
    );
  }, [currentName, exportJson, optimized]);

  const doExportDotLottie = useCallback(() => {
    if (!exportJson) return;
    void withBusy('dotlottie', async () => {
      const blob = await exportDotLottie(exportJson, currentName);
      downloadBlob(blob, `${currentName}.lottie`);
    });
  }, [currentName, exportJson, withBusy]);

  const doExportSvg = useCallback(() => {
    if (!exportJson) return;
    const blob = exportCurrentSvg(stageRef.current?.getContainer() ?? null, exportJson);
    if (!blob) {
      toast.error(t.error_no_svg);
      return;
    }
    downloadBlob(blob, `${currentName}_frame${stageRef.current?.getFrame() ?? 0}.svg`);
  }, [currentName, exportJson, t]);

  const doExportPng = useCallback(() => {
    if (!exportJson || !lottie) return;
    void withBusy('png', async () => {
      const frame = stageRef.current?.getFrame() ?? 0;
      const blob = await exportFramePng(lottie, exportJson, frame, { width: exportWidth, background });
      downloadBlob(blob, `${currentName}_frame${frame}.png`);
    });
  }, [background, currentName, exportJson, exportWidth, lottie, withBusy]);

  const doExportSequence = useCallback(() => {
    if (!exportJson || !lottie) return;
    void withBusy('sequence', async () => {
      stageRef.current?.pause();
      const blob = await exportFrameSequenceZip(
        lottie,
        exportJson,
        { width: exportWidth, background, from: frameRange[0], to: frameRange[1] },
        (done, total) => setExportProgress(Math.round((done / total) * 100))
      );
      downloadBlob(blob, `${currentName}_frames.zip`);
    });
  }, [background, currentName, exportJson, exportWidth, frameRange, lottie, withBusy]);

  const doExportMotion = useCallback((kind: 'gif' | 'mp4' | 'webm') => {
    if (!exportJson || !lottie) return;
    void withBusy(kind, async () => {
      stageRef.current?.pause();
      const options = { width: exportWidth, background, from: frameRange[0], to: frameRange[1], fps: committed.fps || meta.frameRate || 30 };
      const blob = kind === 'webm'
        ? await exportWebm(lottie, exportJson, options, (done, total) => setExportProgress(Math.round((done / total) * 100)))
        : await exportMotion(kind, lottie, exportJson, options, f => setExportProgress(Math.round(f * 100)));
      downloadBlob(blob, `${currentName}.${kind}`);
    });
  }, [background, committed.fps, currentName, exportJson, exportWidth, frameRange, lottie, meta.frameRate, withBusy]);

  /** Produces the file the NextStepBar hands to the next tool. */
  const getHandoffResult = useCallback(
    async (kind: 'png' | 'svg' | 'json') => {
      if (!exportJson) return null;
      if (kind === 'json') {
        return {
          blob: new Blob([JSON.stringify(exportJson)], { type: 'application/json' }),
          name: `${currentName}.json`,
        };
      }
      if (kind === 'svg') {
        const blob = exportCurrentSvg(stageRef.current?.getContainer() ?? null, exportJson);
        return blob ? { blob, name: `${currentName}.svg` } : null;
      }
      if (!lottie) return null;
      const frame = stageRef.current?.getFrame() ?? 0;
      const blob = await exportFramePng(lottie, exportJson, frame, { width: exportWidth, background });
      return { blob, name: `${currentName}_frame${frame}.png` };
    },
    [background, currentName, exportJson, exportWidth, lottie]
  );

  // -------------------------------------------------------------------------
  // Derived display values
  // -------------------------------------------------------------------------
  const liveDiagnostics = useMemo(() => {
    if (!doc) return null;
    const report = buildDiagnostics(doc.json);
    // A .tgs is a Telegram sticker: also check it against Telegram's rules.
    return doc.source === 'tgs' ? { ...report, findings: [...telegramFindings(doc.json as any), ...report.findings] } : report;
  }, [doc]);
  const embedSnippet = useMemo(
    () =>
      buildEmbedSnippet(embedFlavor, {
        fileName: `${currentName}.json`,
        loop: true,
        speed: 1,
        width: doc?.json.w || 300,
        height: doc?.json.h || 300,
      }),
    [currentName, doc, embedFlavor]
  );

  const [panel, setPanel] = useState<'colors' | 'layers' | 'info' | 'export'>('colors');
  const pick = useFilePicker(ACCEPT, true);
  const changed = Object.keys(edit.colors).length;
  const lastFrame = Math.max(0, meta.totalFrames - 1);
  const say = (f: Finding) => interpolate(t[f.key] ?? f.fallback, f.count).replace('{d}', f.detail ?? '');
  const share = docUrl ? `${location.origin}/${lang}/lottie-viewer/?url=${encodeURIComponent(docUrl)}` : null;
  const exporting = exportBusy !== null;

  const exportButton = (id: string, label: string, hint: string, run: () => void, ready = true) => (
    <button key={id} type="button" disabled={exporting || !ready} onClick={run} className="ui-focus flex items-baseline justify-between gap-2 rounded-ui bg-ui-fill hover:bg-ui-fill-strong px-4 min-h-12 py-3 text-start cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
      <span className="text-[15px] font-medium">{label}</span><span className="text-xs text-ui-subtle">{exportBusy === id && exportProgress > 0 ? `${exportProgress} %` : hint}</span>
    </button>
  );

  if (!doc) {
    return (
      <div className="space-y-6">
        <Toaster closeLabel={t.ui.close} />
        {gallery.length > 0 ? (
          <Gallery lottie={lottie} files={gallery} t={t} onOpen={f => { resetEdits(); setDocUrl(null); setDoc({ json: f.json, name: f.name, source: f.source }); }} onClose={() => setGallery([])} />
        ) : (
          <>
            <DropZone accept={ACCEPT} multiple windowDrop acceptPaste onFiles={stageFiles} title={t.dropTitle} hint={t.dropHint} buttonLabel={t.ui.chooseFiles} dropLabel={t.ui.dropNow} disabled={busyReading} className="[&>div]:min-h-[340px]" />
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start">
              <Group title={t.label_presets}>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-2">
                  {PRESET_KEYS.map(k => (
                    <button key={k} type="button" onClick={() => loadPreset(k)} className="ui-focus rounded-ui p-2 text-center cursor-pointer hover:bg-ui-fill">
                      <Sample lottie={lottie} json={PRESETS[k] as LottieJson} />
                      <span className="block mt-1 text-[13px]">{t[PRESET_META[k]]}</span>
                    </button>
                  ))}
                </div>
              </Group>
              <div className="space-y-4">
                <form className="flex gap-2 pt-9" onSubmit={e => { e.preventDefault(); void openFromUrl(urlInput); }}>
                  <TextInput type="url" value={urlInput} onChange={e => setUrlInput(e.target.value)} aria-label={t.urlLabel} placeholder={t.urlPlaceholder} />
                  <Button type="submit" disabled={!urlInput.trim() || busyReading}>{t.urlOpen}</Button>
                </form>
                <Button size="sm" variant="ghost" onClick={() => setPasteOpen(v => !v)} aria-expanded={pasteOpen}>{t.btn_paste}</Button>
                {pasteOpen && (
                  <div className="rounded-ui-lg bg-ui-surface shadow-ui-card">
                    <TextArea code rows={5} value={pasteText} onChange={e => setPasteText(e.target.value)} aria-label={t.btn_paste} placeholder={t.paste_placeholder} />
                    <div className="p-3 pt-0 flex justify-end"><Button size="sm" variant="primary" disabled={!pasteText.trim()} onClick={openPasted}>{t.btn_open_pasted}</Button></div>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <DropZone accept={ACCEPT} multiple windowDrop onFiles={stageFiles} dropLabel={t.ui.dropNow}>
      <Toaster closeLabel={t.ui.close} />
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <h2 className="text-[17px] font-semibold truncate me-auto min-w-0 max-w-full">{doc.name}</h2>
        <Button size="icon-sm" variant="ghost" aria-label={t.btn_undo} title={t.btn_undo} disabled={historyIndex === 0} icon={<Undo2 />} onClick={undo} />
        <Button size="icon-sm" variant="ghost" aria-label={t.btn_redo} title={t.btn_redo} disabled={historyIndex >= history.length - 1} icon={<Redo2 />} onClick={redo} />
        {share && <CopyButton size="sm" variant="secondary" text={share} label={t.shareLinkShort} copiedLabel={t.copied} />}
        <Button size="sm" onClick={async () => stageFiles(await pick())}>{t.openAnother}</Button>
        <Button size="icon-sm" variant="ghost" aria-label={t.btn_close} title={t.btn_close} icon={<X />} onClick={() => { setDoc(null); setDocUrl(null); resetEdits(); }} />
      </div>

      <div ref={workspaceRef as React.RefObject<HTMLDivElement>} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px] items-start scroll-mt-24">
        <Stage ref={stageRef} lottie={lottie} json={exportJson} compareJson={hasEdits || optimized ? doc.json : null} trim={committed.trim} t={t} onMeta={setMeta} onError={m => toast.error(t.error_render || m)} />

        <div className="space-y-4">
          <Segmented fill role="tabs" idBase="lv" label={t.ui.options} value={panel} onChange={setPanel} options={[{ value: 'colors', label: t.label_layers_colors }, { value: 'layers', label: t.label_layers_tree }, { value: 'info', label: t.tabInfo }, { value: 'export', label: t.label_export }]} />

          <div role="tabpanel" id={`lv-panel-${panel}`} aria-labelledby={`lv-tab-${panel}`} className="space-y-4">
            {panel === 'colors' && (
              <Group footer={t.palette_hint_short} action={changed > 0 && <Button size="sm" variant="ghost" onClick={() => setEdit(p => ({ ...p, colors: {} }))}>{t.btn_reset_colors}</Button>} title={`${swatches.length} ${t.label_layers_colors.toLowerCase()}`}>
                {swatches.length === 0 && <p className="p-4 text-sm text-ui-subtle">{t.palette_empty}</p>}
                <div className="max-h-[46vh] overflow-auto divide-y divide-ui-border">
                  {swatches.map((s: ColorSwatch) => (
                    <Row key={s.hex} label={<span className="font-mono text-[13px]">{s.hex.toUpperCase()}</span>} hint={[...s.kinds.map(k => t[`kind_${k}`]), s.animated ? t.kind_animated : ''].filter(Boolean).join(', ')}>
                      <ColorInput label={s.hex} value={edit.colors[s.hex] ?? s.hex} onChange={v => setColor(s.hex, v)} />
                    </Row>
                  ))}
                </div>
              </Group>
            )}

            {panel === 'layers' && (
              <Group footer={t.layers_hint}>
                <ul className="max-h-[50vh] overflow-auto divide-y divide-ui-border">
                  {layers.map(l => {
                    const off = l.hidden || edit.hiddenLayers.includes(l.index);
                    return (
                      <li key={l.index} className="flex items-center gap-3 ps-4 pe-2 min-h-12">
                        <span className={cx('flex-1 min-w-0', off && 'opacity-40')}><span className="block text-[15px] truncate">{l.name}</span><span className="block text-xs text-ui-subtle">{l.typeLabel}</span></span>
                        <Button size="icon-sm" variant="ghost" aria-pressed={off} aria-label={`${off ? t.btn_show_layer : t.btn_hide_layer}: ${l.name}`} icon={off ? <EyeOff /> : <Eye />} onClick={() => toggleLayer(l.index)} />
                      </li>
                    );
                  })}
                </ul>
              </Group>
            )}

            {panel === 'info' && (
              <>
                <div className="grid grid-cols-3 gap-4 rounded-ui-lg bg-ui-surface shadow-ui-card p-4">
                  <Stat label={t.meta_dimensions} value={`${doc.json.w}×${doc.json.h}`} />
                  <Stat label={t.meta_duration} value={`${(meta.totalFrames / (meta.frameRate || 30)).toFixed(2)} s`} />
                  <Stat label={t.meta_framerate} value={`${Math.round(meta.frameRate * 100) / 100}`} />
                  <Stat label={t.meta_total_frames} value={meta.totalFrames} />
                  <Stat label={t.meta_layers} value={countLayers(doc.json)} />
                  <Stat label={t.meta_size} value={formatBytes(liveDiagnostics?.bytes ?? 0)} />
                </div>
                <Group title={t.label_report}>
                  <ul className="divide-y divide-ui-border">
                    {liveDiagnostics?.findings.map((f, i) => (
                      <li key={i} className="flex gap-2.5 px-4 py-3 text-[13px] leading-relaxed text-ui-muted">
                        {f.level === 'info' ? <Info className="w-4 h-4 mt-0.5 shrink-0 text-ui-success" /> : <AlertTriangle className={cx('w-4 h-4 mt-0.5 shrink-0', f.level === 'error' ? 'text-ui-danger' : 'text-ui-warning')} />}
                        {say(f)}
                      </li>
                    ))}
                  </ul>
                </Group>
                <Group title={t.label_timeline} action={(committed.trim || committed.fps) && <Button size="sm" variant="ghost" onClick={() => setEdit(p => ({ ...p, trim: null, fps: null }))}>{t.btn_reset_timing}</Button>}>
                  <Row label={t.label_fps_override}><NumberInput label={t.label_fps_override} min={1} max={120} value={Math.round(edit.fps ?? meta.frameRate)} onChange={fps => setEdit(p => ({ ...p, fps }))} /></Row>
                  <Row stack label={t.label_trim} value={`${edit.trim?.[0] ?? 0} – ${edit.trim?.[1] ?? lastFrame}`}>
                    <Slider label={`${t.label_trim} 1`} min={0} max={Math.max(1, lastFrame)} value={edit.trim?.[0] ?? 0} onChange={v => setEdit(p => ({ ...p, trim: [Math.min(v, (p.trim?.[1] ?? lastFrame) - 1), p.trim?.[1] ?? lastFrame] }))} />
                    <Slider label={`${t.label_trim} 2`} min={0} max={Math.max(1, lastFrame)} value={edit.trim?.[1] ?? lastFrame} onChange={v => setEdit(p => ({ ...p, trim: [p.trim?.[0] ?? 0, Math.max(v, (p.trim?.[0] ?? 0) + 1)] }))} className="mt-3" />
                  </Row>
                </Group>
              </>
            )}

            {panel === 'export' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  {exportButton('gif', 'GIF', t.hintEverywhere, () => doExportMotion('gif'))}
                  {exportButton('mp4', 'MP4', t.hintSocial, () => doExportMotion('mp4'), canEncodeMp4())}
                  {exportButton('webm', 'WebM', t.hintVideo, () => doExportMotion('webm'), canRecordWebm())}
                  {exportButton('sequence', 'PNG × N', 'ZIP', doExportSequence)}
                  {exportButton('png', 'PNG', t.hintFrame, doExportPng)}
                  {exportButton('svg', 'SVG', t.hintFrame, doExportSvg)}
                  {exportButton('json', 'JSON', formatBytes(optimized?.bytesAfter ?? liveDiagnostics?.bytes ?? 0), doExportJson)}
                  {exportButton('dotlottie', '.lottie', 'ZIP', doExportDotLottie)}
                </div>
                {exporting && <Progress label={t.ui.working} value={exportProgress || undefined} />}
                <Group>
                  <Row label={t.export_width}><NumberInput label={t.export_width} unit="px" min={16} max={4096} value={exportWidth} onChange={setExportWidth} className="w-28!" /></Row>
                  <Row label={t.export_transparent}><Switch label={t.export_transparent} checked={exportTransparent} onChange={setExportTransparent} /></Row>
                  {!exportTransparent && <Row label={t.export_bg}><ColorInput label={t.export_bg} value={exportBg} onChange={setExportBg} /></Row>}
                </Group>

                <Group title={t.label_optimize}>
                  <Row stack label={t.opt_precision} value={optimizeOptions.precision}><Slider label={t.opt_precision} min={0} max={5} value={optimizeOptions.precision} onChange={precision => setOptimizeOptions(o => ({ ...o, precision }))} /></Row>
                  {(['dropHidden', 'dropNames', 'dropExpressions'] as const).map(k => {
                    const label = t[{ dropHidden: 'opt_drop_hidden', dropNames: 'opt_drop_names', dropExpressions: 'opt_drop_expressions' }[k]];
                    return <Row key={k} label={<span className="text-sm">{label}</span>}><Switch label={label} checked={optimizeOptions[k]} onChange={v => setOptimizeOptions(o => ({ ...o, [k]: v }))} /></Row>;
                  })}
                  <div className="p-3 flex items-center gap-3">
                    <Button size="sm" variant="primary" disabled={optimizing} onClick={runOptimize}>{t.btn_optimize}</Button>
                    {optimized && <span className="text-[13px] text-ui-success tabular-nums">{formatBytes(optimized.bytesBefore)} → {formatBytes(optimized.bytesAfter)} (−{Math.round((1 - optimized.bytesAfter / optimized.bytesBefore) * 100)} %)</span>}
                  </div>
                </Group>

                <Group title={t.label_embed} action={<Segmented label={t.label_embed} value={embedFlavor} onChange={setEmbedFlavor} options={[{ value: 'webComponent', label: t.embed_wc }, { value: 'react', label: t.embed_react }, { value: 'vanilla', label: t.embed_vanilla }]} />}>
                  <pre className="p-4 text-xs font-mono leading-relaxed overflow-auto max-h-48 text-ui-muted">{embedSnippet}</pre>
                  <div className="p-3"><CopyButton size="sm" variant="secondary" text={embedSnippet} label={t.btn_copy_embed} copiedLabel={t.copied} /></div>
                </Group>
                <NextSteps t={t} lang={lang} from="lottie-viewer" steps={[['compresssnap', 'nextCompress'], ['favicon-bolt', 'nextFavicon']]} getResult={() => getHandoffResult('png')} />
              </>
            )}
          </div>
        </div>
      </div>
    </DropZone>
  );
}

/** A looping sample in the start screen. */
function Sample({ lottie, json }: { lottie: any; json: LottieJson }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!lottie || !ref.current) return;
    const anim = lottie.loadAnimation({ container: ref.current, renderer: 'svg', loop: true, autoplay: !matchMedia('(prefers-reduced-motion: reduce)').matches, animationData: structuredClone(json) });
    return () => anim.destroy();
  }, [lottie, json]);
  return <span ref={ref} className="block aspect-square w-full max-w-24 mx-auto" />;
}
