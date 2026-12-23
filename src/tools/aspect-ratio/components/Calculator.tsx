import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Link2 } from 'lucide-react';
import { Button, Chip, CopyButton, Disclosure, Row, Segmented, Slider, Stat, TextInput, cx } from '../../../components/ui';
import { buildSnippets, identifySize, megapixels, orientation, parseDimension, ratioDrift, resizeProportional, simplifyRatio, sizesForRatio, toCentimetres } from '../lib/ratio';

export interface CalcState { w: string; h: string; target: string; pinned: 'w' | 'h' }
export const DEFAULT_CALC: CalcState = { w: '1920', h: '1080', target: '1280', pinned: 'w' };

const QUICK: Array<[string, number, number]> = [['16:9', 1920, 1080], ['9:16', 1080, 1920], ['4:3', 1440, 1080], ['1:1', 1080, 1080], ['4:5', 1080, 1350], ['3:2', 1620, 1080], ['21:9', 2560, 1080], ['2.39:1', 2048, 858]];
const pct = (f: number) => (f === 0 ? '0 %' : f < 0.0001 ? '<0.01 %' : `${(f * 100).toFixed(f < 0.01 ? 2 : 1)} %`);

/** The size drawn to scale. Pull its corner and the numbers follow. */
function Shape({ w, h, label, name, onResize, handleLabel }: { w: number; h: number; label: string; name: string; onResize: (ratio: number) => void; handleLabel: string }) {
  const box = useRef<HTMLDivElement>(null);
  const ratio = w / h;
  const drag = useCallback((e: React.PointerEvent) => {
    if (!(e.buttons & 1) || !box.current) return;
    const r = box.current.getBoundingClientRect();
    const x = Math.max(24, Math.abs(e.clientX - (r.left + r.width / 2)));
    const y = Math.max(24, Math.abs(e.clientY - (r.top + r.height / 2)));
    onResize(x / y);
  }, [onResize]);
  return (
    <div ref={box} className="relative h-[240px] sm:h-[340px] lg:h-full lg:min-h-[420px] [container-type:size] grid place-items-center">
      <div
        className="relative grid place-items-center bg-acc text-acc-ink rounded-ui overflow-visible transition-[width] duration-200 ease-expo"
        style={{ aspectRatio: String(ratio), width: `min(92cqw, calc(92cqh * ${ratio}))` }}
      >
        <div className="text-center leading-none whitespace-nowrap">
          <div className="font-display font-semibold tracking-tight text-[clamp(1.75rem,9cqmin,4.5rem)]">{label}</div>
          {name && <div className="mt-2 text-[13px] opacity-75 max-sm:hidden">{name}</div>}
        </div>
        <button
          type="button"
          aria-label={handleLabel}
          title={handleLabel}
          onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={drag}
          onKeyDown={e => {
            const step = { ArrowRight: 1.02, ArrowUp: 1 / 1.02, ArrowLeft: 1 / 1.02, ArrowDown: 1.02 }[e.key];
            if (step) { e.preventDefault(); onResize(ratio * step); }
          }}
          className="ui-focus absolute -right-3 -bottom-3 w-8 h-8 rounded-full bg-ui-text ring-4 ring-ui-bg cursor-nwse-resize touch-none"
        />
      </div>
    </div>
  );
}

