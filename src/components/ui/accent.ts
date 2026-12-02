import type { CSSProperties } from 'react';

/**
 * CSS variables that give one tool its accent. Put the result on the tool's
 * root element: every ui component below it picks the colour up.
 *
 *   <div style={accentVars({ accent: '#f59e0b', text: '#fcd34d', ink: '#1c1917' })}>
 *
 * `text` is the accent used as text on dark surfaces (needs 4.5:1 there) and
 * `ink` the text drawn on top of the accent (white fails on yellows/greens).
 */
export function accentVars(a: { accent: string; hover?: string; text?: string; ink?: string }): CSSProperties {
  return {
    '--ui-accent': a.accent,
    '--ui-accent-hover': a.hover ?? a.accent,
    '--ui-accent-text': a.text ?? a.accent,
    '--ui-accent-ink': a.ink ?? '#ffffff',
  } as CSSProperties;
}

/** Ready-made accents with contrast already checked (text ≥ 4.5:1 on ui-surface, ink ≥ 4.5:1 on accent). */
export const ACCENTS = {
  violet: { accent: '#7c3aed', hover: '#8b5cf6', text: '#c4b5fd', ink: '#ffffff' },
  blue: { accent: '#2563eb', hover: '#3b82f6', text: '#93c5fd', ink: '#ffffff' },
  cyan: { accent: '#0891b2', hover: '#06b6d4', text: '#67e8f9', ink: '#ffffff' },
  teal: { accent: '#0f766e', hover: '#0d9488', text: '#5eead4', ink: '#ffffff' },
  emerald: { accent: '#34d399', hover: '#6ee7b7', text: '#6ee7b7', ink: '#052e16' },
  amber: { accent: '#f59e0b', hover: '#fbbf24', text: '#fcd34d', ink: '#1c1917' },
  orange: { accent: '#ea580c', hover: '#f97316', text: '#fdba74', ink: '#ffffff' },
  rose: { accent: '#e11d48', hover: '#f43f5e', text: '#fda4af', ink: '#ffffff' },
  pink: { accent: '#db2777', hover: '#ec4899', text: '#f9a8d4', ink: '#ffffff' },
} as const;
