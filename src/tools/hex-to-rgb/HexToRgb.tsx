import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Check, Copy, Pipette, Plus, Redo2, Undo2, X } from 'lucide-react';
import type { ToolProps } from '../../sites/props';
import { Button, Chip, Code, CopyButton, Group, Menu, MenuItem, NextSteps, Pane, Segmented, Slider, TextPane, Toaster, copyText, cx, downloadBlob, toast, useHashMode, useShortcuts } from '../../components/ui';
import { useHandoffIntake, useTextIntake } from '../../lib/useHandoff';
import { FORMATTERS, apcaUse, buildRamp, contrastApca, contrastWcag, formatHex, formatRgb, gamutMapOklch, harmony, hslToRgb, mixOklch, nearestCssName, nearestTailwind, parseColor, rgbToHsl, rgbToOklch, simulateCvd, wcagLevel, type CvdType, type FormatId, type HarmonyId, type Rgb } from './lib/color';
import { serializePalette, type ExportFormat } from './lib/export';
import { MAX_COLORS, useColorWorkspace } from './lib/useColorWorkspace';
import { rewriteColors } from './lib/stylesheet';
import { ImagePick } from './components/ImagePick';

const MODES = ['color', 'shades', 'contrast', 'image', 'css'] as const;
const FORMATS: Array<[FormatId, string]> = [['hex', 'HEX'], ['rgb', 'RGB'], ['hsl', 'HSL'], ['oklch', 'OKLCH'], ['hwb', 'HWB'], ['cmyk', 'CMYK'], ['oklab', 'OKLab'], ['swift', 'Swift'], ['android', 'Android']];
const HARMONIES: HarmonyId[] = ['complementary', 'analogous', 'triadic', 'split', 'tetradic', 'monochrome'];
const VISION: Array<'normal' | CvdType> = ['normal', 'protanopia', 'deuteranopia', 'tritanopia'];
const EXPORTS: Array<[ExportFormat, string]> = [['css', 'CSS'], ['tailwind', 'Tailwind'], ['scss', 'SCSS'], ['json', 'JSON'], ['svg', 'SVG'], ['png', 'PNG'], ['gpl', 'GIMP'], ['txt', 'TXT']];
const css = formatRgb;
const inkOn = (c: Rgb) => (rgbToOklch({ ...c, a: 1 }).l > 0.64 ? '#000' : '#fff');
const ring = 'shadow-[inset_0_0_0_1px_rgba(128,128,128,.22)]';

/** A swatch that copies its hex and can take over as the working colour. */
function Tile({ c, label, onUse, className, copied }: { c: Rgb; label?: React.ReactNode; onUse: (c: Rgb) => void; className?: string; copied: string }) {
  return (
    <button type="button" title={formatHex(c)} onClick={async () => { if (await copyText(formatHex(c))) toast.success(`${formatHex(c)} ${copied}`); onUse(c); }} className={cx('ui-focus relative flex flex-col justify-end items-start text-start min-w-0 p-2.5 cursor-pointer transition-transform hover:z-10 hover:scale-[1.04] rounded-lg', ring, className)} style={{ background: css(c), color: inkOn(c) }}>
      {label && <span className="text-[13px] font-medium">{label}</span>}
      <span className="font-mono text-[11px] opacity-80 truncate max-w-full">{formatHex(c)}</span>
    </button>
  );
}

