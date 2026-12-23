import React, { forwardRef } from 'react';
import { cx } from './cx';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'sm' | 'icon' | 'icon-sm';

const BASE =
  'ui-focus inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap select-none cursor-pointer ' +
  'transition-[background-color,color,transform] duration-150 active:scale-[0.97] ' +
  'disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-acc text-acc-ink hover:bg-acc-hover',
  secondary: 'bg-ui-fill text-ui-text hover:bg-ui-fill-strong',
  ghost: 'text-ui-muted hover:text-ui-text hover:bg-ui-fill',
  danger: 'bg-ui-danger/12 text-ui-danger hover:bg-ui-danger/20',
};

// 44 px is the touch minimum; `sm` (40 px) is for dense toolbars on desktop.
const SIZES: Record<ButtonSize, string> = {
  md: 'min-h-11 px-5 rounded-full text-[15px]',
  sm: 'min-h-9 px-3.5 rounded-full text-[13px]',
  icon: 'w-11 h-11 rounded-full',
  'icon-sm': 'w-9 h-9 rounded-full',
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
  /** Full width of its container. */
  fill?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, fill, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} className={buttonClass(variant, size, cx(fill && 'w-full', className))} {...rest}>
      {icon && <span className="shrink-0 [&>svg]:w-4 [&>svg]:h-4" aria-hidden="true">{icon}</span>}
      {children}
    </button>
  );
});
