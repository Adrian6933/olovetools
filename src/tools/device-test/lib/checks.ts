import { Camera, Gamepad2, Info, Mic, Monitor, Mouse, Volume2, type LucideIcon } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';

export const CHECKS = ['camera', 'mic', 'sound', 'screen', 'mouse', 'gamepad', 'device'] as const;
export type CheckId = (typeof CHECKS)[number];
export const ICONS: Record<CheckId, LucideIcon> = { camera: Camera, mic: Mic, sound: Volume2, screen: Monitor, mouse: Mouse, gamepad: Gamepad2, device: Info };
/** What is known about a part: whether it works, and a short fact to remember it by. */
export interface Mark { ok: boolean; fact: string }
export interface CheckProps { t: ToolProps['t']; lang: string; onMark: (ok: boolean, fact?: string) => void }

export type MediaTrouble = 'denied' | 'missing' | 'busy' | 'unsupported';
/** The browser's own words mean nothing to people: one of four reasons instead. */
export const trouble = (e: unknown): MediaTrouble => { const n = e instanceof Error || e instanceof DOMException ? e.name : ''; return /NotAllowed|Security/.test(n) ? 'denied' : /NotFound|Overconstrained/.test(n) ? 'missing' : /NotReadable|Abort/.test(n) ? 'busy' : 'unsupported'; };
export const ask = (c: MediaStreamConstraints): Promise<MediaStream> => navigator.mediaDevices ? navigator.mediaDevices.getUserMedia(c) : Promise.reject(new Error('unsupported'));
