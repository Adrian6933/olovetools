import React, { forwardRef } from 'react';
import { cx } from './cx';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'sm' | 'icon' | 'icon-sm';

const BASE =
  'ui-focus inline-flex items-center justify-center gap-2 font-bold whitespace-nowrap select-none cursor-pointer ' +
  'transition-[background-color,border-color,color,transform,box-shadow] duration-150 active:scale-[0.98] ' +
  'disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-acc text-acc-ink hover:bg-acc-hover shadow-lg shadow-black/30',
  secondary: 'border border-ui-border-strong bg-white/[0.04] text-ui-text hover:bg-white/[0.08] hover:border-acc/50',
  ghost: 'text-ui-muted hover:text-ui-text hover:bg-white/[0.06]',
  danger: 'border border-ui-danger/40 bg-ui-danger/10 text-ui-danger hover:bg-ui-danger/20',
};

// 44 px is the touch minimum; `sm` (40 px) is for dense toolbars on desktop.
const SIZES: Record<ButtonSize, string> = {
  md: 'min-h-11 px-5 rounded-ui text-sm',
  sm: 'min-h-10 px-3.5 rounded-ui-sm text-xs',
  icon: 'w-11 h-11 rounded-ui',
  'icon-sm': 'w-10 h-10 rounded-ui-sm',
};

/** Classes of a button, for links (`<a>`) that should look like one. */
export function buttonClass(variant: ButtonVariant = 'secondary', size: ButtonSize = 'md', extra?: string): string {
  return cx(BASE, VARIANTS[variant], SIZES[size], extra);
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Leading icon (a lucide icon or own SVG), sized by the button. */
  icon?: React.ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} className={buttonClass(variant, size, className)} {...rest}>
      {icon && <span className="shrink-0 [&>svg]:w-4 [&>svg]:h-4" aria-hidden="true">{icon}</span>}
      {children}
    </button>
  );
});