export function Calculator({ t, state, onChange }: { t: Record<string, any>; state: CalcState; onChange: (next: CalcState) => void }) {
  const [maxDen, setMaxDen] = useState(40);
  const [multiple, setMultiple] = useState('1');
  const [dpi, setDpi] = useState(300);
  const src = { w: parseDimension(state.w), h: parseDimension(state.h) };
  const valid = src.w > 0 && src.h > 0;
  const ratio = useMemo(() => (valid ? simplifyRatio(src.w, src.h, maxDen) : null), [valid, src.w, src.h, maxDen]);
  const known = valid ? identifySize({ w: Math.round(src.w), h: Math.round(src.h) }) : null;
  const target = parseDimension(state.target);
  const out = valid && target > 0 ? resizeProportional(src, target, state.pinned === 'w' ? 'width' : 'height', Number(multiple)) : null;
  const set = (p: Partial<CalcState>) => onChange({ ...state, ...p });

  const label = ratio ? (known?.ratio.cinemaLabel && known.error < 0.002 && !known.flipped ? known.ratio.cinemaLabel : `${ratio.w}:${ratio.h}`) : '';
  const name = known ? t[known.ratio.labelKey] ?? known.ratio.label : ratio ? t[`orient_${orientation(ratio.decimal)}`] : '';
  const pixels = src.w * src.h >= 10_000;
  const resize = (r: number) => {
    const snap = QUICK.map(([, w, h]) => w / h).find(q => Math.abs(q - r) / q < 0.03) ?? r;
    const area = Math.sqrt(Math.max(src.w * src.h, 1080 * 1080));
    set({ w: String(Math.round(area * Math.sqrt(snap))), h: String(Math.round(area / Math.sqrt(snap))) });
  };
  const num = (v: string, on: (v: string) => void, aria: string) => (
    <TextInput aria-label={aria} inputMode="decimal" value={v} onChange={e => on(e.target.value)} onFocus={e => e.target.select()} className="text-xl! font-semibold tabular-nums text-center min-h-14!" />
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[360px_minmax(0,1fr)] lg:gap-12">
      <div className="space-y-6">
        <fieldset className="space-y-2">
          <legend className="text-[13px] font-medium text-ui-muted mb-2">{t.calcOriginal}</legend>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            {num(state.w, w => set({ w }), t.label_width)}
            <Button size="icon-sm" variant="ghost" aria-label={t.button_swap} title={t.button_swap} icon={<ArrowLeftRight />} onClick={() => set({ w: state.h, h: state.w })} />
            {num(state.h, h => set({ h }), t.label_height)}
          </div>
          <div className="flex flex-wrap gap-1.5 pt-2">
            {QUICK.map(([l, w, h]) => <Chip key={l} active={valid && Math.abs(src.w / src.h - w / h) < 0.002} onClick={() => set({ w: String(w), h: String(h) })}>{l}</Chip>)}
          </div>
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="text-[13px] font-medium text-ui-muted mb-2">{t.calcNew}</legend>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            {num(state.pinned === 'w' ? state.target : out ? String(out.w) : '', v => set({ target: v, pinned: 'w' }), t.target_width)}
            <span className="w-9 grid place-items-center text-acc-text"><Link2 className="w-5 h-5" aria-hidden="true" /></span>
            {num(state.pinned === 'h' ? state.target : out ? String(out.h) : '', v => set({ target: v, pinned: 'h' }), t.target_height)}
          </div>
          <p className="text-[13px] text-ui-subtle">{t.calcNewHint}</p>
        </fieldset>

        {out && <CopyButton className="w-full" text={`${out.w} × ${out.h}`} label={`${t.tooltip_copy} ${out.w} × ${out.h}`} copiedLabel={t.ui.copied} />}
      </div>

      <div className="min-w-0">{valid && ratio ? <Shape w={src.w} h={src.h} label={label} name={name} onResize={resize} handleLabel={t.dragCorner} /> : <p className="h-full min-h-60 grid place-items-center text-ui-subtle">{t.placeholder_enter_dims}</p>}</div>

      {valid && ratio && (
        <div className="lg:col-span-2 space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 rounded-ui-xl bg-ui-surface shadow-ui-card p-5">
            <Stat label={t.colDecimal} value={ratio.decimal.toFixed(4).replace(/\.?0+$/, '')} />
            <Stat label={t.statMp} value={pixels ? `${megapixels(src).toFixed(1)} MP` : '–'} />
            <Stat label={`${t.statPrint} ${dpi} dpi`} value={pixels ? `${toCentimetres(src.w, dpi).toFixed(1)} × ${toCentimetres(src.h, dpi).toFixed(1)} cm` : '–'} />
            <Stat label={t.statDrift} value={out ? pct(ratioDrift(src, out)) : '–'} tone={out && ratioDrift(src, out) > 0.005 ? 'warn' : undefined} />
          </div>

          <div>
            <h2 className="text-[15px] font-semibold mb-3">{t.sameRatioTitle}</h2>
            <div className="flex flex-wrap gap-2">
              {sizesForRatio(src.w, src.h).map(s => <Chip key={`${s.w}x${s.h}`} active={out?.w === s.w && out?.h === s.h} className="tabular-nums" onClick={() => set({ target: String(s.w), pinned: 'w' })}>{s.w} × {s.h}</Chip>)}
            </div>
          </div>

          <Disclosure title={t.advancedTitle}>
            <div className="divide-y divide-ui-border">
              <Row label={t.label_multiple} hint={t.hint_multiple}><Segmented label={t.label_multiple} value={multiple} onChange={setMultiple} options={['1', '2', '4', '8', '16'].map(v => ({ value: v, label: v === '1' ? t.multiple_none : v }))} /></Row>
              <Row stack label={t.label_max_den} hint={t.hint_max_den.replace('{n}', String(maxDen))} value={maxDen}><Slider label={t.label_max_den} min={10} max={200} step={5} value={maxDen} onChange={setMaxDen} /></Row>
              <Row stack label={t.statPrint} value={`${dpi} dpi`}><Slider label={t.statPrint} min={72} max={600} step={4} value={dpi} onChange={setDpi} /></Row>
              {buildSnippets(ratio, out ?? src).map(s => (
                <div key={s.id} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="text-[13px] text-ui-muted w-28 shrink-0">{s.label}</span>
                  <code className="flex-1 min-w-0 truncate text-[13px] font-mono">{s.code}</code>
                  <CopyButton size="icon-sm" variant="ghost" text={s.code} label={`${t.tooltip_copy} ${s.label}`} copiedLabel={t.ui.copied} />
                </div>
              ))}
            </div>
          </Disclosure>
        </div>
      )}
    </div>
  );
}
