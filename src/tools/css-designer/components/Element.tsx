import type { Design } from '../types';

const SCENE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#7dd3fc"/><stop offset=".55" stop-color="#fed7aa"/><stop offset="1" stop-color="#fdba74"/></linearGradient><linearGradient id="b" x2="0" y2="1"><stop stop-color="#475569"/><stop offset="1" stop-color="#1e293b"/></linearGradient></defs><path fill="url(#a)" d="M0 0h400v400H0z"/><circle cx="278" cy="150" r="42" fill="#fff7ed"/><path d="M0 268l84-92 62 60 72-96 96 118 40-34 46 44v132H0z" fill="#64748b" opacity=".75"/><path d="M0 318l96-58 78 44 88-70 138 86v80H0z" fill="url(#b)"/><path d="M0 360q100-34 200-8t200-12v60H0z" fill="#0f766e"/></svg>`;
export const sceneUrl = `data:image/svg+xml,${encodeURIComponent(SCENE)}`;
/** What is inside the element, as HTML: the page and the picture that gets downloaded share it. */
export function inside(d: Design, words: { title: string; label: string }, photo: string | null): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), bar = (w: number, o: number) => `<i style="display:block;width:${w}%;height:8px;border-radius:4px;background:currentColor;opacity:${o};margin-top:10px"></i>`;
  if (d.subject === 'button' || d.subject === 'text') return esc(d.text.label || (d.subject === 'text' ? words.title : words.label)); if (d.subject === 'card') return `<div style="padding:24px;color:${d.text.color};font:${d.text.weight} 18px/1.2 system-ui,sans-serif"><i style="display:block;width:36px;height:36px;border-radius:50%;background:currentColor;opacity:.16;margin-bottom:16px"></i>${esc(d.text.label || words.title)}${bar(88, 0.22)}${bar(62, 0.22)}</div>`;
  if (d.subject === 'photo' && (photo || d.fill.kind === 'none')) return `<img alt="" src="${photo ?? sceneUrl}" style="display:block;width:100%;height:100%;object-fit:cover;border-radius:inherit"/>`; return '';
}
export const boxed = (d: Design): React.CSSProperties => d.subject === 'button' || d.subject === 'text' ? { whiteSpace: 'nowrap' } : { width: d.w, height: d.h, boxSizing: 'border-box' };
