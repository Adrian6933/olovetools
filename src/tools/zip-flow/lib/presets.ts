// Already compressed inside: squeezing them again only takes time.
const PACKED = new Set('jpg jpeg png gif webp avif heic heif jxl mp4 m4v mov webm mkv avi mp3 m4a aac ogg oga opus flac wma zip gz tgz bz2 xz 7z rar zst jar apk crx docx xlsx pptx odt ods odp epub woff woff2'.split(' '));
export const extensionOf = (path: string): string => { const name = path.split('/').pop() ?? '', dot = name.lastIndexOf('.'); return dot > 0 ? name.slice(dot + 1).toLowerCase() : ''; };
export const isPacked = (path: string): boolean => PACKED.has(extensionOf(path));
/** What macOS and Windows leave behind and nobody wants to receive. */
export const isJunk = (path: string): boolean => /(^|\/)(__MACOSX(\/|$)|\.DS_Store$|\._[^/]+$|Thumbs\.db$|desktop\.ini$|\.Spotlight-V100(\/|$)|\.Trashes(\/|$))/i.test(path);
const ARCHIVES = /\.(zip|rar|7z|tar|tgz|tbz2?|txz|gz|bz2|xz|cab|iso|cbz|cbr|jar|apk|epub|docx|xlsx|pptx|lzh|lha|ar|cpio)$/i;
export const isArchive = (name: string): boolean => ARCHIVES.test(name);
/** Archives that people drop to look inside, not to pack again. */
export const opensAlone = (name: string): boolean => /\.(zip|rar|7z|tar|tgz|tbz2?|txz|gz|bz2|xz|cab|iso|cbz|cbr|lzh|lha|cpio)$/i.test(name);

export type Kind = 'image' | 'video' | 'audio' | 'pdf' | 'text' | 'archive' | 'other';
const MIME: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', bmp: 'image/bmp', ico: 'image/x-icon', svg: 'image/svg+xml', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', opus: 'audio/ogg', wav: 'audio/wav', flac: 'audio/flac', pdf: 'application/pdf' };
const TEXT = new Set('txt md markdown csv tsv log json xml html htm css scss less js mjs cjs jsx ts tsx vue svelte astro py rb php go rs java kt swift c h cpp hpp cs sql sh bat ps1 yml yaml toml ini conf cfg env srt vtt gitignore editorconfig lock'.split(' '));
export const mimeOf = (path: string): string => MIME[extensionOf(path)] ?? 'application/octet-stream';
export const kindOf = (path: string): Kind => { const m = mimeOf(path); if (/^(image|video|audio)/.test(m)) return m.split('/')[0] as Kind; if (m === 'application/pdf') return 'pdf'; const e = extensionOf(path) || (path.split('/').pop() ?? '').replace(/^\./, '').toLowerCase(); return TEXT.has(e) || /^(readme|license|makefile|dockerfile)$/.test(e) ? 'text' : isArchive(path) ? 'archive' : 'other'; };