export default function HexToRgb({ lang, t }: ToolProps) {
  const ui = t.ui;
  const w = useColorWorkspace();
  const c = w.active;
  const [mode, setMode] = useHashMode(MODES, 'color');
  const [draft, setDraft] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  const [space, setSpace] = useState<'hsl' | 'rgb' | 'oklch'>('hsl');
  const [done, setDone] = useState<FormatId | null>(null);
  const [mix, setMix] = useState('#0a84ff');
  const [photo, setPhoto] = useState<File | null>(null);
  const [sheet, setSheet] = useState('');
  const [to, setTo] = useState<FormatId>('oklch');
  const [picker, setPicker] = useState(false);
  // The server has no CSS engine to name colours with: wait for the browser.
  const [live, setLive] = useState(false);
  useEffect(() => { setLive(true); setPicker('EyeDropper' in window); }, []);
  useHandoffIntake(async f => { if (f.type.startsWith('image/') && f.type !== 'image/svg+xml') { setPhoto(f); setMode('image'); } else { setSheet(await f.text()); setMode('css'); } });

  const type = (v: string) => {
    setDraft(v);
    const s = v.trim();
    const { rgb } = parseColor(/^[\da-f]{3,8}$/i.test(s) ? `#${s}` : s);
    setBad(!rgb && s.length > 0);
    if (rgb) w.setActiveColor(rgb);
  };
  useTextIntake('hex-to-rgb', type);
  const dropper = async () => { try { const { sRGBHex } = await new (window as any).EyeDropper().open(); const { rgb } = parseColor(sRGBHex); if (rgb) w.setActiveColor(rgb); } catch { /* cancelled */ } };
  const use = (x: Rgb) => { setDraft(null); setBad(false); w.setActiveColor({ ...x }); };
  const copy = async (id: FormatId) => { if (await copyText(FORMATTERS[id](c))) { setDone(id); setTimeout(() => setDone(null), 1400); } else toast.error(t.error_clipboard); };
  useShortcuts({ 'mod+z': w.undo, 'shift+mod+z': w.redo, e: () => { if (picker) void dropper(); } });

  const ink = inkOn(c);
  const names = useMemo(() => ({ css: live ? nearestCssName(c) : null, tw: nearestTailwind(c) }), [c, live]);
  const ramp = useMemo(() => buildRamp(c), [c]);
  const lch = rgbToOklch(c), hsl = rgbToHsl(c);
  const channels: Array<[string, number, number, (v: number) => Rgb, string]> = space === 'rgb'
    ? (['r', 'g', 'b'] as const).map((k, i) => [[t.red, t.green, t.blue][i], c[k], 255, v => ({ ...c, [k]: v }), `linear-gradient(to right,${css({ ...c, a: 1, [k]: 0 })},${css({ ...c, a: 1, [k]: 255 })})`])
    : space === 'hsl'
      ? [[t.tuner_hue, hsl.h, 360, v => hslToRgb({ ...hsl, h: v }, c.a), 'linear-gradient(to right,red,#ff0,lime,cyan,blue,#f0f,red)'],
        [t.saturation, hsl.s, 100, v => hslToRgb({ ...hsl, s: v }, c.a), `linear-gradient(to right,hsl(${hsl.h} 0% 50%),hsl(${hsl.h} 100% 50%))`],
        [t.tuner_lightness, hsl.l, 100, v => hslToRgb({ ...hsl, l: v }, c.a), `linear-gradient(to right,#000,hsl(${hsl.h} 80% 50%),#fff)`]]
      : [[t.tuner_lightness, lch.l * 100, 100, v => ({ ...gamutMapOklch({ ...lch, l: v / 100 }).rgb, a: c.a }), `linear-gradient(to right,#000,${css(c)},#fff)`],
        [t.tuner_chroma, lch.c * 100, 37, v => ({ ...gamutMapOklch({ ...lch, c: v / 100 }).rgb, a: c.a }), `linear-gradient(to right,oklch(${lch.l} 0 ${lch.h}),oklch(${lch.l} .37 ${lch.h}))`],
        [t.tuner_hue, lch.h, 360, v => ({ ...gamutMapOklch({ ...lch, h: v }).rgb, a: c.a }), `linear-gradient(to right,${[0, 60, 120, 180, 240, 300, 360].map(h => `oklch(.72 .15 ${h})`).join()})`]];

  const ratio = contrastWcag(c, w.bg), lc = contrastApca(c, w.bg), level = wcagLevel(ratio);
  const nearestPass = useMemo(() => {
    if (ratio >= 4.5) return null;
    const dark = rgbToOklch(w.bg).l > 0.55;
    for (let i = 1; i <= 100; i++) { const l = lch.l + (dark ? -i : i) / 100; if (l < 0 || l > 1) break; const x = gamutMapOklch({ ...lch, l }).rgb; if (contrastWcag(x, w.bg) >= 4.5) return x; }
    return null;
  }, [ratio, w.bg, c]); // eslint-disable-line react-hooks/exhaustive-deps
  const mixRgb = parseColor(mix).rgb ?? { r: 10, g: 132, b: 255, a: 1 };
  const css2 = useMemo(() => rewriteColors(sheet, to), [sheet, to]);
  const save = async (f: ExportFormat) => { const r = await serializePalette(w.colors, f); if (r) downloadBlob(r.blob, r.name); };

  const palette = (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex -space-x-1.5" role="group" aria-label={t.palette_title}>
        {w.colors.map((x, i) => (
          <button key={i} type="button" aria-label={formatHex(x)} aria-pressed={i === w.activeIndex} onClick={() => { setDraft(null); w.setActiveIndex(i); }} className={cx('ui-focus w-11 h-11 rounded-full cursor-pointer ring-[3px] ring-ui-bg transition-transform', ring, i === w.activeIndex ? 'z-10 scale-110' : 'hover:scale-105')} style={{ background: css(x) }} />
        ))}
      </div>
      {w.colors.length < MAX_COLORS && <Button size="icon-sm" aria-label={t.palette_add} title={t.palette_add} icon={<Plus />} onClick={() => w.addColor(harmony(c, 'analogous')[2])} />}
      {w.colors.length > 1 && <Button size="icon-sm" variant="ghost" aria-label={t.palette_remove} title={t.palette_remove} icon={<X />} onClick={() => w.removeColor(w.activeIndex)} />}
      <span className="ms-auto flex items-center gap-1">
        <Button size="icon-sm" variant="ghost" aria-label={t.tooltip_undo} title={t.tooltip_undo} disabled={!w.canUndo} icon={<Undo2 />} onClick={() => { setDraft(null); w.undo(); }} />
        <Button size="icon-sm" variant="ghost" aria-label={t.tooltip_redo} title={t.tooltip_redo} disabled={!w.canRedo} icon={<Redo2 />} onClick={() => { setDraft(null); w.redo(); }} />
        <Menu trigger={p => <Button {...p} size="sm">{ui.export}</Button>}>
          <MenuItem onClick={async () => { if (await copyText(location.href)) toast.success(ui.linkCopied); }}>{ui.share}</MenuItem>
          {EXPORTS.map(([f, l]) => <MenuItem key={f} onClick={() => void save(f)}>{l}</MenuItem>)}
        </Menu>
      </span>
    </div>
  );

  return (
    <div className="space-y-6">
      <Toaster closeLabel={ui.close} />
      {mode !== 'css' && (
        <section className={cx('relative rounded-[2rem] overflow-hidden ui-checker', ring)}>
          <div className={cx('flex flex-col transition-[background-color] duration-150 p-6 sm:p-9', mode === 'color' ? 'min-h-[min(46vh,26rem)]' : 'min-h-36')} style={{ background: css(c), color: ink }}>
            <div className="flex items-center gap-2 justify-end">
              {picker && <button type="button" onClick={() => void dropper()} aria-label={t.tooltip_eyedropper} title={t.tooltip_eyedropper} className="ui-focus grid place-items-center w-11 h-11 rounded-full cursor-pointer bg-current/10"><Pipette className="w-[18px] h-[18px]" /></button>}
              <label className="relative grid place-items-center w-11 h-11 rounded-full cursor-pointer bg-current/10" title={t.tooltip_picker}><span className="w-5 h-5 rounded-full bg-[conic-gradient(red,yellow,lime,aqua,blue,magenta,red)]" /><input type="color" aria-label={t.tooltip_picker} value={formatHex(c).toLowerCase()} onChange={e => use(parseColor(e.target.value).rgb!)} className="absolute inset-0 opacity-0 cursor-pointer" /></label>
            </div>
            <input
              value={draft ?? formatHex(c, c.a < 1)} onChange={e => type(e.target.value)} onFocus={e => e.target.select()} onBlur={() => { setDraft(null); setBad(false); }} spellCheck={false} autoCapitalize="off" autoCorrect="off"
              aria-label={t.label_input} aria-invalid={bad} className={cx('mt-auto w-full bg-transparent outline-none font-semibold tracking-[-0.045em] leading-none caret-current', mode === 'color' ? 'text-[clamp(2.75rem,10.5vw,7.5rem)]' : 'text-[clamp(2.25rem,6vw,4rem)]')} style={{ color: ink }}
            />
            <p className="mt-3 text-[15px] opacity-75">{bad ? t.error_invalid : names.css ? `${names.css.exact ? '' : '≈ '}${names.css.name}` : t.placeholder_input}{names.tw && !bad && <span className="ms-4">{names.tw.exact ? '' : '≈ '}Tailwind {names.tw.name}</span>}</p>
          </div>
        </section>
      )}

      {mode === 'color' && <>
        <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2 items-start">
          <div className="rounded-ui-xl bg-ui-surface shadow-ui-card divide-y divide-ui-border overflow-hidden">
            {FORMATS.map(([id, label]) => (
              <button key={id} type="button" onClick={() => void copy(id)} className="ui-focus outline-offset-[-3px]! group w-full grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-3 px-5 min-h-[3.1rem] text-start cursor-pointer hover:bg-ui-fill">
                <span className="text-sm text-ui-muted">{label}</span>
                <span className="font-mono text-[15px] truncate">{FORMATTERS[id](c)}</span>
                {done === id ? <span className="flex items-center gap-1.5 text-[13px] text-ui-success"><Check className="w-4 h-4" />{t.copied}</span> : <Copy aria-hidden="true" className="w-4 h-4 text-ui-subtle opacity-50 group-hover:opacity-100" />}
              </button>
            ))}
          </div>
          <div className="space-y-6">
            <Segmented fill label={t.tuner_title} value={space} onChange={setSpace} options={[{ value: 'hsl', label: 'HSL' }, { value: 'rgb', label: 'RGB' }, { value: 'oklch', label: 'OKLCH' }]} />
            {channels.map(([label, value, max, make, track]) => (
              <label key={label} className="block space-y-2"><span className="flex justify-between text-sm"><span className="text-ui-muted">{label}</span><span className="tabular-nums">{Math.round(value)}</span></span>
                <input type="range" min={0} max={max} step={max === 37 ? 0.5 : 1} value={value} aria-label={label} onChange={e => use(make(Number(e.target.value)))} className="hue-range w-full" style={{ background: track }} />
              </label>
            ))}
            <label className="block space-y-2"><span className="flex justify-between text-sm"><span className="text-ui-muted">{t.tuner_alpha}</span><span className="tabular-nums">{Math.round(c.a * 100)} %</span></span>
              <span className="block rounded-full ui-checker"><input type="range" min={0} max={100} value={Math.round(c.a * 100)} aria-label={t.tuner_alpha} onChange={e => use({ ...c, a: Number(e.target.value) / 100 })} className="hue-range w-full" style={{ background: `linear-gradient(to right,transparent,${css({ ...c, a: 1 })})` }} /></span>
            </label>
          </div>
        </div>
      </>}

      {mode === 'shades' && <>
        <Group title={t.ramp_title} action={<Button size="sm" variant="ghost" onClick={() => w.replaceAll(ramp.filter((_, i) => i % 2 === 1).map(r => r.rgb).slice(0, MAX_COLORS))}>{t.ramp_to_palette}</Button>}>
          <div className="p-3 grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-11 gap-1.5">{ramp.map(r => <Tile key={r.step} c={r.rgb} label={r.step} onUse={() => undefined} copied={t.copied} className="h-24" />)}</div>
        </Group>
        <div className="grid gap-4 md:grid-cols-2">
          {HARMONIES.map(h => { const list = harmony(c, h); return (
            <Group key={h} title={t[`harmony_${h}`]} action={<Button size="sm" variant="ghost" onClick={() => w.replaceAll(list)}>{t.harmony_to_palette}</Button>}>
              <div className="p-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${list.length},minmax(0,1fr))` }}>{list.map((x, i) => <Tile key={i} c={x} onUse={() => undefined} copied={t.copied} className="h-20" />)}</div>
            </Group>); })}
        </div>
        <Group title={t.mix_title} action={<label className="flex items-center gap-2 text-[13px] text-ui-muted">{t.mix_with}<span className={cx('relative w-8 h-8 rounded-full', ring)} style={{ background: mix }}><input type="color" value={mix} aria-label={t.mix_with} onChange={e => setMix(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" /></span></label>}>
          <div className="p-3 grid grid-cols-3 sm:grid-cols-9 gap-1.5">{Array.from({ length: 9 }, (_, i) => <Tile key={i} c={mixOklch(c, mixRgb, i / 8)} onUse={() => undefined} copied={t.copied} className="h-20" />)}</div>
        </Group>
      </>}

      {mode === 'contrast' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] items-start">
          <div className={cx('rounded-ui-xl p-8 sm:p-12 space-y-5', ring)} style={{ background: css(w.bg), color: css(c) }}>
            <p className="text-4xl sm:text-5xl font-semibold tracking-tight text-balance">{t.contrast_sample_large}</p>
            <p className="text-xl font-medium">{t.contrast_sample_medium}</p>
            <p className="text-[15px] leading-relaxed max-w-prose">{t.contrast_sample_body}</p>
          </div>
          <div className="space-y-5">
            <div><p className="text-6xl font-semibold tracking-[-0.05em] tabular-nums">{ratio.toFixed(2)}</p><p className={cx('mt-1 text-[15px]', level === 'fail' ? 'text-ui-danger' : level === 'AA-large' ? 'text-ui-warning' : 'text-ui-success')}>{String(t[`wcag_${level.toLowerCase().replace("-", "_")}`]).replace(" · ", ": ")}</p></div>
            <p className="text-sm text-ui-muted">APCA Lc {Math.round(lc)}: {t[`apca_${apcaUse(lc)}`]}</p>
            <div className="flex items-center gap-3"><label className={cx('relative w-11 h-11 rounded-full shrink-0', ring)} style={{ background: css(w.bg) }}><input type="color" aria-label={t.contrast_bg_custom} value={formatHex(w.bg).toLowerCase()} onChange={e => w.setBg(parseColor(e.target.value).rgb!)} className="absolute inset-0 opacity-0 cursor-pointer" /></label><span className="text-sm"><span className="block text-ui-muted">{t.contrast_bg}</span><span className="font-mono">{formatHex(w.bg)}</span></span><Button size="sm" className="ms-auto" icon={<ArrowLeftRight />} onClick={() => { const bg = w.bg; w.setBg({ ...c, a: 1 }); use(bg); }}>{t.contrast_swap}</Button></div>
            <div className="flex flex-wrap gap-1.5">{['#FFFFFF', '#F5F5F7', '#1C1C1E', '#000000'].map(h => <Chip key={h} active={formatHex(w.bg) === h} onClick={() => w.setBg(parseColor(h).rgb!)}>{h}</Chip>)}</div>
            {nearestPass && <div className="flex items-center gap-3 rounded-ui-lg bg-ui-surface shadow-ui-card p-3"><span className={cx('w-11 h-11 rounded-full', ring)} style={{ background: css(nearestPass) }} /><span className="text-sm flex-1"><span className="block text-ui-muted">{t.passesWith}</span><span className="font-mono">{formatHex(nearestPass)}</span></span><Button size="sm" variant="primary" onClick={() => use(nearestPass)}>{t.useIt}</Button></div>}
          </div>
          <Group title={t.cvd_title} className="lg:col-span-2"><div className="p-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{VISION.map(v => <figure key={v} className="space-y-2"><div className="flex h-16 rounded-lg overflow-hidden">{[...w.colors, w.bg].map((x, i) => <span key={i} className="flex-1" style={{ background: css(v === 'normal' ? x : simulateCvd(x, v)) }} />)}</div><figcaption className="text-xs text-ui-muted">{String(t[`cvd_${v}`]).replace(' · ', ': ')}</figcaption></figure>)}</div></Group>
        </div>
      )}

      {mode === 'image' && <ImagePick file={photo} onFile={setPhoto} onPick={use} onPalette={list => { w.replaceAll(list.slice(0, MAX_COLORS)); toast.success(t.palette_title); }} t={t} />}

      {mode === 'css' ? <>
        <div className="grid gap-4 lg:grid-cols-2">
          <TextPane title={t.cssIn} ui={ui} value={sheet} onChange={setSheet} placeholder={t.cssPlaceholder} areaClass="h-80!" footer={!sheet && <button type="button" className="ui-focus text-acc-text font-medium cursor-pointer" onClick={() => setSheet(':root {\n  --brand: #ff6347;\n  --ink: rgb(29, 29, 31);\n  --soft: hsla(210, 60%, 92%, .8);\n}\n\n.button {\n  background: #ff6347;\n  border: 1px solid #0001;\n}')}>{ui.tryExample}</button>} />
          <Pane title={t.cssOut} meta={css2.count ? t.cssCount.replace('{n}', String(css2.count)) : undefined} bodyClass="h-80 overflow-auto" actions={<CopyButton text={css2.text} disabled={!css2.count} size="sm" variant="ghost" label={t.copy} copiedLabel={t.copied} />}><Code code={css2.text} lang="css" className="px-5 py-4" /></Pane>
        </div>
        <div className="flex flex-wrap items-center gap-3"><span className="text-sm text-ui-muted">{t.cssTo}</span><Segmented label={t.cssTo} value={to} onChange={setTo} options={(['hex', 'rgb', 'hsl', 'oklch', 'oklab'] as FormatId[]).map(v => ({ value: v, label: FORMATS.find(f => f[0] === v)![1] }))} />
          {css2.colors.length > 0 && <Button size="sm" className="ms-auto" onClick={() => { w.replaceAll(css2.colors.slice(0, MAX_COLORS).map(x => x.rgb)); setMode('color'); }}>{t.usePalette}</Button>}</div>
        {css2.colors.length > 0 && <div className="flex flex-wrap gap-2">{css2.colors.map(x => <span key={x.hex} className="inline-flex items-center gap-2 rounded-full bg-ui-surface shadow-ui-card ps-1.5 pe-3 h-9 font-mono text-xs"><span className={cx('w-6 h-6 rounded-full', ring)} style={{ background: css(x.rgb) }} />{x.hex}{x.count > 1 && <span className="text-ui-subtle">×{x.count}</span>}</span>)}</div>}
      </> : palette}

      <NextSteps t={t} lang={lang} from="hex-to-rgb" steps={[['css-designer', 'nextCss'], ['colorsnap', 'nextPalette'], ['json-flow', 'nextJson']]} getResult={async () => { const r = await serializePalette(w.colors, 'json'); return r ? { blob: r.blob, name: r.name } : null; }} />
    </div>
  );
}
