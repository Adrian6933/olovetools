import React, { useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { cx } from '../../../components/ui';
import { highlight, loadPrism } from '../lib/highlight';
import { allThemesCss } from '../lib/themes';
import type { ThemeId } from '../types';

export interface PreviewHandle { heading(n: number): void; tops(): number[]; scroller(): HTMLElement | null }
/** The finished page. Only the blocks that changed are redrawn, so pictures and scroll stay put while you type. */
export const Preview = React.forwardRef<PreviewHandle, { html: string; theme: ThemeId; label: string; empty: string; onTask?: (n: number, total: number) => void; onScroll?: () => void; className?: string }>(function Preview({ html, theme, label, empty, onTask, onScroll, className }, ref) {
  const box = useRef<HTMLDivElement>(null), page = useRef<HTMLElement>(null), shown = useRef<string[]>([]), css = useMemo(allThemesCss, []);
  const heads = () => Array.from(page.current?.querySelectorAll<HTMLElement>('h1,h2,h3,h4,h5,h6') ?? []), down = (e: HTMLElement) => e.getBoundingClientRect().top - box.current!.getBoundingClientRect().top + box.current!.scrollTop;
  useImperativeHandle(ref, () => ({ heading: n => { const h = heads()[n]; if (h) box.current!.scrollTo({ top: down(h) - 20, behavior: 'smooth' }); }, tops: () => heads().map(down), scroller: () => box.current }), []);
  useEffect(() => {
    // Ids are prefixed: a heading called "FAQ" must not take over the page's own link of that name.
    const t0 = document.createElement('template'); t0.innerHTML = html.replace(/ id="/g, ' id="md-'); const next = Array.from(t0.content.children) as HTMLElement[], now = next.map(e => e.outerHTML), was = shown.current, root = page.current!;
    let a = 0; while (a < now.length && a < was.length && now[a] === was[a]) a++; let z = 0; while (z < now.length - a && z < was.length - a && now[now.length - 1 - z] === was[was.length - 1 - z]) z++;
    for (let i = was.length - z - 1; i >= a; i--) root.children[i].remove(); const before = root.children[a] ?? null, added = next.slice(a, now.length - z);
    for (const e of added) { e.querySelectorAll<HTMLInputElement>('input[type=checkbox]').forEach(c => { c.disabled = !onTask; c.setAttribute('aria-label', c.parentElement?.textContent?.trim().slice(0, 80) ?? ''); }); root.insertBefore(e, before); } shown.current = now;
    const blocks = added.flatMap(e => Array.from(e.querySelectorAll<HTMLElement>('code[class*=language-]'))); if (!blocks.length) return; let live = true;
    void loadPrism().then(() => { if (live) for (const c of blocks) { const out = highlight(c.textContent ?? '', /language-([\w+#-]+)/.exec(c.className)?.[1] ?? ''); if (out !== null) c.innerHTML = out; } }); return () => { live = false; };
  }, [html]);
  const click = (e: React.MouseEvent) => {
    const el = e.target as HTMLElement; if (el instanceof HTMLInputElement) { const all = Array.from(page.current!.querySelectorAll('input[type=checkbox]')); e.preventDefault(); onTask?.(all.indexOf(el), all.length); return; }
    const a = el.closest('a'); if (!a) return; e.preventDefault(); const href = a.getAttribute('href') ?? '';
    if (href.startsWith('#')) { const to = page.current!.querySelector<HTMLElement>(`[id="${CSS.escape(`md-${decodeURIComponent(href.slice(1))}`)}"]`); if (to) box.current!.scrollTo({ top: down(to) - 20, behavior: 'smooth' }); } else if (href) window.open(href, '_blank', 'noopener');
  };
  return (
    <div ref={box} onScroll={onScroll} tabIndex={0} role="region" aria-label={label} className={cx('ui-focus h-full overflow-auto overscroll-contain bg-ui-fill/60', className)}>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      {!html && <p className="p-10 text-center text-ui-muted">{empty}</p>}
      <article ref={page} dir="auto" onClick={click} hidden={!html} className={`md-body md-theme-${theme} md-sheet`} />
    </div>
  );
});
