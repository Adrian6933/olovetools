/** What a search result shows before cutting it off, in columns (Chinese and Japanese take two each). */
const TITLE = 62, DESCRIPTION = 162;
const columns = (text: string): number => [...text].reduce((n, c) => n + (c.codePointAt(0)! > 0x2e7f ? 2 : 1), 0);

/** The name goes at the end only when it fits: search engines already show the site beside the result. */
export const pageTitle = (written: string, name: string): string => {
  const plain = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), title = written.replace(new RegExp(`\\s*[|:–—-]\\s*${plain}$`, 'i'), '');
  if (title.toLowerCase().includes(name.toLowerCase())) return title;
  const full = `${title} | ${name}`;
  return columns(full) <= TITLE ? full : title;
};

/** Whole sentences that fit: as many as possible from the start, with the last one ("Free, nothing is uploaded") when there is room. */
export const pageDescription = (text: string): string => {
  if (columns(text) <= DESCRIPTION) return text;
  const all = text.match(/.+?(?:[.!?](?=\s|$)|[。！？।])\s*|.+$/gu) ?? [text], last = all[all.length - 1];
  const options = all.slice(1).flatMap((_, i) => { const start = all.slice(0, i + 1); return [start, [...start, last]]; }).map(s => s.join('').trim()).filter(s => columns(s) <= DESCRIPTION);
  return options.reduce((best, s) => (columns(s) > columns(best) ? s : best), '') || text;
};
