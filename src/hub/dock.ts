/** Guardar herramientas en el dock y la lupa al pasar el ratón. */
declare global { interface Window { __dock: (added?: string) => void } }

const KEY = 'olovetools_favorites';
const { copy } = JSON.parse(document.getElementById('hub-data')!.textContent!) as { copy: { pin: string; unpin: string } };
const saved = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-pin]')];
const nameOf = (slug: string) => document.querySelector(`.app-row [data-app="${slug}"] .app-row__name`)?.textContent ?? slug;

function paint(b: HTMLButtonElement, on: boolean) {
  const label = (on ? copy.unpin : copy.pin).replace('{tool}', nameOf(b.dataset.pin!));
  b.setAttribute('aria-pressed', String(on));
  b.setAttribute('aria-label', label);
  b.title = label;
}
const now = saved();
for (const b of buttons) {
  if (now.includes(b.dataset.pin!)) paint(b, true);
  b.addEventListener('click', () => {
    const slug = b.dataset.pin!, list = saved(), on = !list.includes(slug);
    try { localStorage.setItem(KEY, JSON.stringify(on ? [slug, ...list] : list.filter((s) => s !== slug))); } catch { return; }
    paint(b, on);
    window.__dock(on ? slug : '-');
  });
}

const dock = document.querySelector<HTMLElement>('[data-dock]')!;
if (matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) {
  let frame = 0;
  dock.addEventListener('pointermove', (e) => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const items = [...dock.children] as HTMLElement[];
      const mids = items.map((el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; });
      items.forEach((el, i) => el.style.setProperty('--s', (1 + 0.42 * Math.max(0, 1 - Math.abs(e.clientX - mids[i]) / 130)).toFixed(3)));
    });
  });
  dock.addEventListener('pointerleave', () => { cancelAnimationFrame(frame); for (const el of dock.children) (el as HTMLElement).style.removeProperty('--s'); });
}

export {};
