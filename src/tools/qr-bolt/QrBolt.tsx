import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, AtSign, Bitcoin, Calendar, CheckCircle2, ChevronDown, Contact, Euro, Globe, ImagePlus, Loader2, MapPin, MessageCircle, MessageSquare, Phone, Type, Wifi, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Chip, ColorInput, Disclosure, Field, Group, Menu, MenuItem, NextSteps, Progress, Row, Segmented, Select, Slider, Switch, TextArea, TextInput, Toaster, cx, downloadBlob, toast, useDebounced, useFilePicker, useHashMode, usePersisted } from '../../components/ui';
import { useHandoffIntake, useTextIntake } from '../../lib/useHandoff';
import { MAX_BYTES, contrastRatio, decodeBlob, isInverted, logoFitsEcc, payloadBytes, resolveEcc } from './lib/qr';
import { buildPayload, ibanOk, parseBulk, type Mode, type Values } from './lib/payload';
import { BASE, LOOKS, type Design, type Frame } from './lib/design';
import { renderQr, toRaster, type Rendered } from './lib/render';
import { PRESET_LOGOS } from './lib/logos';
import type { EccLevel } from './types';

const MODES: Array<[Mode, string, React.ReactNode]> = [
  ['url', 'modeUrl', <Globe />], ['wifi', 'modeWifi', <Wifi />], ['vcard', 'modeVcard', <Contact />], ['whatsapp', 'modeWhatsapp', <MessageCircle />],
  ['text', 'modeText', <Type />], ['email', 'modeEmail', <AtSign />], ['tel', 'modeTel', <Phone />], ['sms', 'modeSms', <MessageSquare />],
  ['event', 'modeEvent', <Calendar />], ['geo', 'modeGeo', <MapPin />], ['sepa', 'modeSepa', <Euro />], ['crypto', 'modeCrypto', <Bitcoin />],
];

type FieldDef = { k: string; label: string; ph?: string; type?: string; wide?: boolean; area?: boolean; options?: Array<[string, string]> };
const FIELDS: Record<Mode, FieldDef[]> = {
  url: [{ k: 'url', label: 'modeUrl', ph: 'https://example.com', type: 'url', wide: true }],
  text: [{ k: 'text', label: 'modeText', ph: 'placeholderText', wide: true, area: true }],
  wifi: [{ k: 'ssid', label: 'labelWifiSsid', ph: 'placeholderWifiSsid' }, { k: 'password', label: 'labelWifiPassword' }, { k: 'security', label: 'labelWifiSecurity', options: [['WPA', 'WPA / WPA2 / WPA3'], ['WEP', 'WEP'], ['nopass', 'wifiOpen']] }],
  vcard: [{ k: 'firstName', label: 'labelFirstName' }, { k: 'lastName', label: 'labelLastName' }, { k: 'phone', label: 'labelTelNumber', type: 'tel', ph: '+34 600 000 000' }, { k: 'email', label: 'modeEmail', type: 'email', ph: 'placeholderEmail' }, { k: 'organization', label: 'labelOrganization' }, { k: 'jobTitle', label: 'labelJobTitle' }, { k: 'website', label: 'labelWebsite', type: 'url' }, { k: 'address', label: 'labelAddress' }],
  whatsapp: [{ k: 'number', label: 'labelTelNumber', type: 'tel', ph: '+34 600 000 000' }, { k: 'message', label: 'labelSmsMessage', wide: true, area: true }],
  email: [{ k: 'address', label: 'labelEmailAddress', type: 'email', ph: 'placeholderEmail' }, { k: 'subject', label: 'labelEmailSubject' }, { k: 'body', label: 'labelEmailBody', wide: true, area: true }],
  sms: [{ k: 'number', label: 'labelSmsNumber', type: 'tel', ph: '+34 600 000 000' }, { k: 'message', label: 'labelSmsMessage', wide: true, area: true }],
  tel: [{ k: 'number', label: 'labelTelNumber', type: 'tel', ph: '+34 600 000 000', wide: true }],
  geo: [{ k: 'lat', label: 'labelLatitude', ph: '40.4168' }, { k: 'lon', label: 'labelLongitude', ph: '-3.7038' }],
  event: [{ k: 'title', label: 'evTitle', wide: true }, { k: 'start', label: 'evStart', type: 'datetime-local' }, { k: 'end', label: 'evEnd', type: 'datetime-local' }, { k: 'place', label: 'evPlace', wide: true }],
  sepa: [{ k: 'name', label: 'sepaName' }, { k: 'iban', label: 'IBAN', ph: 'ES91 2100 0418 4502 0005 1332' }, { k: 'amount', label: 'sepaAmount', type: 'number', ph: '25.00' }, { k: 'ref', label: 'sepaRef' }],
  crypto: [{ k: 'coin', label: 'cryptoCoin', options: [['bitcoin', 'Bitcoin'], ['ethereum', 'Ethereum'], ['litecoin', 'Litecoin']] }, { k: 'address', label: 'cryptoAddr' }, { k: 'amount', label: 'cryptoAmount', type: 'number' }, { k: 'ref', label: 'sepaRef' }],
};

