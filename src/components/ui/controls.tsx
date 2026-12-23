import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cx } from './cx';

/** Inset grouped list of settings (title outside, rows inside one surface). */
export function Group({ title, action, footer, className, children }: { title?: React.ReactNode; action?: React.ReactNode; footer?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={cx('space-y-2', className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 px-1 min-h-7">
          {title && <h3 className="text-[13px] font-medium text-ui-muted">{title}</h3>}
          {action}
        </div>
      )}
      <div className="rounded-ui-lg bg-ui-surface shadow-ui-card divide-y divide-ui-border">{children}</div>
      {footer && <p className="px-1 text-xs text-ui-subtle leading-relaxed">{footer}</p>}
    </section>
  );
}

/** One setting: label on the left, control on the right. `stack` puts the control below. */
export function Row({ label, hint, value, stack, htmlFor, className, children }: { label?: React.ReactNode; hint?: React.ReactNode; value?: React.ReactNode; stack?: boolean; htmlFor?: string; className?: string; children?: React.ReactNode }) {
  const Label = htmlFor ? 'label' : 'span';
  return (
    <div className={cx('px-4 py-2.5 min-h-12', stack ? 'space-y-2' : 'flex items-center justify-between gap-4', className)}>
      {(label || hint || value) && (
        <div className={cx('min-w-0', stack && 'flex items-baseline justify-between gap-3')}>
          <span className="block min-w-0">
            {label && <Label htmlFor={htmlFor} className="block text-[15px] text-ui-text">{label}</Label>}
            {hint && <span className="block text-xs text-ui-subtle leading-snug mt-0.5">{hint}</span>}
          </span>
          {value !== undefined && <span className="text-[13px] text-ui-muted tabular-nums shrink-0">{value}</span>}
        </div>
      )}
      {children && <div className={cx(stack ? 'w-full' : 'shrink-0 flex items-center gap-2 max-w-[65%]')}>{children}</div>}
    </div>
  );
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx('ui-focus relative w-[50px] h-[30px] rounded-full transition-colors duration-200 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed', checked ? 'bg-acc' : 'bg-ui-fill-strong')}
    >
      <span className={cx('absolute top-[2px] start-[2px] w-[26px] h-[26px] rounded-full bg-white shadow-ui-knob transition-transform duration-200 ease-expo', checked && 'translate-x-5 rtl:-translate-x-5')} />
    </button>
  );
}

export function Slider({ value, min, max, step = 1, onChange, onCommit, label, className, disabled, id }: { value: number; min: number; max: number; step?: number; onChange: (v: number) => void; onCommit?: () => void; label: string; className?: string; disabled?: boolean; id?: string }) {
  const p = max === min ? 0 : ((Math.min(max, Math.max(min, value)) - min) / (max - min)) * 100;
  return (
    <input
      id={id}
      type="range"
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      onChange={e => onChange(Number(e.target.value))}
      onPointerUp={onCommit}
      onKeyUp={onCommit}
      style={{ '--p': `${p}%` } as React.CSSProperties}
      className={cx('ui-range w-full block', className)}
    />
  );
}

const FIELD = 'ui-focus bg-ui-fill text-ui-text placeholder:text-ui-subtle rounded-ui-sm text-[15px] transition-colors hover:bg-ui-fill-strong focus:bg-ui-fill disabled:opacity-40';

/** A slider that says its name and how much it is. */
export function Dial({ label, value, show, className, ...rest }: { label: string; value: number; /** What is read next to the name. */ show?: string; min: number; max: number; step?: number; onChange: (v: number) => void; className?: string }) {
  return <label className={cx('block min-w-0', className)}><span className="flex justify-between gap-3 text-[13px] text-ui-muted"><span className="truncate">{label}</span>{show !== undefined && <span className="tabular-nums whitespace-nowrap text-ui-text">{show}</span>}</span><Slider label={label} value={value} {...rest} /></label>;
}

export function Select<T extends string>({ value, onChange, options, label, className, id, disabled }: { value: T; onChange: (v: NoInfer<T>) => void; options: Array<{ value: NoInfer<T>; label: string; disabled?: boolean } | { group: string; options: Array<{ value: NoInfer<T>; label: string }> }>; label: string; className?: string; id?: string; disabled?: boolean }) {
  return (
    <span className={cx('relative inline-flex min-w-0', className)}>
      <select id={id} aria-label={label} value={value} disabled={disabled} onChange={e => onChange(e.target.value as T)} className={cx(FIELD, 'appearance-none min-h-9 w-full ps-3 pe-8 cursor-pointer truncate [&_option]:bg-ui-surface [&_optgroup]:bg-ui-surface')}>
        {options.map((o, i) =>
          'group' in o ? (
            <optgroup key={i} label={o.group}>
              {o.options.map(x => <option key={x.value} value={x.value}>{x.label}</option>)}
            </optgroup>
          ) : (
            <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>
          ),
        )}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ui-subtle" />
    </span>
  );
}

