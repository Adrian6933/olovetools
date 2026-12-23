import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, ClipboardPaste, Loader2, MonitorUp, ScanLine, ShieldAlert, Trash2, Type } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Chip, Group, Progress, Row, Switch, TextArea, cx, useFilePicker } from '../../components/ui';
import { CameraScanner } from './components/CameraScanner';
import { ResultView, kindLabel } from './components/ResultView';
import { useHandoffIntake } from '../../lib/useHandoff';
import {
  cameraAlreadyAllowed,
  canCaptureScreen,
  canUseCamera,
  decodeBitmap,
  decodeFrame,
  decodeImageFile,
  decodePdfFile,
  isTouchDevice,
  warmUpDecoder,
  type Detection,
} from './lib/decode';
import { parseScan, prettyFormat, type ParsedPayload } from './lib/parse';
import {
  DEFAULT_PREFS,
  addToHistory,
  historyToCsv,
  readHistory,
  readPrefs,
  writeHistory,
  writePrefs,
  type HistoryItem,
  type Prefs,
} from './lib/history';
import { downloadText } from './lib/actions';

type Source = 'camera' | 'image' | 'pdf' | 'screen' | 'text' | 'history';

interface Scan {
  id: string;
  payload: ParsedPayload;
  corners?: { x: number; y: number }[];
  page?: number;
}

interface Preview {
  url: string;
  width: number;
  height: number;
}

const AUTO_CAMERA_KEY = 'olovetools_qr_autocam';