type Scan = 'idle' | 'checking' | 'pass' | 'undecodable' | 'mismatch' | 'lowContrast' | 'inverted';
type Format = 'png' | 'svg' | 'jpg' | 'webp';
const SAMPLE = 'https://example.com';

/** Tiny stand-in for a code, drawn with the look's own colours and module shape. */
function LookThumb({ d }: { d: Design }) {
  const dots = '110100101101001110010110101100101101'.split('');
  const r = d.dot === 'dots' ? 4 : d.dot === 'square' ? 0 : d.dot === 'classy' ? 1.5 : 3;
  const cr = d.corner === 'dot' ? 14 : d.corner === 'square' ? 0 : 9;
  const id = `g${d.c1.slice(1)}${d.c2.slice(1)}`;
  const fill = d.gradient ? `url(#${id})` : d.c1;
  const corner = d.cornerColor || (d.gradient ? d.c1 : d.c1);
  return (
    <svg viewBox="-10 -10 120 120" className="w-full rounded-[14px] block" style={{ background: d.bg }} aria-hidden="true">
      <defs><linearGradient id={id} gradientTransform={`rotate(${d.angle})`}><stop stopColor={d.c1} /><stop offset="1" stopColor={d.c2} /></linearGradient></defs>
      {[[0, 0], [68, 0], [0, 68]].map(([x, y]) => (
        <g key={`${x}${y}`} fill={corner}><rect x={x + 3} y={y + 3} width="26" height="26" rx={Math.max(0, cr - 3)} fill="none" stroke={corner} strokeWidth="6" /><rect x={x + 11} y={y + 11} width="10" height="10" rx={d.cornerDot === 'dot' ? 5 : 0} /></g>
      ))}
      <g fill={fill}>{dots.map((v, i) => v === '1' && <rect key={i} x={40 + (i % 6) * 10} y={40 + Math.floor(i / 6) * 10} width="8.6" height="8.6" rx={r} />)}{[42, 52, 40].map((x, i) => <rect key={x} x={x} y={i * 11 + 1} width="8.6" height="8.6" rx={r} />)}</g>
    </svg>
  );
}

