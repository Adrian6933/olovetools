// ============================================================================
// Key Doctor - keyboard capture model
// ----------------------------------------------------------------------------
// Everything the tool reports is derived from two streams: keydown and keyup,
// keyed by `event.code` (the physical key) rather than `event.key` (what the
// layout produces). That split is what lets the same board be drawn correctly
// for a Spanish, US or Japanese layout.
// ============================================================================

export type LayoutKind = 'ansi' | 'iso' | 'jis';

/** One physical key on the drawn board. */
export interface PhysicalKey {
  /** KeyboardEvent.code, the identity used everywhere else. */
  code: string;
  /** Width in key units (1 = a normal letter key). */
  w: number;
  /** Height in key units. ISO Enter is the only 2-high key we draw. */
  h?: number;
  /** Label used when the browser cannot report the real one. */
  fallback: string;
  /** Second legend (shifted symbol) for the fallback labelling. */
  fallbackShift?: string;
}

export type KeyRow = (PhysicalKey | { spacer: number })[];

export interface KeyBlock {
  id: 'main' | 'nav' | 'numpad';
  rows: KeyRow[];
}
