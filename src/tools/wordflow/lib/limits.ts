/** How each place counts, and where it stops. */
export interface Limit { id: string; name: string; max: number; count: (s: string) => number }
const points = (s: string): number => [...s].length;
/** X counts links as 23, and emoji and Asian characters as two. */
const x = (s: string): number => { let n = 0; const rest = s.replace(/https?:\/\/\S+/g, () => { n += 23; return ''; }).replace(/\p{Extended_Pictographic}(?:[\u{1F3FB}-\u{1F3FF}\uFE0F]|\u200D\p{Extended_Pictographic})*/gu, () => { n += 2; return ''; }); for (const c of rest.normalize('NFC')) { const p = c.codePointAt(0)!; n += p <= 4351 || (p >= 8192 && p <= 8205) || (p >= 8208 && p <= 8223) || (p >= 8242 && p <= 8247) ? 1 : 2; } return n; };
export const LIMITS: Limit[] = [{ id: 'x', name: 'X', max: 280, count: x }, { id: 'ig', name: 'Instagram', max: 2200, count: points }, { id: 'bio', name: 'Instagram bio', max: 150, count: points }, { id: 'tt', name: 'TikTok', max: 4000, count: points }, { id: 'yt', name: 'YouTube', max: 100, count: points }, { id: 'li', name: 'LinkedIn', max: 3000, count: points }, { id: 'threads', name: 'Threads', max: 500, count: points }, { id: 'title', name: 'Google', max: 60, count: points }, { id: 'meta', name: 'Google', max: 155, count: points }];
const GSM = /^[@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà^{}\\[~\]|€]*$/;
/** One á or one emoji turns a 160-letter message into 70-letter ones. */
export function sms(s: string): { parts: number; left: number; plain: boolean } { const plain = GSM.test(s), n = plain ? s.length + (s.match(/[\^{}\\[~\]|€]/g)?.length ?? 0) : s.length, [one, many] = plain ? [160, 153] : [70, 67], parts = n <= one ? 1 : Math.ceil(n / many); return { parts, left: (parts === 1 ? one : parts * many) - n, plain }; }