export default function QrBolt({ lang, t }: ToolProps) {
  const ui = t.ui;
  const [view, setView] = useHashMode(['one', 'bulk'] as const, 'one');
  const [mode, setMode] = useState<Mode>('url');
  const [values, setValues] = useState<Values>({ security: 'WPA', coin: 'bitcoin' });
  const [design, setDesign] = usePersisted<Design>('qr:design', BASE);
  const [saved, setSaved] = usePersisted<Design[]>('qr:mine', []);
  const [logoKey, setLogoKey] = useState('');
  const [logoFile, setLogoFile] = useState<string | null>(null);
  const [size, setSize] = usePersisted('qr:size', '1024');
  const [format, setFormat] = usePersisted<Format>('qr:format', 'png');
  const [bulk, setBulk] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [out, setOut] = useState<Rendered | null>(null);
  const [failed, setFailed] = useState(false);
  const [scan, setScan] = useState<Scan>('idle');
  const pick = useFilePicker('image/*');

  const set = useCallback((p: Partial<Design>) => setDesign(d => ({ ...d, ...p })), [setDesign]);
  const logo = logoKey ? PRESET_LOGOS[logoKey] : logoFile;
  const rows = useMemo(() => parseBulk(bulk), [bulk]);
  const payload = view === 'bulk' ? rows[0]?.data ?? '' : buildPayload(mode, values);
  const data = payload || SAMPLE;
  const shown = useMemo(() => ({ ...design, frameText: design.frameText || t.frameDefault }), [design, t.frameDefault]);
  const ecc = resolveEcc(design.ecc, !!logo, design.logoSize);
  const bytes = payloadBytes(data);
  const overflow = bytes > MAX_BYTES[ecc];
  const bg = design.transparent ? '#ffffff' : design.bg;
  const contrast = Math.min(contrastRatio(design.c1, bg), design.gradient ? contrastRatio(design.c2, bg) : 21);

  // One pipeline: the preview is the same SVG that gets downloaded, and once
  // the visitor stops changing things it is read back by a real decoder.
  const job = useDebounced(useMemo(() => ({ data, shown, logo, overflow }), [data, shown, logo, overflow]), 160);
  const run = useRef(0);
  useEffect(() => {
    if (job.overflow) { setOut(null); return; }
    const id = ++run.current;
    let timer: ReturnType<typeof setTimeout>;
    renderQr(job.data, job.shown, job.logo).then(r => {
      if (id !== run.current) return;
      setOut(r);
      setFailed(false);
      setScan('checking');
      timer = setTimeout(async () => {
        const png = await toRaster(r, 640, 'image/jpeg').catch(() => null);
        const read = png ? await decodeBlob(png) : null;
        if (id !== run.current) return;
        if (read === null) setScan(contrast < 3 ? 'lowContrast' : isInverted(job.shown.c1, bg) ? 'inverted' : 'undecodable');
        else if (read !== job.data) setScan('mismatch');
        // A decoder reads pale yellow on white from a clean file; a phone in daylight does not.
        else setScan(contrast < 3 ? 'lowContrast' : 'pass');
      }, 350);
    }).catch(() => { if (id === run.current) { setOut(null); setFailed(true); } });
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job]);

  const [src, setSrc] = useState('');
  useEffect(() => {
    if (!out) return setSrc('');
    const u = URL.createObjectURL(new Blob([out.svg], { type: 'image/svg+xml' }));
    setSrc(u);
    return () => URL.revokeObjectURL(u);
  }, [out]);

  const takeLogo = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) return;
    if (file.size > 2 * 1024 * 1024) { toast.error(t.logoTooLarge); return; }
    const r = new FileReader();
    r.onload = () => { setLogoFile(String(r.result)); setLogoKey(''); };
    r.readAsDataURL(file);
  }, [t.logoTooLarge]);
  useHandoffIntake(takeLogo);
  useTextIntake('qr-bolt', text => { setMode('url'); setValues(v => ({ ...v, url: text })); });

  const file = useCallback(async (r: Rendered, f: Format): Promise<Blob> =>
    f === 'svg' ? new Blob([r.svg], { type: 'image/svg+xml' }) : toRaster(r, Number(size), f === 'jpg' ? 'image/jpeg' : f === 'webp' ? 'image/webp' : 'image/png'), [size]);

  const download = async (f: Format) => {
    if (!out) return;
    setFormat(f);
    downloadBlob(await file(out, f), `qr-${mode}.${f}`);
  };
  const downloadAll = async () => {
    setProgress(0);
    try {
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      const errors: string[] = [];
      for (let i = 0; i < rows.length; i++) {
        try { zip.file(`${rows[i].name}.${format}`, await file(await renderQr(rows[i].data, shown, logo), format)); }
        catch { errors.push(rows[i].name); }
        setProgress(((i + 1) / rows.length) * 100);
      }
      if (errors.length) toast.error(`${t.capacityOverflow} (${errors.slice(0, 3).join(', ')})`);
      downloadBlob(await zip.generateAsync({ type: 'blob' }), 'qr-codes.zip');
    } finally { setProgress(null); }
  };
  const copyImage = async () => {
    if (!out) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': toRaster(out, 1024, 'image/png') })]);
      toast.success(ui.copied);
    } catch { void download('png'); }
  };

  const field = (f: FieldDef) => {
    const on = (e: { target: { value: string } }) => setValues(v => ({ ...v, [f.k]: e.target.value }));
    const label = t[f.label] ?? f.label;
    const ph = f.ph ? t[f.ph] ?? f.ph : undefined;
    const bad = f.k === 'iban' && (values.iban ?? '').length > 14 && !ibanOk(values.iban);
    if (f.options) return <Field key={f.k} label={label}><Select label={label} className="w-full [&_select]:min-h-11" value={values[f.k] ?? f.options[0][0]} onChange={v => setValues(x => ({ ...x, [f.k]: v }))} options={f.options.map(([value, l]) => ({ value, label: t[l] ?? l }))} /></Field>;
    return (
      <Field key={f.k} label={label} className={f.wide ? 'sm:col-span-2' : ''} error={bad ? t.ibanBad : undefined}>
        {f.area
          ? <TextArea value={values[f.k] ?? ''} onChange={on} placeholder={ph} rows={3} className="bg-ui-fill! rounded-ui-sm min-h-24" />
          : <TextInput type={f.type ?? 'text'} inputMode={f.type === 'number' ? 'decimal' : undefined} step="any" value={values[f.k] ?? ''} onChange={on} placeholder={ph} invalid={bad} autoComplete="off" autoFocus={false} />}
      </Field>
    );
  };

  const looks = LOOKS.map(l => ({ id: l.id, d: { ...BASE, ...l.d } as Design }));
  const same = (a: Design, b: Design) => (['dot', 'corner', 'cornerDot', 'gradient', 'c1', 'bg', 'cornerColor'] as const).every(k => a[k] === b[k]);
  const applyLook = (l: Design) => setDesign(d => ({ ...l, frame: d.frame, frameText: d.frameText, logoSize: d.logoSize, logoMargin: d.logoMargin, clear: d.clear, ecc: d.ecc, quiet: d.quiet, transparent: false }));
  const dots = (['square', 'rounded', 'extra-rounded', 'dots', 'classy', 'classy-rounded'] as const).map((v, i) => ({ value: v, label: t[['shapeSquare', 'shapeRounded', 'shapeExtraRounded', 'shapeDots', 'shapeClassy', 'shapeClassyRounded'][i]] }));
  const waiting = !payload;
  const warn = scan !== 'idle' && scan !== 'checking' && scan !== 'pass';
  const warnText: Record<string, string> = { undecodable: t.scanUndecodable, mismatch: t.scanMismatch, lowContrast: t.scanLowContrast, inverted: t.scanInverted };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[auto_1fr] lg:gap-x-10 items-start">
      <Toaster closeLabel={ui.close} />

      <div className="space-y-7 min-w-0">
        <Segmented role="tabs" idBase="qr" label={t.tabContent} value={view} onChange={setView} options={[{ value: 'one', label: t.oneTab }, { value: 'bulk', label: t.bulkTab }]} />

        {view === 'one' ? (
          <div role="tabpanel" id="qr-panel-one" aria-labelledby="qr-tab-one" className="space-y-5">
            <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap" role="radiogroup" aria-label={t.labelMode}>
              {MODES.map(([id, key, icon]) => <Chip key={id} active={mode === id} onClick={() => setMode(id)}>{icon}{t[key]}</Chip>)}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">{FIELDS[mode].map(field)}</div>
          </div>
        ) : (
          <div role="tabpanel" id="qr-panel-bulk" aria-labelledby="qr-tab-bulk" className="space-y-2">
            <div className="rounded-ui-lg bg-ui-surface shadow-ui-card overflow-hidden">
              <TextArea code value={bulk} onChange={e => setBulk(e.target.value)} rows={9} aria-label={t.bulkTab} placeholder={'https://example.com/mesa-1, Mesa 1\nhttps://example.com/mesa-2, Mesa 2\nhttps://example.com/mesa-3, Mesa 3'} />
            </div>
            <p className="text-[13px] text-ui-subtle px-1">{t.bulkHint}</p>
          </div>
        )}
      </div>

      <div className="space-y-7 min-w-0 lg:col-start-1 max-lg:order-last">
        <section>
          <h2 className="text-[15px] font-semibold mb-3">{t.styleTitle}</h2>
          <div className="grid grid-cols-5 sm:grid-cols-10 lg:grid-cols-5 xl:grid-cols-10 gap-2.5">
            {looks.map(l => (
              <button key={l.id} type="button" aria-label={`${t.styleTitle} ${l.id}`} aria-pressed={same(l.d, design)} onClick={() => applyLook(l.d)} className={cx('ui-focus rounded-[18px] p-1 cursor-pointer transition-shadow', same(l.d, design) ? 'ring-2 ring-acc-text' : 'hover:ring-2 hover:ring-ui-border-strong')}>
                <LookThumb d={l.d} />
              </button>
            ))}
            {saved.map((d, i) => (
              <span key={i} className="relative group">
                <button type="button" aria-label={`${ui.saved} ${i + 1}`} onClick={() => setDesign(d)} className="ui-focus rounded-[18px] p-1 cursor-pointer w-full hover:ring-2 hover:ring-ui-border-strong"><LookThumb d={d} /></button>
                <button type="button" aria-label={ui.remove} onClick={() => setSaved(s => s.filter((_, j) => j !== i))} className="ui-focus absolute -top-1 -end-1 w-6 h-6 rounded-full bg-ui-raised shadow-ui-pop grid place-items-center cursor-pointer"><X className="w-3.5 h-3.5" /></button>
              </span>
            ))}
          </div>
        </section>

        <Group title={t.frameTitle}>
          <div className="p-3"><Segmented fill label={t.frameTitle} value={design.frame} onChange={(v: Frame) => set({ frame: v, frameColor: v === 'none' ? design.frameColor : design.frameColor || design.c1 })} options={[{ value: 'none', label: t.logoPresetNone }, { value: 'label', label: t.frameLabel }, { value: 'card', label: t.frameCard }, { value: 'bubble', label: t.frameBubble }]} /></div>
          {design.frame !== 'none' && <Row label={t.frameText}><TextInput aria-label={t.frameText} maxLength={28} value={design.frameText} placeholder={t.frameDefault} onChange={e => set({ frameText: e.target.value })} className="min-h-9! w-44" /></Row>}
          {design.frame !== 'none' && <Row label={t.frameColor}><ColorInput label={t.frameColor} value={design.frameColor} onChange={frameColor => set({ frameColor })} /></Row>}
        </Group>

        <Group title={t.tabLogo}>
          <div className="p-3 flex flex-wrap items-center gap-2">
            <Chip active={!logo} onClick={() => { setLogoKey(''); setLogoFile(null); }}>{t.logoPresetNone}</Chip>
            <Chip active={!!logoFile && !logoKey} onClick={async () => { const [f] = await pick(); if (f) takeLogo(f); }}>{logoFile ? <img src={logoFile} alt="" className="w-5 h-5 object-contain" /> : <ImagePlus />}{t.labelUploadLogo}</Chip>
            {Object.entries(PRESET_LOGOS).map(([k, v]) => (
              <button key={k} type="button" aria-label={k} aria-pressed={logoKey === k} onClick={() => setLogoKey(k)} className={cx('ui-focus w-9 h-9 rounded-full bg-white grid place-items-center cursor-pointer ring-1 ring-black/10', logoKey === k && 'ring-2 ring-acc-text')}><img src={v} alt="" className="w-5 h-5" /></button>
            ))}
          </div>
          {logo && <Row stack label={t.labelLogoSize} value={`${Math.round(design.logoSize * 100)} %`}><Slider label={t.labelLogoSize} min={0.15} max={0.5} step={0.01} value={design.logoSize} onChange={logoSize => set({ logoSize })} /></Row>}
          {logo && <Row label={t.labelClearDots}><Switch label={t.labelClearDots} checked={design.clear} onChange={clear => set({ clear })} /></Row>}
          {logo && !logoFitsEcc(design.logoSize, ecc) && <p className="px-4 py-3 text-[13px] text-ui-warning">{t.logoOverEcc}</p>}
        </Group>

        <Disclosure title={t.colorsTitle}>
          <div className="divide-y divide-ui-border">
            <Row label={t.labelMainColor}><ColorInput label={t.labelMainColor} value={design.c1} onChange={c1 => set({ c1 })} /></Row>
            <Row label={t.colorGradient}><Switch label={t.colorGradient} checked={design.gradient} onChange={gradient => set({ gradient })} /></Row>
            {design.gradient && <>
              <Row label={t.labelGradientColor2}><ColorInput label={t.labelGradientColor2} value={design.c2} onChange={c2 => set({ c2 })} /></Row>
              <Row label={t.labelGradientType}><Segmented label={t.labelGradientType} value={design.gradientType} onChange={gradientType => set({ gradientType })} options={[{ value: 'linear', label: t.gradLinear }, { value: 'radial', label: t.gradRadial }]} /></Row>
              {design.gradientType === 'linear' && <Row stack label={t.labelGradientRotation} value={`${design.angle}°`}><Slider label={t.labelGradientRotation} min={0} max={360} step={5} value={design.angle} onChange={angle => set({ angle })} /></Row>}
            </>}
            <Row label={t.labelTransparentBg}><Switch label={t.labelTransparentBg} checked={design.transparent} onChange={transparent => set({ transparent })} /></Row>
            {!design.transparent && <Row label={t.labelBgColor}><ColorInput label={t.labelBgColor} value={design.bg} onChange={v => set({ bg: v })} /></Row>}
            <Row label={t.labelCustomCorners}><Switch label={t.labelCustomCorners} checked={!!design.cornerColor} onChange={on => set({ cornerColor: on ? design.c1 : '' })} /></Row>
            {design.cornerColor && <Row label={t.labelCornerColor}><ColorInput label={t.labelCornerColor} value={design.cornerColor} onChange={cornerColor => set({ cornerColor })} /></Row>}
            <Row label={t.labelDotType}><Select label={t.labelDotType} value={design.dot} onChange={dot => set({ dot })} options={dots} /></Row>
            <Row label={t.labelCornerType}><Select label={t.labelCornerType} value={design.corner} onChange={corner => set({ corner })} options={[{ value: 'square', label: t.shapeSquare }, { value: 'extra-rounded', label: t.shapeRounded }, { value: 'dot', label: t.shapeDot }]} /></Row>
            <Row label={t.labelCornerDotType}><Select label={t.labelCornerDotType} value={design.cornerDot} onChange={cornerDot => set({ cornerDot })} options={[{ value: 'square', label: t.shapeSquare }, { value: 'dot', label: t.shapeDot }]} /></Row>
          </div>
        </Disclosure>
        <Disclosure title={t.qualityTitle}>
          <div className="divide-y divide-ui-border">
            <Row label={t.labelExportSize}><Select label={t.labelExportSize} value={size} onChange={setSize} options={['512', '1024', '2048', '4096'].map(v => ({ value: v, label: `${v} px` }))} /></Row>
            <Row label={t.labelEcc}><Segmented label={t.labelEcc} value={design.ecc} onChange={(v: EccLevel) => set({ ecc: v })} options={(['auto', 'L', 'M', 'Q', 'H'] as EccLevel[]).map(v => ({ value: v, label: v === 'auto' ? t.eccAuto : v }))} /></Row>
            <Row stack label={t.labelQuietZone} value={`${design.quiet} ${t.unitModules}`}><Slider label={t.labelQuietZone} min={0} max={10} value={design.quiet} onChange={quiet => set({ quiet })} /></Row>
          </div>
        </Disclosure>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => { setSaved(s => [...s.slice(-9), design]); toast.success(ui.saved); }}>{t.saveStyle}</Button>
          <Button size="sm" variant="ghost" onClick={() => { setDesign(BASE); setLogoFile(null); setLogoKey(''); setValues({ security: 'WPA', coin: 'bitcoin' }); setBulk(''); }}>{t.resetBtn}</Button>
        </div>
      </div>

      <aside className="lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1 lg:row-span-2 space-y-4" aria-label={t.previewTitle}>
        <div className={cx('rounded-[32px] shadow-ui-card p-6 sm:p-8 grid place-items-center min-h-[220px] w-full', design.transparent ? 'ui-checker' : 'bg-ui-surface')}>
          {src && !overflow
            ? <img src={src} alt={t.previewTitle} className={cx('w-full max-lg:max-w-[190px] h-auto transition-opacity', design.frame === 'none' && 'rounded-2xl', waiting && 'opacity-30')} />
            : <p role="alert" className="text-sm text-center text-ui-danger leading-relaxed">{overflow ? t.capacityOverflow : failed ? t.statusError : <Loader2 className="w-6 h-6 animate-spin text-ui-subtle" />}</p>}
        </div>

        <div aria-live="polite" className="min-h-10 text-[13px] leading-snug text-center px-2">
          {waiting ? <span className="text-ui-subtle">{t.statusInit}</span>
            : overflow ? null
            : warn ? <span className="inline-flex gap-1.5 text-start text-ui-warning"><AlertTriangle className="w-4 h-4 shrink-0 mt-px" />{warnText[scan]}</span>
            : scan === 'pass' ? <span className="inline-flex items-center gap-1.5 text-ui-success font-medium"><CheckCircle2 className="w-4 h-4" />{t.scanPass}</span>
            : <span className="text-ui-subtle">{t.scanChecking}</span>}
        </div>

        {view === 'bulk' ? (
          <div className="space-y-3">
            <Button variant="primary" className="w-full" disabled={!rows.length || progress !== null} onClick={downloadAll}>{t.bulkDownload}{rows.length > 0 && ` (${rows.length})`}</Button>
            {progress !== null && <Progress value={progress} label={ui.working} />}
            <div className="flex justify-center"><Segmented label={ui.download} value={format} onChange={setFormat} options={(['png', 'svg', 'jpg', 'webp'] as Format[]).map(v => ({ value: v, label: v.toUpperCase() }))} /></div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex gap-2">
              <Button variant="primary" className="flex-1" disabled={waiting || !out} onClick={() => download(format)}>{ui.download} {format.toUpperCase()}</Button>
              <Menu trigger={p => <Button size="icon" aria-label={ui.options} disabled={waiting || !out} icon={<ChevronDown />} {...p} />}>
                <MenuItem onClick={() => download('png')} hint={`${size} px`}>PNG</MenuItem>
                <MenuItem onClick={() => download('svg')} hint={t.svgHint}>SVG</MenuItem>
                <MenuItem onClick={() => download('jpg')} hint={`${size} px`}>JPG</MenuItem>
                <MenuItem onClick={() => download('webp')} hint={`${size} px`}>WebP</MenuItem>
              </Menu>
            </div>
            <Button className="w-full" disabled={waiting || !out} onClick={copyImage}>{t.copyImage}</Button>
            {!waiting && out && <NextSteps className="justify-center pt-1" t={t} lang={lang} from="qr-bolt" steps={[['watermark-snap', 'nextWatermark'], ['formatflow', 'nextFormat']]} getResult={async () => ({ blob: await toRaster(out, Number(size), 'image/png'), name: `qr-${mode}.png` })} />}
          </div>
        )}
        <p className="text-xs text-ui-subtle text-center">{t.localNote} <a href={`/${lang}/qr-reader/`} className="ui-focus text-acc-text hover:underline underline-offset-4">{t.readerCtaLong}</a></p>
      </aside>
    </div>
  );
}
