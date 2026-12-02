import React, { useState, useRef, useEffect } from 'react';
import { LANGUAGES } from '../../../constants';
import { ChevronDown } from 'lucide-react';

interface LanguageSwitcherProps {
  currentLang: string;
  onLanguageChange: (lang: string) => void;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({ currentLang, onLanguageChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const activeLang = LANGUAGES.find(l => l.code === currentLang) || LANGUAGES[0];

  return (
    <div className="relative flex justify-end" ref={dropdownRef}>
      <button onClick={() => setIsOpen(!isOpen)} aria-label={`${activeLang.code.toUpperCase()} – ${activeLang.name}`} aria-expanded={isOpen} className="flex items-center justify-center gap-1 h-10 md:h-12 px-3 md:w-12 md:px-0 rounded-full border border-gray-700 bg-gray-900/50 hover:bg-gray-800 transition-colors text-xs md:text-sm font-black text-gray-300 uppercase cursor-pointer shadow-lg outline-none">
        <span>{activeLang.code}</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform md:hidden ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-48 bg-[#0a0408] border border-violet-950 rounded-lg shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="py-1">
            {LANGUAGES.map((lang) => (
              <button key={lang.code} onClick={() => { onLanguageChange(lang.code); setIsOpen(false); }} className={`w-full flex items-center px-4 py-3 text-sm hover:bg-violet-950/30 transition-colors cursor-pointer text-left ${currentLang === lang.code ? 'bg-violet-950/60 text-white' : 'text-gray-300'}`}>
                <span className={`font-bold mr-3 w-6 uppercase text-violet-400`}>{lang.code}</span>
                <span>{lang.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
