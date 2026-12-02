import React from 'react';
import { Search } from 'lucide-react';
import { OPEN_TOOLS_EVENT } from '../shared/ToolNavigator';

const LABEL: Record<string, string> = {
  en: 'Search tools', es: 'Buscar herramientas', fr: 'Chercher un outil', de: 'Tools suchen', pt: 'Pesquisar ferramentas',
  ru: 'Поиск инструментов', hi: 'टूल खोजें', ja: 'ツールを検索', zh: '搜索工具',
};

/** Header button that opens the tool navigator (also Ctrl+K or "/"). */
export function ToolSearchButton({ lang }: { lang: string }) {
  const label = LABEL[lang?.toLowerCase()] || LABEL.en;
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_TOOLS_EVENT))}
      aria-label={`${label} (Ctrl+K)`}
      title={`${label} · Ctrl+K`}
      className="shrink-0 inline-flex items-center gap-2 h-10 md:h-11 min-w-10 md:min-w-11 px-2.5 md:px-3 rounded-xl border border-white/10 bg-white/5 text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
    >
      <Search className="w-4 h-4" aria-hidden="true" />
      <span className="hidden lg:inline text-sm font-semibold">{label}</span>
      <kbd className="hidden lg:inline text-[10px] font-mono text-slate-400 border border-white/10 rounded px-1.5 py-0.5">Ctrl K</kbd>
    </button>
  );
}
