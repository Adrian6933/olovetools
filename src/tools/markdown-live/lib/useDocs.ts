import { useCallback, useEffect, useRef, useState } from 'react';
import { keep, kept } from '../../../lib/keep';

/** Pictures live beside the text, so that nobody has to scroll past a wall of base64. */
export interface Doc { id: string; text: string; images: Record<string, string>; at: number }
const KEY = 'markdown:docs', OLD = 'olovetools:markdown-live:draft';
const fresh = (text = '', images: Doc['images'] = {}): Doc => ({ id: Math.random().toString(36).slice(2, 10), text, images, at: Date.now() });

/** Takes the embedded pictures out of a Markdown text and leaves their names. */
export function unpack(text: string): { text: string; images: Doc['images'] } {
  const images: Doc['images'] = {}; let n = 0;
  const body = text.replace(/^\[([^\]]+)\]:\s*(data:image\/\S+)\s*$\n?/gm, (_, name: string, src: string) => { images[name] = src; return ''; }).replace(/!\[([^\]]*)\]\((data:image\/[^\s)]+)\)/g, (_, alt: string, src: string) => { let name: string; do name = `image-${++n}`; while (images[name]); images[name] = src; return `![${alt}][${name}]`; });
  return { text: Object.keys(images).length ? body.trimEnd() + '\n' : body, images };
}
export const pack = (d: Pick<Doc, 'text' | 'images'>): string => { const used = Object.entries(d.images).filter(([name]) => d.text.includes(`[${name}]`)); return used.length ? `${d.text.trimEnd()}\n\n${used.map(([name, src]) => `[${name}]: ${src}`).join('\n')}\n` : d.text; };

export function useDocs(sample: string) {
  const [state, setState] = useState<{ docs: Doc[]; id: string }>(() => ({ docs: [{ id: 'first', text: sample, images: {}, at: 0 }], id: 'first' })), [saved, setSaved] = useState(true), ready = useRef(false);
  useEffect(() => { void (async () => {
    try { const s = await kept<{ docs: Doc[]; id: string }>(KEY), old = localStorage.getItem(OLD); if (s?.docs?.length) setState(now => (now.docs[0].text === sample || now.docs[0].text === '' ? s : { docs: [...now.docs, ...s.docs], id: now.id })); else if (old) { const d = fresh(old); setState({ docs: [d], id: d.id }); localStorage.removeItem(OLD); } } catch { /* private window: this visit only */ }
    ready.current = true;
  })(); }, []);
  useEffect(() => { if (!ready.current) return; const wait = window.setTimeout(() => void keep(KEY, state).then(() => setSaved(true), () => setSaved(false)), 400); return () => clearTimeout(wait); }, [state]);
  const doc = state.docs.find(d => d.id === state.id) ?? state.docs[0];
  const change = useCallback((f: (d: Doc) => Doc) => setState(s => ({ ...s, docs: s.docs.map(d => (d.id === s.id ? { ...f(d), at: Date.now() } : d)) })), []);
  return {
    docs: state.docs, doc, saved,
    setText: useCallback((text: string) => change(d => ({ ...d, text })), [change]),
    /** Keeps the picture and returns the name to write in the text. */
    addImage: (src: string): string => { let n = 1; while (doc.images[`image-${n}`]) n++; change(d => ({ ...d, images: { ...d.images, [`image-${n}`]: src } })); return `image-${n}`; },
    open: (id: string) => setState(s => ({ ...s, id })),
    /** Uses the document in front if there is nothing in it. */
    create: (source: string) => { const { text, images } = unpack(source), d = fresh(text, images); setState(s => { const now = s.docs.find(x => x.id === s.id), blank = !!now && (!now.text.trim() || now.at === 0); return { docs: [d, ...s.docs.filter(x => !(blank && x.id === now!.id))], id: d.id }; }); },
    remove: (id: string) => setState(s => { const left = s.docs.filter(d => d.id !== id), docs = left.length ? left : [fresh()]; return { docs, id: s.id === id ? docs[0].id : s.id }; }),
  };
}
export type Docs = ReturnType<typeof useDocs>;