export default function QrReader({ lang, t }: ToolProps) {
  const [scans, setScans] = useState<Scan[]>([]);
  const [selected, setSelected] = useState(0);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [showText, setShowText] = useState(false);
  const [manualText, setManualText] = useState('');
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  // Capabilities are only known in the browser; until then render the
  // universal layout so the server HTML and the first client render match.
  const [env, setEnv] = useState({ ready: false, touch: false, screen: false, camera: true });

  const pick = useFilePicker('image/*,.heic,.heif,.pdf,application/pdf', true);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const screenStopRef = useRef<(() => void) | null>(null);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  // ==========================================================================
  // Mount: preferences, history, device, warm the decoder
  // ==========================================================================
  useEffect(() => {
    const p = readPrefs();
    setPrefs(p);
    if (p.keepHistory) setHistory(readHistory());
    const touch = isTouchDevice();
    setEnv({ ready: true, touch, screen: canCaptureScreen(), camera: canUseCamera() });
    warmUpDecoder();

    // A phone that already allowed the camera opens straight into the scanner,
    // like the camera app. Once per tab: closing it must not reopen it.
    if (touch) {
      let already = false;
      try {
        already = sessionStorage.getItem(AUTO_CAMERA_KEY) === '1';
        sessionStorage.setItem(AUTO_CAMERA_KEY, '1');
      } catch {
        /* private mode */
      }
      if (!already) void cameraAlreadyAllowed().then(ok => ok && setCameraOpen(true));
    }
  }, []);

  const updatePrefs = useCallback((next: Prefs) => {
    setPrefs(next);
    writePrefs(next);
    if (!next.keepHistory) {
      setHistory([]);
      writeHistory([]);
    }
  }, []);

  // ==========================================================================
  // Accepting results
  // ==========================================================================
  const accept = useCallback(
    (found: { text: string; format: string; corners?: { x: number; y: number }[]; page?: number }[], source: Source, pic?: Preview | null) => {
      const list: Scan[] = found.map((d, i) => ({
        id: `${Date.now()}-${i}`,
        payload: parseScan(d.text, d.format),
        corners: d.corners,
        page: d.page,
      }));
      setScans(list);
      setSelected(0);
      setPreview(pic || null);
      setError(null);
      if (prefsRef.current.keepHistory && source !== 'history') {
        setHistory(prev => {
          let next = prev;
          for (const d of [...found].reverse()) next = addToHistory(next, { text: d.text, format: d.format, source });
          writeHistory(next);
          return next;
        });
      }
      // On a phone the result sits under the scanner: bring it into view.
      window.setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    },
    []
  );

  const reset = useCallback(() => {
    screenStopRef.current?.();
    setScans([]);
    setPreview(null);
    setError(null);
    setNotice(null);
    setBusy(null);
    setManualText('');
    setShowText(false);
  }, []);

  // ==========================================================================
  // Files: images and PDFs
  // ==========================================================================
  // Several files are read one after another and their codes shown together.
  const readFiles = useCallback(
    async (files: File[]) => {
      const list = files.slice(0, 60);
      if (!list.length) return;
      setError(null);
      setNotice(null);
      setBusy(t.busyReading);
      const found: Array<{ text: string; format: string; corners?: { x: number; y: number }[]; page?: number }> = [];
      let pic: Preview | null = null;
      let problem = '';
      for (const [n, file] of list.entries()) {
        if (list.length > 1) setBusy(t.busyFile.replace('{n}', String(n + 1)).replace('{total}', String(list.length)));
        const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
        try {
          if (isPdf) {
            const res = await decodePdfFile(file, (p, total) => setBusy(t.busyPdf.replace('{n}', String(p)).replace('{total}', String(total))));
            const here = res.pages.flatMap(p => p.detections.map(d => ({ ...d, page: p.page })));
            if (res.truncated) setNotice(t.pdfTruncated.replace('{n}', '20'));
            if (here.length && list.length === 1 && res.pages.length === 1) pic = { url: res.pages[0].previewUrl, width: res.pages[0].width, height: res.pages[0].height };
            if (!here.length) problem = t.errorNoCodePdf;
            found.push(...here);
          } else {
            const res = await decodeImageFile(file);
            if (res.detections.length && list.length === 1) pic = { url: res.previewUrl, width: res.width, height: res.height };
            if (!res.detections.length) problem = t.errorNoCode;
            found.push(...res.detections.map(d => (list.length > 1 ? { text: d.text, format: d.format } : d)));
          }
        } catch {
          problem = isPdf ? t.errorPdf : t.errorBadImage;
        }
      }
      setBusy(null);
      if (found.length) accept(found, 'image', pic);
      else setError(problem || t.errorNoCode);
    },
    [accept, t]
  );
  const readFile = useCallback((file: File) => readFiles([file]), [readFiles]);

  // Another oLoveTools tool can hand an image straight over.
  useHandoffIntake(file => void readFile(file));

  // The whole page takes drops, so nobody has to aim at the frame.
  useEffect(() => {
    const files = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');
    const over = (e: DragEvent) => { if (files(e)) { e.preventDefault(); setDragging(true); } };
    const leave = (e: DragEvent) => { if (!e.relatedTarget) setDragging(false); };
    const drop = (e: DragEvent) => {
      if (!files(e)) return;
      e.preventDefault();
      setDragging(false);
      void readFiles(Array.from(e.dataTransfer?.files ?? []));
    };
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => { window.removeEventListener('dragover', over); window.removeEventListener('dragleave', leave); window.removeEventListener('drop', drop); };
  }, [readFiles]);

  // Ctrl+V anywhere: the usual way a screenshot arrives on a computer.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA)$/.test(target.tagName)) return;
      const file = Array.from(e.clipboardData?.files || [])[0]
        || Array.from(e.clipboardData?.items || []).find(i => i.kind === 'file')?.getAsFile();
      if (file) {
        e.preventDefault();
        void readFile(file);
        return;
      }
      const text = e.clipboardData?.getData('text')?.trim();
      if (text && /^(WIFI:|BEGIN:|MECARD:|https?:\/\/)/i.test(text)) {
        e.preventDefault();
        accept([{ text, format: '' }], 'text');
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [readFile, accept]);

  const pasteFromClipboard = useCallback(async () => {
    setError(null);
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const type = item.types.find(ty => ty.startsWith('image/'));
        if (type) {
          const blob = await item.getType(type);
          await readFile(new File([blob], 'clipboard.png', { type }));
          return;
        }
      }
      setError(t.errorNoClipboardImage);
    } catch {
      setError(t.errorClipboardBlocked);
    }
  }, [readFile, t]);

  // ==========================================================================
  // Screen: a QR shown in another window, a video call or a web page
  // ==========================================================================
  const scanScreen = useCallback(async () => {
    setError(null);
    setNotice(null);
    let stream: MediaStream;
    try {
      setBusy(t.busyScreen);
      stream = await (navigator.mediaDevices as any).getDisplayMedia({ video: { frameRate: 5 }, audio: false });
    } catch {
      setBusy(null);
      return; // cancelled from the browser's picker: nothing to report
    }

    setBusy(t.screenSearching);
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    await video.play().catch(() => undefined);

    let stopped = false;
    const stop = () => {
      stopped = true;
      stream.getTracks().forEach(tr => tr.stop());
      screenStopRef.current = null;
    };
    screenStopRef.current = stop;
    stream.getVideoTracks()[0]?.addEventListener('ended', () => {
      if (!stopped) {
        stop();
        setBusy(null);
      }
    });

    const canvas = document.createElement('canvas');
    const deadline = Date.now() + 20_000;
    while (!stopped && Date.now() < deadline) {
      if (video.videoWidth) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0);
          const quick = await decodeFrame(ctx.getImageData(0, 0, canvas.width, canvas.height));
          if (quick.length && !stopped) {
            // Found one: search the same frame properly for every code it shows.
            const full = await decodeBitmap(canvas);
            stop();
            setBusy(null);
            accept(full.detections.length ? full.detections : quick, 'screen', { url: full.previewUrl, width: full.width, height: full.height });
            return;
          }
        }
      }
      await new Promise(r => setTimeout(r, 400));
    }
    if (!stopped) {
      stop();
      setBusy(null);
      setError(t.errorScreenNoCode);
    }
  }, [accept, t]);

  // ==========================================================================
  // Camera
  // ==========================================================================
  const openCamera = () => {
    setError(null);
    setNotice(null);
    setCameraOpen(true);
  };

  const onCameraClose = useCallback(
    (reason?: 'denied' | 'missing' | 'insecure') => {
      setCameraOpen(false);
      if (reason === 'denied')
        setError(t.errorCameraDenied);
      else if (reason === 'missing') setError(t.errorCameraMissing);
      else if (reason === 'insecure') setError(t.errorInsecure);
    },
    [t]
  );

  const onCameraResult = useCallback(
    (found: Detection[]) => {
      setCameraOpen(false);
      accept(found, 'camera');
    },
    [accept]
  );

  // ==========================================================================
  // History
  // ==========================================================================
  const openHistory = (item: HistoryItem) => accept([{ text: item.text, format: item.format }], 'history');

  const clearHistory = () => {
    setHistory([]);
    writeHistory([]);
  };

  const exportHistory = () => downloadText(historyToCsv(history), 'qr-scans.csv', 'text/csv;charset=utf-8');
  const exportScans = () => downloadText(historyToCsv(scans.map(s => ({ id: s.id, text: s.payload.raw, format: s.payload.format ?? '', source: 'image', at: Date.now() }))), 'qr-codes.csv', 'text/csv;charset=utf-8');

  const timeFmt = (at: number) => {
    try {
      return new Intl.DateTimeFormat(lang, { dateStyle: 'short', timeStyle: 'short' }).format(at);
    } catch {
      return new Date(at).toLocaleString();
    }
  };

  const current = scans[selected];
  const phone = env.ready && env.touch;
  const choose = async () => { void readFiles(await pick()); };
  const source = (icon: React.ReactNode, label: string, onClick: () => void, extra?: string) => (
    <button type="button" onClick={onClick} className={cx('ui-focus flex-1 min-w-[8.5rem] flex flex-col items-center gap-2 rounded-ui-lg bg-ui-surface shadow-ui-card px-3 py-4 text-[13px] font-medium text-ui-text hover:bg-ui-raised transition-colors cursor-pointer text-center text-balance [&_svg]:w-5 [&_svg]:h-5 [&_svg]:text-acc-text', extra)}>
      {icon}{label}
    </button>
  );
  const corner = 'absolute w-12 h-12 border-acc-text transition-all duration-300 ease-expo';

  return (
    <div className="space-y-6">
      {!current && (
        <>
          <div className="relative">
            <div className={cx('relative rounded-[36px] transition-colors min-h-[320px] sm:min-h-[380px] flex flex-col items-center justify-center gap-4 px-6 py-10 text-center', dragging ? 'bg-acc/12' : 'bg-ui-surface shadow-ui-card')}>
              <span aria-hidden="true" className={cx('absolute transition-all duration-300 ease-expo pointer-events-none', dragging ? 'inset-9' : 'inset-5')}>
                <span className={cx(corner, 'top-0 left-0 border-t-[3px] border-l-[3px] rounded-tl-[22px]')} />
                <span className={cx(corner, 'top-0 right-0 border-t-[3px] border-r-[3px] rounded-tr-[22px]')} />
                <span className={cx(corner, 'bottom-0 left-0 border-b-[3px] border-l-[3px] rounded-bl-[22px]')} />
                <span className={cx(corner, 'bottom-0 right-0 border-b-[3px] border-r-[3px] rounded-br-[22px]')} />
              </span>
              {busy ? (
                <div className="w-full max-w-xs space-y-4" role="status">
                  <Loader2 className="w-8 h-8 mx-auto animate-spin text-acc-text" />
                  <p className="text-[15px] text-ui-muted text-balance">{busy}</p>
                  <Progress label={busy} />
                </div>
              ) : phone ? (
                <>
                  <Button variant="primary" className="min-h-16! px-8! text-lg!" icon={<Camera />} disabled={!env.camera} onClick={openCamera}>{t.srcCamera}</Button>
                  <p className="text-sm text-ui-subtle max-w-xs">{t.srcCameraHint}</p>
                  <Button variant="ghost" onClick={choose}>{t.srcUpload}</Button>
                </>
              ) : (
                <>
                  <p className="text-2xl font-semibold tracking-tight text-balance">{t.dropTitle}</p>
                  <p className="text-[15px] text-ui-muted">{t.dropHint}</p>
                  <Button variant="primary" onClick={choose}>{t.chooseFiles}</Button>
                </>
              )}
            </div>
          </div>

          {error && <p role="alert" className="rounded-ui bg-ui-danger/12 text-ui-danger px-4 py-3 text-sm leading-relaxed">{error}</p>}

          <div className="flex flex-wrap gap-2.5">
            {!phone && source(<Camera />, t.srcWebcam, openCamera)}
            {source(<ClipboardPaste />, t.srcPaste, pasteFromClipboard)}
            {env.screen && source(<MonitorUp />, t.srcScreen, scanScreen)}
            {source(<Type />, t.srcText, () => setShowText(v => !v))}
          </div>

          {showText && (
            <div className="rounded-ui-lg bg-ui-surface shadow-ui-card overflow-hidden">
              <TextArea code autoFocus rows={3} value={manualText} onChange={e => setManualText(e.target.value)} aria-label={t.manualLabel} placeholder="WIFI:T:WPA;S:Home;P:secret;;" />
              <div className="flex justify-end p-3 pt-0"><Button variant="primary" size="sm" disabled={!manualText.trim()} onClick={() => accept([{ text: manualText.trim(), format: '' }], 'text')}>{t.analyseBtn}</Button></div>
            </div>
          )}
        </>
      )}

      {current && (
        <div ref={resultRef} className="scroll-mt-24 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-semibold tracking-tight">{scans.length > 1 ? t.foundCount.replace('{n}', String(scans.length)) : t.resultTitle}</h2>
            <div className="flex gap-2">
              {scans.length > 1 && <Button size="sm" onClick={exportScans}>{t.exportCsvBtn}</Button>}
              <Button size="sm" variant="primary" icon={<ScanLine />} onClick={reset}>{t.scanAgainBtn}</Button>
            </div>
          </div>
          {notice && <p className="text-[13px] text-ui-warning">{notice}</p>}

          {scans.length > 1 && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar">
              {scans.map((s, i) => (
                <Chip key={s.id} active={i === selected} onClick={() => setSelected(i)} className="max-w-52">
                  <span className="truncate">{i + 1}. {s.payload.host || s.payload.raw}{s.page ? ` (${t.pageLabel.replace('{n}', String(s.page))})` : ''}</span>
                </Chip>
              ))}
            </div>
          )}

          <div className={cx('grid gap-5 items-start', preview && 'md:grid-cols-[minmax(0,1fr)_240px]')}>
            <div className="rounded-ui-xl bg-ui-surface shadow-ui-card p-5 md:p-7"><ResultView t={t} payload={current.payload} /></div>
            {preview && (
              <div className="relative rounded-ui-lg overflow-hidden bg-ui-sunken max-md:order-first">
                <img src={preview.url} alt="" className="w-full max-h-72 object-contain" />
                <svg viewBox={`0 0 ${preview.width} ${preview.height}`} className="absolute inset-0 w-full h-full text-acc" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
                  {scans.map((s, i) => s.corners?.length === 4 && (
                    <polygon key={s.id} onClick={() => setSelected(i)} className="cursor-pointer" points={s.corners.map(p => `${p.x},${p.y}`).join(' ')} fill="currentColor" fillOpacity={i === selected ? 0.3 : 0.08} stroke="currentColor" strokeOpacity={i === selected ? 1 : 0.5} strokeWidth={Math.max(3, preview.width / 130)} strokeLinejoin="round" />
                  ))}
                </svg>
              </div>
            )}
          </div>
        </div>
      )}

      {env.ready && (
        <Group
          title={t.historyTitle}
          action={history.length > 0 && <span className="flex gap-1"><Button size="sm" variant="ghost" onClick={exportHistory}>{t.exportCsvBtn}</Button><Button size="icon-sm" variant="ghost" aria-label={t.clearBtn} title={t.clearBtn} icon={<Trash2 />} onClick={clearHistory} /></span>}
        >
          {history.length > 0 ? (
            <ul className="max-h-80 overflow-auto divide-y divide-ui-border">
              {history.map(item => {
                const p = parseScan(item.text, item.format);
                return (
                  <li key={item.id}>
                    <button type="button" onClick={() => openHistory(item)} className="ui-focus w-full flex items-center gap-3 px-4 min-h-12 py-2 text-start hover:bg-ui-fill cursor-pointer">
                      <span className="flex-1 min-w-0">
                        <span className="block text-[15px] truncate">{p.kind === 'wifi' ? p.fields[0]?.value : p.host || item.text}</span>
                        <span className="block text-xs text-ui-subtle">{kindLabel(t, p.kind)}{item.format && `, ${prettyFormat(item.format)}`}</span>
                      </span>
                      {p.warnings.length > 0 && <ShieldAlert className="w-4 h-4 text-ui-warning shrink-0" />}
                      <span className="text-xs text-ui-subtle shrink-0 tabular-nums">{timeFmt(item.at)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-4 py-5 text-sm text-ui-subtle">{prefs.keepHistory ? t.historyEmpty : t.historyOff}</p>
          )}
          <Row label={t.keepHistoryLabel} hint={t.historyPrivacy}><Switch label={t.keepHistoryLabel} checked={prefs.keepHistory} onChange={keepHistory => updatePrefs({ ...prefs, keepHistory })} /></Row>
        </Group>
      )}

      <p className="text-center text-sm text-ui-muted">{t.makerCardTitle} <a href={`/${lang}/qr-bolt/`} className="ui-focus text-acc-text font-medium hover:underline underline-offset-4">QRBolt</a></p>

      {cameraOpen && <CameraScanner t={t} prefs={prefs} onPrefs={updatePrefs} onResult={onCameraResult} onBatch={onCameraResult} onClose={onCameraClose} />}
    </div>
  );
}
