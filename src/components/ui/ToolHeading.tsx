import React from 'react';
import { cx } from './cx';

export interface ToolHeadingProps {
  /** H1: the search people actually type ("Lorem Ipsum Generator"). */
  title: string;
  /** One line that says what the tool does. */
  lead?: React.ReactNode;
  /** Small facts under the lead: "100% local", "No sign-up"… */
  badges?: React.ReactNode[];
  id?: string;
  className?: string;
}

/**
 * Header of a tool page: compact on purpose so the tool itself stays above the
 * fold on a 375 px phone. No hero art, no giant emoji.
 */
export function ToolHeading({ title, lead, badges, id = 'tool-h1', className }: ToolHeadingProps) {
  return (
    <header className={cx('space-y-2 max-w-3xl', className)}>
      <h1
        id={id}
        className="text-[1.75rem] leading-tight sm:text-4xl md:text-5xl font-extrabold tracking-tight text-ui-text text-balance"
      >
        {title}
      </h1>
      {lead && <p className="text-ui-muted text-sm md:text-base leading-relaxed text-pretty">{lead}</p>}
      {badges && badges.length > 0 && (
        <ul className="flex flex-wrap gap-1.5 pt-1">
          {badges.map((b, i) => (
            <li
              key={i}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.04] border border-ui-border text-[11px] font-semibold text-ui-muted"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-acc" aria-hidden="true" />
              {b}
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}
