// What the buttons do to the text. Each one takes a stretch and gives it back changed.

export interface Range {
  start: number;
  end: number;
}

type Change = (text: string) => string;

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------
const WORD = /\p{L}[\p{L}\p{M}\p{Nd}'’]*/gu;
const COMBINING = new RegExp(`[${String.fromCharCode(0x300)}-${String.fromCharCode(0x36f)}]`, 'g');

const titleCase = (chunk: string) =>
  chunk.replace(WORD, word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());

const sentenceCase = (chunk: string) =>
  chunk
    .toLocaleLowerCase()
    .replace(/(^|[.!?。！？]\s*|\n\s*)(\p{L})/gu, (_, lead: string, letter: string) => lead + letter.toLocaleUpperCase());

const deaccent = (chunk: string) => chunk.normalize('NFD').replace(COMBINING, '').normalize('NFC');

const words = (chunk: string): string[] => (deaccent(chunk).toLowerCase().match(/[\p{L}\p{Nd}]+/gu) || []);

const slugify = (chunk: string) => words(chunk).join('-');

const collapseSpaces = (chunk: string) =>
  chunk
    .replace(/[^\S\n]+/gu, ' ')
    .replace(/ +\n/g, '\n')
    .replace(/\n +/g, '\n')
    .trim();

const tidyLines = (chunk: string) =>
  chunk
    .split('\n')
    .map(line => line.replace(/[^\S\n]+$/u, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const dropBlankLines = (chunk: string) =>
  chunk
    .split('\n')
    .filter(line => line.trim().length > 0)
    .join('\n');

const unwrap = (chunk: string) =>
  chunk
    .split(/\n\s*\n/u)
    .map(block => block.replace(/\s*\n\s*/gu, ' ').trim())
    .join('\n\n');

const stripHtml = (chunk: string) => {
  const withoutBlocks = chunk
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  // Entities are decoded through the DOM so &nbsp; and &#8217; both land.
  const holder = document.createElement('textarea');
  holder.innerHTML = withoutBlocks;
  return (holder.value || withoutBlocks).replace(/\n{3,}/g, '\n\n').trim();
};

const stripMarkdown = (chunk: string) =>
  chunk
    .replace(/^```[\s\S]*?^```$/gm, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s{0,3}[-*+]\s+/gm, '')
    .replace(/^\s{0,3}\d+[.)]\s+/gm, '')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/~~(.*?)~~/g, '$1')
    .replace(/^\s*[-*_]{3,}\s*$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const EMOJI = /[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{200D}\u{20E3}]/gu;
const stripEmoji = (chunk: string) => chunk.replace(EMOJI, '').replace(/ {2,}/g, ' ');

const straightQuotes = (chunk: string) =>
  chunk
    .replace(/[‘’‚‛′]/g, "'")
    .replace(/[“”„‟″«»]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...');

const smartQuotes = (chunk: string) =>
  chunk
    .replace(/(^|[\s([{])"/g, '$1“')
    .replace(/"/g, '”')
    .replace(/(^|[\s([{])'/g, '$1‘')
    .replace(/'/g, '’')
    .replace(/\.\.\./g, '…')
    .replace(/(\w)\s?--\s?(\w)/g, '$1—$2');

// ---------------------------------------------------------------------------
// The catalogue
// ---------------------------------------------------------------------------
export const CASES = { upper: x => x.toLocaleUpperCase(), lower: x => x.toLocaleLowerCase(), sentence: sentenceCase, title: titleCase } satisfies Record<string, Change>;
export const CLEAN = { spaces: collapseSpaces, breaks: tidyLines, unwrap, noblank: dropBlankLines, html: stripHtml, markdown: stripMarkdown, emoji: stripEmoji, accents: deaccent, smart: smartQuotes, straight: straightQuotes, slug: slugify } satisfies Record<string, Change>;

/** Changes the selection, or everything when nothing is selected. */
export function applyChange(text: string, at: Range, change: Change): { text: string; at: Range } {
  const [start, end] = at.end > at.start ? [at.start, at.end] : [0, text.length], chosen = text.slice(start, end), head = /^\s*/.exec(chosen)![0], tail = chosen.length > head.length ? /\s*$/.exec(chosen)![0] : '', put = at.end > at.start ? head + change(chosen.slice(head.length, chosen.length - tail.length)) + tail : change(chosen);
  return { text: text.slice(0, start) + put + text.slice(end), at: at.end > at.start ? { start, end: start + put.length } : at };
}

// ---------------------------------------------------------------------------
// Find and replace
// ---------------------------------------------------------------------------
export interface FindOptions {
  regex: boolean;
  caseSensitive: boolean;
  wholeWord: boolean;
}

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function buildFinder(query: string, options: FindOptions): RegExp | null {
  if (!query) return null;
  let source = options.regex ? query : escapeRegExp(query);
  if (options.wholeWord) source = `(?<![\\p{L}\\p{N}])(?:${source})(?![\\p{L}\\p{N}])`;
  try {
    return new RegExp(source, options.caseSensitive ? 'gu' : 'giu');
  } catch {
    return null;
  }
}

/** Match ranges, capped so a `.*` over a novel cannot lock the tab up. */
export function findMatches(text: string, finder: RegExp | null, limit = 2000): Range[] {
  if (!finder || !text) return [];
  const out: Range[] = [];
  finder.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = finder.exec(text))) {
    if (match[0].length === 0) {
      finder.lastIndex++;
      continue;
    }
    out.push({ start: match.index, end: match.index + match[0].length });
    if (out.length >= limit) break;
  }
  return out;
}

export function replaceAll(text: string, finder: RegExp | null, replacement: string, useRegex: boolean): string {
  if (!finder) return text;
  finder.lastIndex = 0;
  // Without regex mode a literal "$1" in the replacement must stay "$1".
  // Split in two calls on purpose: a ternary yields `string | (() => string)`,
  // which matches neither String.replace overload and fails the typecheck.
  return useRegex ? text.replace(finder, replacement) : text.replace(finder, () => replacement);
}
