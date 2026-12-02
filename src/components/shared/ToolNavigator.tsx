import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Grid2X2, Search, Star, X } from 'lucide-react';
import { leerVisitasPropias, registrarVisitaPropia } from '../../lib/toolVisits';

const copy: Record<string, string[]> = {
  en: ['Tools', 'Find your next tool', 'Search by name or task…', 'Favorites', 'All tools', 'No matching tools.', 'Close', 'Add to favorites', 'Remove from favorites', 'Opens in a new tab so your current work stays here.'],
  es: ['Herramientas', 'Encuentra tu próxima herramienta', 'Busca por nombre o tarea…', 'Favoritas', 'Todas', 'No hay herramientas que coincidan.', 'Cerrar', 'Añadir a favoritas', 'Quitar de favoritas', 'Se abren en otra pestaña para conservar tu trabajo actual.'],
  fr: ['Outils', 'Trouvez votre prochain outil', 'Rechercher un nom ou une tâche…', 'Favoris', 'Tous', 'Aucun outil correspondant.', 'Fermer', 'Ajouter aux favoris', 'Retirer des favoris', 'Ouverture dans un nouvel onglet pour conserver votre travail.'],
  de: ['Tools', 'Das nächste Werkzeug finden', 'Nach Name oder Aufgabe suchen…', 'Favoriten', 'Alle', 'Keine passenden Tools.', 'Schließen', 'Zu Favoriten hinzufügen', 'Aus Favoriten entfernen', 'Öffnet in einem neuen Tab, damit Ihre aktuelle Arbeit erhalten bleibt.'],
  pt: ['Ferramentas', 'Encontre a próxima ferramenta', 'Pesquise por nome ou tarefa…', 'Favoritas', 'Todas', 'Nenhuma ferramenta corresponde.', 'Fechar', 'Adicionar às favoritas', 'Remover das favoritas', 'Abrem noutra aba para manter o trabalho atual.'],
  ru: ['Инструменты', 'Найдите следующий инструмент', 'Поиск по названию или задаче…', 'Избранное', 'Все', 'Подходящих инструментов нет.', 'Закрыть', 'Добавить в избранное', 'Убрать из избранного', 'Открывается в новой вкладке, сохраняя текущую работу.'],
  hi: ['टूल', 'अगला टूल खोजें', 'नाम या काम से खोजें…', 'पसंदीदा', 'सभी', 'कोई मेल खाता टूल नहीं।', 'बंद करें', 'पसंदीदा में जोड़ें', 'पसंदीदा से हटाएँ', 'आपका मौजूदा काम बचाने के लिए नए टैब में खुलता है।'],
  ja: ['ツール', '次に使うツールを探す', '名前や作業内容で検索…', 'お気に入り', 'すべて', '一致するツールはありません。', '閉じる', 'お気に入りに追加', 'お気に入りから削除', '作業内容を残すため、新しいタブで開きます。'],
  zh: ['工具', '查找下一个工具', '按名称或任务搜索…', '收藏', '全部', '没有匹配的工具。', '关闭', '添加收藏', '取消收藏', '在新标签页打开，保留当前工作。'],
};
export interface NavigatorTool { slug: string; name: string; description: string; category?: string }
const normalize = (s: string) => s.toLocaleLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
const FAVORITES_KEY = 'olovetools_favorites';
/** Any button can open the navigator: window.dispatchEvent(new Event(OPEN_TOOLS_EVENT)). */
export const OPEN_TOOLS_EVENT = 'olt:open-tools';

