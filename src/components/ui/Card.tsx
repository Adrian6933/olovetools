import React from 'react';
import { cx } from './cx';

type Tone = 'default' | 'raised' | 'sunken';

const TONES: Record<Tone, string> = {
  default: 'bg-ui-surface border border-ui-border shadow-ui-card',
  raised: 'bg-ui-raised border border-ui-border-strong shadow-ui-card',
  sunken: 'bg-ui-sunken border border-ui-border',
};

export interface CardProps extends React.HTMLAttributes<HTMLElement> {
  tone?: Tone;
  as?: 'div' | 'section' | 'article' | 'aside' | 'figure';
  padded?: boolean;
}

/** Plain surface: the box every panel, option group and content block sits in. */
export function Card({ tone = 'default', as: Tag = 'div', padded = true, className, children, ...rest }: CardProps) {
  return (
    <Tag className={cx('rounded-ui-xl', TONES[tone], padded && 'p-4 md:p-5', className)} {...rest}>
      {children}
    </Tag>
  );
}

/** Small uppercase label over a group of controls. */
export function FieldLabel({ children, htmlFor, className }: { children: React.ReactNode; htmlFor?: string; className?: string }) {
  const cls = cx('block text-[11px] font-black uppercase tracking-widest text-acc-text', className);
  return htmlFor ? (
    <label htmlFor={htmlFor} className={cls}>
      {children}
    </label>
  ) : (
    <span className={cls}>{children}</span>
  );
}
