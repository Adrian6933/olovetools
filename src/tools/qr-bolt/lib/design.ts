import type { CornerDotType, CornerType, DotType, EccLevel, GradientType } from '../types';

export type Frame = 'none' | 'label' | 'card' | 'bubble';
export interface Design {
  dot: DotType;
  corner: CornerType;
  cornerDot: CornerDotType;
  gradient: boolean;
  c1: string;
  c2: string;
  gradientType: GradientType;
  angle: number;
  bg: string;
  transparent: boolean;
  /** Colour of the three corners; empty = same as the modules. */
  cornerColor: string;
  frame: Frame;
  frameText: string;
  frameColor: string;
  logoSize: number;
  logoMargin: number;
  clear: boolean;
  ecc: EccLevel;
  quiet: number;
}

export const BASE: Design = {
  dot: 'square', corner: 'square', cornerDot: 'square', gradient: false, c1: '#000000', c2: '#3b3b3f', gradientType: 'linear', angle: 45,
  bg: '#ffffff', transparent: false, cornerColor: '', frame: 'none', frameText: '', frameColor: '#000000',
  logoSize: 0.32, logoMargin: 8, clear: true, ecc: 'auto', quiet: 4,
};

/** One-tap looks. All of them keep at least 5:1 between modules and background. */
export const LOOKS: Array<{ id: string; d: Partial<Design> }> = [
  { id: 'classic', d: {} },
  { id: 'soft', d: { dot: 'rounded', corner: 'extra-rounded', cornerDot: 'dot', c1: '#1d1d1f', frameColor: '#1d1d1f' } },
  { id: 'dots', d: { dot: 'dots', corner: 'dot', cornerDot: 'dot', c1: '#0b3b8c', frameColor: '#0b3b8c' } },
  { id: 'ink', d: { dot: 'classy-rounded', corner: 'extra-rounded', cornerDot: 'dot', gradient: true, c1: '#3a0ca3', c2: '#b5179e', frameColor: '#3a0ca3' } },
  { id: 'forest', d: { dot: 'extra-rounded', corner: 'extra-rounded', cornerDot: 'dot', gradient: true, c1: '#0b3d2e', c2: '#177a55', angle: 90, bg: '#f1f8f1', frameColor: '#0b3d2e' } },
  { id: 'ember', d: { dot: 'classy', corner: 'square', cornerDot: 'square', gradient: true, c1: '#7a1010', c2: '#c03a0b', angle: 0, bg: '#fff7ee', frameColor: '#7a1010' } },
  { id: 'ocean', d: { dot: 'rounded', corner: 'dot', cornerDot: 'dot', gradient: true, gradientType: 'radial', c1: '#00527a', c2: '#062a4a', bg: '#eef8fc', frameColor: '#062a4a' } },
  { id: 'berry', d: { dot: 'dots', corner: 'extra-rounded', cornerDot: 'dot', c1: '#8a0f3c', cornerColor: '#1d1d1f', bg: '#fff3f6', frameColor: '#8a0f3c' } },
  { id: 'sun', d: { dot: 'extra-rounded', corner: 'extra-rounded', cornerDot: 'dot', c1: '#2a2100', bg: '#ffd84d', frameColor: '#2a2100' } },
  { id: 'mint', d: { dot: 'square', corner: 'square', cornerDot: 'square', c1: '#052e2b', bg: '#9ff0d8', frameColor: '#052e2b' } },
];