export function ToolNavigator({ lang, tools, current, categories = {} }: { lang: string; tools: NavigatorTool[]; current: string; categories?: Record<string, string> }) {
  const t = copy[lang] || copy.en;
  const dialog = useRef<HTMLDialogElement>(null), search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(''), [favorites, setFavorites] = useState<string[]>([]);
  // 'all' | 'fav' | a category id
  const [filter, setFilter] = useState('all');
  const [visits, setVisits] = useState<Record<string, number>>({});
  const [active, setActive] = useState(0);
  const readFavorites = () => {
    try { const raw = JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]'); setFavorites(Array.isArray(raw) ? raw.filter(s => typeof s === 'string' && tools.some(t => t.slug === s)) : []); }
    catch { setFavorites([]); }
  };
  const open = () => {
    if (!dialog.current || dialog.current.open) return;
    readFavorites(); setVisits(leerVisitasPropias()); setQuery(''); setFilter('all'); setActive(0); dialog.current.showModal(); search.current?.focus();
  };
  useEffect(() => {
    // Counts this visit, so "the ones you use most" go first next time (and on the home page).
    if (current) registrarVisitaPropia(current);
    const typing = (el: EventTarget | null) => el instanceof HTMLElement && !!el.closest('input, textarea, select, [contenteditable="true"]');
    const shortcut = (event: KeyboardEvent) => {
      const k = event.key.toLowerCase();
      // Ctrl/Cmd+K (the usual one), Alt+K (kept: it was the first), and "/" when not typing.
      if ((k === 'k' && (event.ctrlKey || event.metaKey || event.altKey)) || (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !typing(event.target))) {
        event.preventDefault(); open();
      }
    };
    const onOpen = () => open();
    document.addEventListener('keydown', shortcut);
    window.addEventListener(OPEN_TOOLS_EVENT, onOpen);
    return () => { document.removeEventListener('keydown', shortcut); window.removeEventListener(OPEN_TOOLS_EVENT, onOpen); dialog.current?.close(); };
  }, []);
  const presentCategories = useMemo(() => Object.keys(categories).filter(c => tools.some(tool => tool.category === c)), [categories, tools]);
  const shown = useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    return tools.filter(tool => {
      if (filter === 'fav' && !favorites.includes(tool.slug)) return false;
      if (filter !== 'fav' && filter !== 'all' && tool.category !== filter) return false;
      const haystack = normalize(`${tool.name} ${tool.description} ${tool.slug}`);
      const tokens = haystack.split(/[^\p{L}\p{N}]+/u);
      // Inflections such as "comprimir imágenes" should also find "comprime
      // imágenes". Exact short terms (QR, PDF, CSS…) retain exact matching.
      return words.every(word => haystack.includes(word) || (word.length >= 6 && tokens.some(token => token.startsWith(word.slice(0, 6)))));
    }).sort((a, b) => Number(b.slug === current) - Number(a.slug === current) || Number(favorites.includes(b.slug)) - Number(favorites.includes(a.slug)) || (visits[b.slug] || 0) - (visits[a.slug] || 0) || a.name.localeCompare(b.name, lang));
  }, [query, tools, current, favorites, filter, visits]);
  const toggleFavorite = (slug: string) => {
    const next = favorites.includes(slug) ? favorites.filter(s => s !== slug) : [...favorites, slug];
    setFavorites(next);
    try { localStorage.setItem(FAVORITES_KEY, JSON.stringify(next)); } catch { /* Session favorites still work in private browsing. */ }
  };
  const chip = (on: boolean) => `ui-focus shrink-0 rounded-ui-sm px-3 min-h-9 text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${on ? 'bg-indigo-500/20 text-indigo-100 border-indigo-400/50' : 'text-ui-muted border-ui-border hover:text-ui-text'}`;
  const pick = (f: string) => { setFilter(f); setActive(0); };
  return <>
    <button type="button" onClick={open} aria-haspopup="dialog" aria-label={`${t[1]} · Ctrl+K`} title={`${t[1]} · Ctrl+K /`} className="group fixed left-3 sm:left-5 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-[110] flex items-center gap-2 rounded-2xl border border-indigo-300/25 bg-[#131329]/95 px-3 min-h-11 min-w-11 justify-center text-xs font-bold text-indigo-100 shadow-xl shadow-black/40 backdrop-blur-xl hover:bg-indigo-900 focus-visible:outline-2 focus-visible:outline-indigo-300"><Grid2X2 className="w-4 h-4" /><span className="hidden sm:group-hover:inline sm:group-focus-visible:inline">{t[0]}</span></button>
    <dialog ref={dialog} aria-labelledby="tool-navigator-title" onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }} className="m-auto w-[calc(100%_-_1.5rem)] max-w-2xl max-h-[85dvh] rounded-ui-xl border border-ui-border-strong bg-ui-surface p-0 text-ui-text shadow-ui-pop backdrop:bg-black/75 backdrop:backdrop-blur-sm">
      <div className="p-4 sm:p-6 border-b border-ui-border space-y-3">
        <div className="flex gap-3 justify-between items-center"><h2 id="tool-navigator-title" className="text-lg font-bold">{t[1]}</h2><button type="button" aria-label={t[6]} onClick={() => dialog.current?.close()} className="ui-focus w-11 h-11 flex items-center justify-center rounded-ui hover:bg-white/10 cursor-pointer"><X className="w-5 h-5" /></button></div>
        <label className="flex gap-3 items-center rounded-ui border border-ui-border-strong bg-ui-sunken px-3 focus-within:border-indigo-400/60"><Search className="w-4 h-4 shrink-0 text-indigo-300" /><input ref={search} type="search" aria-label={t[2]} value={query} onChange={e => { setQuery(e.target.value); setActive(0); }} placeholder={t[2]} className="w-full min-w-0 bg-transparent py-3 text-base sm:text-sm outline-none placeholder:text-ui-subtle" onKeyDown={e => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const next = Math.max(0, Math.min(shown.length - 1, active + (e.key === 'ArrowDown' ? 1 : -1))); setActive(next); dialog.current?.querySelectorAll<HTMLAnchorElement>('a[data-tool]')[next]?.scrollIntoView({ block: 'nearest' }); }
          if (e.key === 'Enter') { e.preventDefault(); dialog.current?.querySelectorAll<HTMLAnchorElement>('a[data-tool]')[Math.min(active, shown.length - 1)]?.click(); }
        }} /><kbd className="hidden sm:inline text-[10px] font-mono text-ui-subtle border border-ui-border rounded px-1.5 py-0.5">Esc</kbd></label>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1">
          <button type="button" onClick={() => pick('all')} aria-pressed={filter === 'all'} className={chip(filter === 'all')}>{t[4]}</button>
          <button type="button" onClick={() => pick('fav')} aria-pressed={filter === 'fav'} className={chip(filter === 'fav')}>★ {t[3]} · {favorites.length}</button>
          {presentCategories.map(c => <button key={c} type="button" onClick={() => pick(c)} aria-pressed={filter === c} className={chip(filter === c)}>{categories[c]}</button>)}
        </div>
        <p className="text-[11px] text-ui-subtle">{t[9]}</p>
      </div>
      <ul className="overflow-y-auto max-h-[50dvh] p-2" aria-label={t[0]}>{shown.map((tool, i) => <li key={tool.slug} className={`flex gap-2 rounded-ui-lg items-center ${i === active ? 'bg-indigo-500/10' : ''}`}>
        <a data-tool href={`/${lang}/${tool.slug}/`} aria-current={tool.slug === current ? 'page' : undefined} target="_blank" rel="noopener noreferrer" className="ui-focus min-w-0 flex-1 px-4 py-3 rounded-ui-lg"><span className="block text-sm font-bold text-ui-text">{tool.name}</span><span className="block text-xs text-ui-muted leading-relaxed mt-1">{tool.description}</span></a>
        <button type="button" aria-label={`${favorites.includes(tool.slug) ? t[8] : t[7]}: ${tool.name}`} aria-pressed={favorites.includes(tool.slug)} onClick={() => toggleFavorite(tool.slug)} className="ui-focus shrink-0 w-11 h-11 flex items-center justify-center mr-1 text-indigo-300 hover:bg-white/5 rounded-ui cursor-pointer"><Star className={`w-4 h-4 ${favorites.includes(tool.slug) ? 'fill-indigo-300' : ''}`} /></button>
      </li>)}</ul>
      {!shown.length && <p role="status" className="p-6 text-center text-sm text-ui-muted">{t[5]}</p>}
    </dialog>
  </>;
}