export const TextInput = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(function TextInput({ className, invalid, ...rest }, ref) {
  return <input ref={ref} type="text" aria-invalid={invalid || undefined} className={cx(FIELD, 'min-h-11 w-full px-3.5', invalid && 'outline-2 outline-ui-danger', className)} {...rest} />;
});

/** Number field that lets you clear it while typing and clamps on blur. */
export function NumberInput({ value, onChange, min = -Infinity, max = Infinity, step = 1, unit, label, className, id, disabled }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; unit?: string; label: string; className?: string; id?: string; disabled?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  return (
    <span className={cx('relative inline-flex w-24', className)}>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        aria-label={label}
        disabled={disabled}
        value={draft ?? String(value)}
        min={Number.isFinite(min) ? min : undefined}
        max={Number.isFinite(max) ? max : undefined}
        step={step}
        onChange={e => {
          setDraft(e.target.value);
          const n = e.target.valueAsNumber;
          if (Number.isFinite(n) && n >= min && n <= max) onChange(n);
        }}
        onBlur={() => {
          const n = Number(draft);
          if (draft !== null && draft !== '' && Number.isFinite(n)) onChange(clamp(n));
          setDraft(null);
        }}
        className={cx(FIELD, 'min-h-9 w-full ps-3 tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none', unit ? 'pe-9' : 'pe-3')}
      />
      {unit && <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-[13px] text-ui-subtle">{unit}</span>}
    </span>
  );
}

export const TextArea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement> & { code?: boolean }>(function TextArea({ className, code, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      spellCheck={code ? false : undefined}
      autoCapitalize={code ? 'off' : undefined}
      autoCorrect={code ? 'off' : undefined}
      className={cx('ui-focus block w-full bg-transparent text-ui-text placeholder:text-ui-subtle px-4 py-3.5 resize-none outline-none focus-visible:outline-none', code ? 'font-mono text-[13px] leading-relaxed' : 'text-base leading-relaxed', className)}
      {...rest}
    />
  );
});

export function ColorInput({ value, onChange, label, className }: { value: string; onChange: (v: string) => void; label: string; className?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <span className={cx('inline-flex items-center gap-2', className)}>
      <span className="relative w-9 h-9 rounded-full overflow-hidden ring-1 ring-ui-border-strong shrink-0" style={{ background: value }}>
        <input type="color" aria-label={label} value={value.slice(0, 7)} onChange={e => onChange(e.target.value)} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
      </span>
      <input
        aria-label={`${label} (hex)`}
        value={draft ?? value.toUpperCase()}
        maxLength={7}
        spellCheck={false}
        onChange={e => {
          const v = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`;
          setDraft(v);
          if (/^#[0-9a-f]{6}$/i.test(v)) onChange(v.toLowerCase());
        }}
        onBlur={() => setDraft(null)}
        className={cx(FIELD, 'min-h-9 w-[5.75rem] px-3 font-mono text-[13px]')}
      />
    </span>
  );
}

/** "More options" block: closed by default so the first screen stays simple. */
/** Rows bring their own margin; anything else needs `pad`. */
export function Disclosure({ title, hint, open, pad, className, children }: { title: React.ReactNode; hint?: React.ReactNode; open?: boolean; pad?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <details open={open} className={cx('group rounded-ui-lg bg-ui-surface shadow-ui-card', className)}>
      <summary className="ui-focus flex items-center justify-between gap-3 px-4 min-h-12 rounded-ui-lg cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-[15px] font-medium text-ui-text">{title}</span>
          {hint && <span className="block text-xs text-ui-subtle truncate">{hint}</span>}
        </span>
        <ChevronDown aria-hidden="true" className="w-4 h-4 text-ui-subtle transition-transform group-open:rotate-180 shrink-0" />
      </summary>
      <div className={cx('border-t border-ui-border', pad && 'p-4 sm:p-5')}>{children}</div>
    </details>
  );
}

export function Stat({ label, value, tone, className }: { label: React.ReactNode; value: React.ReactNode; tone?: 'good' | 'bad' | 'warn'; className?: string }) {
  return (
    <div className={cx('min-w-0', className)}>
      <div className={cx('text-xl font-semibold tracking-tight tabular-nums truncate', tone === 'good' ? 'text-ui-success' : tone === 'bad' ? 'text-ui-danger' : tone === 'warn' ? 'text-ui-warning' : 'text-ui-text')}>{value}</div>
      <div className="text-xs text-ui-subtle leading-snug">{label}</div>
    </div>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="inline-flex items-center justify-center min-w-6 h-6 px-1.5 rounded-md bg-ui-fill text-ui-muted text-xs font-medium font-sans">{children}</kbd>;
}

/** Moves a floating panel sideways when it would leave the screen. */
function useKeepIn(open: boolean) {
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const e = panel.current; if (!open || !e) return;
    const r = e.getBoundingClientRect(), w = document.documentElement.clientWidth, by = r.left < 8 ? 8 - r.left : r.right > w - 8 ? w - 8 - r.right : 0;
    if (by) e.style.transform = `translateX(${Math.round(by)}px)`;
  }, [open]);
  return panel;
}

/** Small popover menu anchored to its button. Closes on Escape, outside click and choice. */
export function Menu({ trigger, children, align = 'end', side = 'bottom', className }: { trigger: (p: { onClick: () => void; 'aria-expanded': boolean; 'aria-haspopup': 'menu'; 'aria-controls': string }) => React.ReactNode; children: React.ReactNode; align?: 'start' | 'end'; side?: 'top' | 'bottom'; className?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panel = useKeepIn(open);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointerdown', away); window.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div ref={ref} className="relative inline-flex">
      {trigger({ onClick: () => setOpen(o => !o), 'aria-expanded': open, 'aria-haspopup': 'menu', 'aria-controls': id })}
      {open && (
        <div ref={panel} id={id} role="menu" onClick={() => setOpen(false)} className={cx('absolute z-50 min-w-52 max-h-80 overflow-auto rounded-ui-lg bg-ui-raised shadow-ui-pop p-1.5 animate-ui-pop', side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2', align === 'end' ? 'end-0' : 'start-0', className)}>
          {children}
        </div>
      )}
    </div>
  );
}

/** Like Menu, but for controls: stays open while you use what is inside. */
export function Popover({ trigger, children, align = 'end', side = 'bottom', label, className }: { trigger: (p: { onClick: () => void; 'aria-expanded': boolean; 'aria-haspopup': 'dialog' }) => React.ReactNode; children: React.ReactNode | ((close: () => void) => React.ReactNode); align?: 'start' | 'end' | 'center'; side?: 'top' | 'bottom'; label: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panel = useKeepIn(open);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointerdown', away); window.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div ref={ref} className="relative inline-flex">
      {trigger({ onClick: () => setOpen(o => !o), 'aria-expanded': open, 'aria-haspopup': 'dialog' })}
      {open && (
        <div ref={panel} role="dialog" aria-label={label} className={cx('absolute z-50 w-72 max-w-[calc(100vw-2rem)] max-h-[70vh] overflow-auto rounded-ui-lg bg-ui-raised shadow-ui-pop p-4', side === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2', align === 'end' ? 'end-0' : align === 'start' ? 'start-0' : 'left-1/2 -translate-x-1/2', className)}>
          {typeof children === 'function' ? children(() => setOpen(false)) : children}
        </div>
      )}
    </div>
  );
}

export function MenuItem({ children, hint, onClick, active }: { children: React.ReactNode; hint?: React.ReactNode; onClick: () => void; active?: boolean }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className={cx('ui-focus w-full flex items-center justify-between gap-4 px-3 min-h-10 rounded-ui-sm text-start text-[15px] text-ui-text hover:bg-ui-fill cursor-pointer', active && 'bg-ui-fill')}>
      <span className="truncate">{children}</span>
      {hint && <span className="text-xs text-ui-subtle shrink-0">{hint}</span>}
    </button>
  );
}

export function Progress({ value, label, className }: { value?: number; label: string; className?: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value === undefined ? undefined : Math.round(value)} className={cx('h-1 rounded-full bg-ui-fill overflow-hidden', className)}>
      <div className={cx('h-full bg-acc rounded-full transition-[width] duration-300', value === undefined && 'w-1/3 animate-pulse')} style={value === undefined ? undefined : { width: `${Math.max(2, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Empty({ icon, title, children, className }: { icon?: React.ReactNode; title: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cx('flex flex-col items-center justify-center text-center gap-2 px-6 py-12 text-ui-subtle', className)}>
      {icon && <span aria-hidden="true" className="[&>svg]:w-8 [&>svg]:h-8 [&>svg]:stroke-[1.4] text-ui-subtle mb-1">{icon}</span>}
      <p className="text-[15px] text-ui-muted text-balance max-w-sm">{title}</p>
      {children && <div className="text-sm leading-relaxed max-w-sm">{children}</div>}
    </div>
  );
}

/** Label above a control (forms). Wraps it in the <label>, so no ids are needed. */
export function Field({ label, hint, error, className, children }: { label: React.ReactNode; hint?: React.ReactNode; error?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <label className={cx('block space-y-1.5 min-w-0', className)}>
      <span className="block text-[13px] font-medium text-ui-muted">{label}</span>
      {children}
      {error ? <span role="alert" className="block text-xs text-ui-danger">{error}</span> : hint ? <span className="block text-xs text-ui-subtle">{hint}</span> : null}
    </label>
  );
}
