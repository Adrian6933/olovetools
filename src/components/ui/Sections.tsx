import React from 'react';
import { cx } from './cx';

/** H2 of a content block below the tool. */
export function SectionTitle({ children, id, align = 'center', className }: { children: React.ReactNode; id?: string; align?: 'center' | 'start'; className?: string }) {
  return (
    <h2
      id={id}
      className={cx(
        'text-2xl md:text-3xl font-black tracking-tight text-ui-text text-balance',
        align === 'center' && 'text-center',
        className,
      )}
    >
      {children}
    </h2>
  );
}

export interface HowToStep {
  title: React.ReactNode;
  text?: React.ReactNode;
  /** Optional own illustration (keep it small; no lucide icons repeated everywhere). */
  art?: React.ReactNode;
}

/**
 * "How to use it" block: numbered steps in an ordered list, so it reads right
 * for screen readers and matches the HowTo schema of the page.
 */
export function HowToSteps({ title, steps, id = 'how-it-works', className }: { title: React.ReactNode; steps: HowToStep[]; id?: string; className?: string }) {
  const cols = steps.length >= 4 ? 'lg:grid-cols-4' : steps.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2';
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cx('space-y-8 scroll-mt-28', className)}>
      <SectionTitle id={`${id}-title`}>{title}</SectionTitle>
      <ol className={cx('grid grid-cols-1 sm:grid-cols-2 gap-4', cols)}>
        {steps.map((s, i) => (
          <li key={i} className="rounded-ui-lg bg-ui-surface border border-ui-border p-4 space-y-3">
            {s.art}
            <div className="space-y-1.5">
              <h3 className="text-sm font-black text-ui-text flex items-center gap-2">
                <span
                  className="w-6 h-6 rounded-md bg-acc/15 text-acc-text text-xs font-black flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  {i + 1}
                </span>
                {s.title}
              </h3>
              {s.text && <p className="text-sm text-ui-muted leading-relaxed">{s.text}</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export interface FaqItem {
  question: string;
  answer: React.ReactNode;
}

/**
 * FAQ block with native <details>: works without JS, every answer is in the
 * HTML for search engines, and the FAQPage schema is emitted by the page.
 */
export function FaqBlock({ title, items, id = 'faq', className }: { title: React.ReactNode; items: FaqItem[]; id?: string; className?: string }) {
  if (!items.length) return null;
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cx('space-y-6 scroll-mt-28', className)}>
      <SectionTitle id={`${id}-title`}>{title}</SectionTitle>
      <div className="space-y-3 max-w-3xl mx-auto w-full">
        {items.map((item, i) => (
          <details key={i} className="group rounded-ui-lg bg-ui-surface border border-ui-border overflow-hidden open:border-ui-border-strong">
            <summary className="ui-focus flex items-center justify-between gap-4 px-5 py-4 min-h-11 cursor-pointer list-none text-sm md:text-base font-bold text-ui-text hover:text-acc-text transition-colors [&::-webkit-details-marker]:hidden">
              <span>{item.question}</span>
              <span className="text-acc-text text-xl leading-none shrink-0 transition-transform group-open:rotate-45" aria-hidden="true">
                +
              </span>
            </summary>
            <div className="px-5 pb-5 text-sm text-ui-muted leading-relaxed">{item.answer}</div>
          </details>
        ))}
      </div>
    </section>
  );
}

export interface FeatureItem {
  title: React.ReactNode;
  text?: React.ReactNode;
  icon?: React.ReactNode;
}

/** Grid of what the tool does, each with its own small icon. */
export function FeatureGrid({ title, items, className }: { title: React.ReactNode; items: FeatureItem[]; className?: string }) {
  return (
    <section className={cx('space-y-8', className)}>
      <SectionTitle>{title}</SectionTitle>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((f, i) => (
          <li key={i} className="rounded-ui-lg bg-ui-surface border border-ui-border p-5 space-y-3">
            {f.icon && <div className="w-10 h-10" aria-hidden="true">{f.icon}</div>}
            <h3 className="text-sm font-black text-ui-text">{f.title}</h3>
            {f.text && <p className="text-sm text-ui-muted leading-relaxed">{f.text}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
