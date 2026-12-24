import { putHandoff, putText } from '../lib/handoff';
import { indexOf, matchFiles, matchText, type Entry, type Match } from './match';

interface Data {
  lang: string;
  apps: Array<Entry & { fill?: string; ink?: string }>;
  copy: { withFile: string; withFiles: string; noResults: string; pin: string; unpin: string };
}

const { lang, apps, copy } = JSON.parse(document.getElementById('hub-data')!.textContent!) as Data;
const bySlug = new Map(apps.map((a) => [a.slug, a]));
const search = indexOf(apps);

const form = document.querySelector<HTMLFormElement>('[data-omni]')!;
const input = form.querySelector<HTMLInputElement>('.omni__in')!;
const picker = form.querySelector<HTMLInputElement>('input[type=file]')!;
const panel = form.querySelector<HTMLElement>('.omni__panel')!;
const head = form.querySelector<HTMLElement>('.omni__head')!;
const list = form.querySelector<HTMLUListElement>('ul')!;

let matches: Match[] = [];
let files: File[] = [];
let at = 0;

const href = (m: Match) => `/${lang}/${m.slug}/${files.length ? '?handoff=1' : m.query ? `?${m.query}` : ''}`;

function mark(i: number) {
  at = i;
  [...list.children].forEach((li, n) => {
    li.setAttribute('aria-selected', String(n === i));
    if (n === i) li.scrollIntoView({ block: 'nearest' });
  });
  if (matches.length) input.setAttribute('aria-activedescendant', `omni-${i}`);
  else input.removeAttribute('aria-activedescendant');
}

function row(m: Match, i: number): HTMLLIElement {
  const app = bySlug.get(m.slug)!, li = document.createElement('li');
  li.id = `omni-${i}`;
  li.setAttribute('role', 'option');
  li.innerHTML = `<a tabindex="-1"><span class="app-icon${app.fill ? '' : ' app-icon--mono'}" aria-hidden="true"><svg viewBox="0 0 24 24"><use href="#g-${m.slug}"></use></svg></span><span class="min-w-0"><span class="app-row__task"></span><span class="app-row__name"></span></span></a>`;
  const a = li.firstElementChild as HTMLAnchorElement, icon = a.firstElementChild as HTMLElement;
  if (app.fill) { icon.style.setProperty('--f', app.fill); icon.style.setProperty('--i', app.ink!); }
  a.href = href(m);
  a.querySelector('.app-row__task')!.textContent = app.task;
  a.querySelector('.app-row__name')!.textContent = app.name;
  a.addEventListener('click', (e) => { if (files.length) { e.preventDefault(); void go(m); } else if (m.text) putText(m.slug, m.text); });
  li.addEventListener('pointermove', () => { if (at !== i) mark(i); });
  return li;
}

function show(title: string) {
  head.textContent = title;
  head.hidden = !title;
  list.replaceChildren(...matches.map(row));
  const open = matches.length > 0 || !!title;
  panel.hidden = !open;
  input.setAttribute('aria-expanded', String(open));
  mark(0);
}

async function go(m: Match) {
  if (files.length) {
    const [first, ...rest] = files;
    try { await putHandoff(first, first.name, 'hub', rest.map((f) => ({ blob: f, name: f.name }))); } catch { /* sin almacén: se abre vacía */ }
  } else if (m.text) putText(m.slug, m.text);
  location.href = href(m);
}

function ask() {
  files = [];
  const q = input.value, known = matchText(q), seen = new Set(known.map((m) => m.slug));
  matches = [...known, ...(known.length ? [] : search(q).map((slug) => ({ slug })))].filter((m) => bySlug.has(m.slug) && (seen.has(m.slug) || !known.length));
  show(!matches.length && q.trim() ? copy.noResults.replace('{q}', q.trim().slice(0, 40)) : '');
}

function take(given: File[]) {
  if (!given.length) return;
  files = given;
  input.value = '';
  matches = matchFiles(files).filter((s) => bySlug.has(s)).map((slug) => ({ slug }));
  show(files.length > 1 ? copy.withFiles.replace('{n}', String(files.length)) : copy.withFile.replace('{name}', files[0].name));
  input.focus({ preventScroll: true });
  form.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

const close = () => { files = []; matches = []; show(''); };

input.addEventListener('input', ask);
input.addEventListener('focus', () => { if (input.value.trim() && panel.hidden) ask(); });
form.addEventListener('submit', (e) => { e.preventDefault(); if (matches[at]) void go(matches[at]); });
input.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (!matches.length) return;
    e.preventDefault();
    mark((at + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length);
  } else if (e.key === 'Escape') { input.value = ''; close(); }
});
addEventListener('pointerdown', (e) => { if (!panel.hidden && !form.contains(e.target as Node)) close(); });

form.querySelector('[data-file]')!.addEventListener('click', () => picker.click());
picker.addEventListener('change', () => { take([...picker.files!]); picker.value = ''; });

// Se puede soltar, pegar o empezar a escribir en cualquier parte de la página.
let depth = 0;
const drag = (on: boolean) => form.toggleAttribute('data-drop', on);
const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
addEventListener('dragenter', (e) => { if (hasFiles(e)) { depth++; drag(true); } });
addEventListener('dragleave', (e) => { if (hasFiles(e) && --depth <= 0) { depth = 0; drag(false); } });
addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
addEventListener('drop', (e) => { depth = 0; drag(false); if (hasFiles(e)) { e.preventDefault(); take([...e.dataTransfer!.files]); } });
addEventListener('paste', (e) => {
  const given = [...(e.clipboardData?.files ?? [])];
  if (given.length) { e.preventDefault(); take(given); return; }
  if (document.activeElement === input) return;
  const text = e.clipboardData?.getData('text') ?? '';
  if (text.trim()) { e.preventDefault(); input.value = text.trim(); input.focus(); ask(); }
});
addEventListener('keydown', (e) => {
  const target = e.target as HTMLElement;
  if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !target.closest('input, textarea'))) { e.preventDefault(); input.focus(); input.select(); return; }
  if (e.key.length === 1 && /[\p{L}\p{N}#]/u.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey && (target === document.body || target.closest('.site-logo'))) input.focus();
});

// Lo escrito vuelve al regresar con el botón de atrás; el panel, no.
addEventListener('pageshow', (e) => { if (e.persisted) { input.value = ''; close(); } });
