/** Width in bits. `arbitrary` means BigInt with no ceiling at all. */
export type Width = 8 | 16 | 32 | 64 | 0;

export const MIN_BASE = 2;
export const MAX_BASE = 36;

export type Encoding = 'utf-8' | 'utf-16le' | 'utf-16be' | 'latin-1';

/** The number, or why it is not one. */
export interface ParseResult {
  value: bigint;
  /** Empty when the parse succeeded. One of: 'empty' | 'digit' | 'range'. */
  error: string;
  /** The offending character, for the 'digit' error. */
  at: string;
  /** True when the input carried a leading minus. */
  negative: boolean;
}

/** IEEE-754 decomposition, the intermediate data a float really is. */
export interface FloatParts {
  sign: number;
  /** Raw stored exponent, before the bias is removed. */
  rawExponent: number;
  /** Unbiased exponent, or null for zero/subnormal/NaN/Infinity. */
  exponent: number;
  /** Raw mantissa bits as an unsigned integer. */
  rawMantissa: bigint;
  /** The number the bits actually denote. */
  value: number;
  /** 'normal' | 'subnormal' | 'zero' | 'infinity' | 'nan'. */
  kind: string;
  /** Bit counts for this precision. */
  exponentBits: number;
  mantissaBits: number;
}

export type BitOp = 'and' | 'or' | 'xor' | 'not' | 'shl' | 'shr';

/** How many bytes of a dropped file the byte view will read. */
export const MAX_DUMP_BYTES = 4096;
