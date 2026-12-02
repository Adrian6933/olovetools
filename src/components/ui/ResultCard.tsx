import React from 'react';
import { cx } from './cx';

export type ResultStatus = 'idle' | 'working' | 'done' | 'error';

export interface ResultCardProps {
  title?: React.ReactNode;
  /** Short facts on the right of the title: size, count, time… */
  meta?: React.ReactNode;
  /** Buttons (copy, download…). On phones they wrap under the title. */
  actions?: React.ReactNode;
  status?: ResultStatus;
  /** 0-100 while `working`; leave undefined for an indeterminate bar. */
  progress?: number;
  /** Shown instead of the body when status is `error`: what went wrong and what to do. */
  error?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}

/** The box that holds a tool's output, with its actions and its loading / error states. */
export function ResultCard({ title, meta, actions, status = 'done', progress, error, className, children }: ResultCardProps) {
  return (
    <section
      className={cx(
        'rounded-ui-xl border bg-ui-surface shadow-ui-card overflow-hidden',
        status === 'error' ? 'border-ui-danger/40' : status === 'done' ? 'border-ui-border' : 'border-ui-border',
        className,
      )}
      aria-busy={status === 'working' || undefined}
    >
      {(title || meta || actions) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 md:px-5 pt-4">
          {title && <h2 className="text-sm font-black text-ui-text">{title}</h2>}
          {meta && <span className="text-[11px] font-mono text-ui-subtle tabular-nums">{meta}</span>}
          {actions && <div className="flex flex-wrap items-center gap-2 ms-auto">{actions}</div>}
        </div>
      )}

      {status === 'working' && (
        <div
          className="mx-4 md:mx-5 mt-4 h-1.5 rounded-full bg-white/[0.06] overflow-hidden"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress === undefined ? undefined : Math.round(progress)}
        >
          <div
            className={cx('h-full bg-acc rounded-full transition-[width] duration-300', progress === undefined && 'w-1/3 animate-pulse')}
            style={progress === undefined ? undefined : { width: `${Math.max(2, Math.min(100, progress))}%` }}
          />
        </div>
      )}

      <div className="p-4 md:p-5">
        {status === 'error' && error ? (
          <div role="alert" className="text-sm text-ui-danger leading-relaxed">
            {error}
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  );
}
