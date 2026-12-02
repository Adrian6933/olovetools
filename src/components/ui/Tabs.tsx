import React, { useRef } from 'react';
import { cx } from './cx';

export interface TabOption<T extends string> {
  value: T;
  label: React.ReactNode;
  /** Accessible name when the label is only an icon. */
  ariaLabel?: string;
}

export interface SegmentedProps<T extends string> {
  options: TabOption<NoInfer<T>>[];
  value: T;
  onChange: (value: NoInfer<T>) => void;
  /** `tabs` when each option shows a different panel; `radio` when it is a setting. */
  role?: 'tabs' | 'radio';
  /** Accessible name of the group. */
  label?: string;
  /** Stretch the options over the full width in equal columns. */
  fill?: boolean;
  /** With `fill`: columns per row (default: all options in one row). */
  columns?: number;
  className?: string;
  /** id prefix: tab `${idBase}-tab-${value}` controls panel `${idBase}-panel-${value}`. */
  idBase?: string;
}

/**
 * Segmented control used both as tabs and as a one-of-n setting.
 * Arrow keys move between options (roving tabindex), as the ARIA pattern asks.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  role = 'radio',
  label,
  fill,
  columns,
  className,
  idBase,
}: SegmentedProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const isTabs = role === 'tabs';

  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const last = options.length - 1;
    let next = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = i === last ? 0 : i + 1;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = i === 0 ? last : i - 1;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = last;
    if (next < 0) return;
    e.preventDefault();
    // RTL: the visual order flips, so do the arrows.
    const rtl = (e.currentTarget as HTMLElement).closest('[dir=rtl]') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft');
    if (rtl) next = e.key === 'ArrowRight' ? (i === 0 ? last : i - 1) : i === last ? 0 : i + 1;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };

  return (
    <div
      role={isTabs ? 'tablist' : 'radiogroup'}
      aria-label={label}
      className={cx(
        'rounded-ui bg-ui-sunken border border-ui-border p-1 gap-0.5',
        fill ? 'grid' : 'inline-flex',
        className,
      )}
      style={fill ? { gridTemplateColumns: `repeat(${columns ?? options.length}, minmax(0, 1fr))` } : undefined}
    >
      {options.map((o, i) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            ref={el => {
              refs.current[i] = el;
            }}
            type="button"
            role={isTabs ? 'tab' : 'radio'}
            id={idBase ? `${idBase}-tab-${o.value}` : undefined}
            aria-controls={isTabs && idBase ? `${idBase}-panel-${o.value}` : undefined}
            aria-selected={isTabs ? active : undefined}
            aria-checked={isTabs ? undefined : active}
            aria-label={o.ariaLabel}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={e => onKeyDown(e, i)}
            className={cx(
              'ui-focus px-3 min-h-9 rounded-ui-sm text-xs font-bold transition-colors cursor-pointer whitespace-nowrap',
              active ? 'bg-acc/25 text-ui-text shadow-sm' : 'text-ui-muted hover:text-ui-text',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
}

/** Toggle chip for presets and multi-choice filters (aria-pressed). */
export function Chip({ active = false, className, children, type = 'button', ...rest }: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={active}
      className={cx(
        'ui-focus px-3 min-h-10 rounded-ui text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap',
        active
          ? 'bg-acc/20 text-ui-text border-acc/60'
          : 'bg-ui-sunken text-ui-muted border-ui-border hover:text-ui-text hover:border-ui-border-strong',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
