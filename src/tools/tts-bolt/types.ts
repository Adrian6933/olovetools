export interface Voice { id: string; name: string; locale: string; lang: string; woman: boolean; /** Speaks any language, not only its own. */ poly: boolean }
/** A paragraph. Without a voice it uses the one of the whole script. */
export interface Part { id: string; text: string; voice: string | null }
export interface Script { parts: Part[]; voice: string; rate: number; pitch: number; /** Seconds of silence between paragraphs. */ gap: number; /** How to say some words. */ say: Array<[string, string]> }
/** A boundary the engine reports: 'w' word, 's' sentence. Milliseconds from the start. */
export interface Mark { k: 'w' | 's'; t: number; d: number; x: string }
export type TimelineMark = Mark;
/** What is sent to the engine in one go. */
export interface Piece { part: string; /** Text as it is said. */ text: string; key: string; voice: string; rate: number; pitch: number; /** Silence after it, in seconds. */ rest: number; /** Where each character said comes from in the paragraph. */ from: (i: number, end?: boolean) => number }
export interface Sound { buffer: AudioBuffer; url: string; marks: Mark[]; mp3: Uint8Array }
export interface Word { from: number; to: number; at: number; end: number }
