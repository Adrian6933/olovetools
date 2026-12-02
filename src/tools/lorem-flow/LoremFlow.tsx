import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUp, Check, Copy, Dices, Download, RotateCcw } from 'lucide-react';

import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { LegalModal } from './components/LegalModal';
import {
  IconExact,
  IconFormats,
  IconOffline,
  IconRtl,
  IconScripts,
  IconSeed,
  StepAmount,
  StepFormat,
  StepScript,
  StepSeed,
} from './components/Illustrations';
import { AdBanner } from '../../components/shared/AdBanner';
import { legalTranslations } from '../../locales/legal';
import { countWords, generateWithBlocks, randomSeed, type Block } from './lib/generate';
import { metaFor } from './lib/corpora';
import { DEFAULTS, FORMATS, MAX_COUNT, SCRIPTS, UNITS, type Format, type Options, type Script, type Unit } from './types';

interface LoremFlowProps {
  lang: string;
  dictionary: any;
}

const SCRIPT_LABEL: Record<Script, string> = {
  latin: 'Lorem ipsum',
  spanish: 'Español',
  japanese: '日本語',
  chinese: '中文',
  russian: 'Русский',
  hindi: 'हिन्दी',
  greek: 'Ελληνικά',
  arabic: 'العربية',
  emojiless: '',
};

const SCRIPT_LANG: Partial<Record<Script, string>> = {
  latin: 'la',
  spanish: 'es',
  japanese: 'ja',
  chinese: 'zh',
  russian: 'ru',
  hindi: 'hi',
  greek: 'el',
  arabic: 'ar',
};

const FORMAT_EXT: Record<Format, string> = { text: 'txt', html: 'html', markdown: 'md' };
const FORMAT_MIME: Record<Format, string> = {
  text: 'text/plain;charset=utf-8',
  html: 'text/html;charset=utf-8',
  markdown: 'text/markdown;charset=utf-8',
};

/** The sizes people ask for most, one click each. */
const PRESETS: { id: string; unit: Unit; count: number; fallback: string }[] = [
  { id: 'p1', unit: 'paragraphs', count: 1, fallback: '1 paragraph' },
  { id: 'p3', unit: 'paragraphs', count: 3, fallback: '3 paragraphs' },
  { id: 'p5', unit: 'paragraphs', count: 5, fallback: '5 paragraphs' },
  { id: 'w50', unit: 'words', count: 50, fallback: '50 words' },
  { id: 'w100', unit: 'words', count: 100, fallback: '100 words' },
  { id: 'c280', unit: 'characters', count: 280, fallback: '280 characters' },
];

/** The passage everyone means by "Lorem ipsum". Public domain. */
const STANDARD_PASSAGE =
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.';

const STORAGE_KEY = 'loremflow_options_v1';

/** Reads saved options, keeping only values that are still valid. */
function loadSaved(): Options | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    const unit: Unit = UNITS.includes(s.unit) ? s.unit : DEFAULTS.unit;
    const count = Number.isFinite(s.count) ? Math.max(1, Math.min(MAX_COUNT[unit], Math.floor(s.count))) : DEFAULTS.count;
    return {
      unit,
      count,
      script: SCRIPTS.includes(s.script) ? s.script : DEFAULTS.script,
      format: FORMATS.includes(s.format) ? s.format : DEFAULTS.format,
      startClassic: typeof s.startClassic === 'boolean' ? s.startClassic : DEFAULTS.startClassic,
      richStructure: typeof s.richStructure === 'boolean' ? s.richStructure : DEFAULTS.richStructure,
      seed: typeof s.seed === 'string' ? s.seed.slice(0, 64) : '',
    };
  } catch {
    return null;
  }
}

function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  // Old Safari and non-secure contexts: the textarea trick still works there.
  return new Promise((resolve, reject) => {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    ok ? resolve() : reject(new Error('copy failed'));
  });
}

const chip = (active: boolean) =>
  `px-3 py-2 min-h-[40px] rounded-xl text-xs font-bold transition-colors cursor-pointer border focus-visible:outline-2 focus-visible:outline-violet-400 ${
    active
      ? 'bg-violet-500/20 text-violet-100 border-violet-500/50'
      : 'bg-slate-950/60 text-slate-400 border-white/5 hover:text-white hover:border-white/15'
  }`;

const segment = (active: boolean) =>
  `px-3 py-2 min-h-[36px] rounded-lg text-xs font-bold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-violet-400 ${
    active ? 'bg-violet-500/25 text-violet-100' : 'text-slate-400 hover:text-white'
  }`;

const label = 'block text-[10px] font-black uppercase tracking-widest text-violet-300/80';

function Preview({ blocks, script }: { blocks: Block[]; script: Script }) {
  const meta = metaFor(script);
  return (
    <div
      dir={meta.rtl ? 'rtl' : 'ltr'}
      lang={SCRIPT_LANG[script]}
      className="h-64 md:h-80 overflow-y-auto px-5 py-4 rounded-2xl bg-white text-slate-800 text-[15px] leading-relaxed space-y-3"
    >
      {blocks.map((b, i) =>
        b.kind === 'h2' ? (
          <h2 key={i} className="text-xl font-bold text-slate-900">{b.text}</h2>
        ) : b.kind === 'h3' ? (
          <h3 key={i} className="text-lg font-bold text-slate-900">{b.text}</h3>
        ) : b.kind === 'ul' ? (
          <ul key={i} className="list-disc ps-6 space-y-1">
            {(b.items || []).map((it, k) => <li key={k}>{it}</li>)}
          </ul>
        ) : (
          <p key={i}>{b.text}</p>
        ),
      )}
    </div>
  );
}

export default function LoremFlow({ lang, dictionary }: LoremFlowProps) {
  const t = dictionary || {};

  const [opts, setOpts] = useState<Options>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [result, setResult] = useState<{ text: string; blocks: Block[] }>({ text: '', blocks: [] });
  const [countInput, setCountInput] = useState(String(DEFAULTS.count));
  const [view, setView] = useState<'code' | 'preview'>('code');
  const [copied, setCopied] = useState<'main' | 'standard' | null>(null);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | 'cookies' | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const text = result.text;

  // Saved options come back after mount: reading localStorage during render
  // would make the server HTML and the first client render disagree.
  useEffect(() => {
    const saved = loadSaved();
    if (saved) {
      setOpts(saved);
      setCountInput(String(saved.count));
    }
    setLoaded(true);
  }, []);

  // The text follows the options live: no "Generate" step between a change
  // and seeing what it does. Random, so it only ever runs in the browser.
  useEffect(() => {
    if (!loaded) return;
    setResult(generateWithBlocks(opts));
    setCopied(null);
  }, [opts, nonce, loaded]);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(opts));
    } catch {
      /* private mode: settings just are not remembered */
    }
  }, [opts, loaded]);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 700);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(null), 1800);
    return () => clearTimeout(id);
  }, [copied]);

  const set = useCallback(<K extends keyof Options>(key: K, value: Options[K]) => {
    setOpts(prev => ({ ...prev, [key]: value }));
  }, []);

  const newText = useCallback(() => {
    // With a seed the same text would come back, so a new text means a new seed.
    setOpts(prev => (prev.seed.trim() ? { ...prev, seed: randomSeed() } : prev));
    setNonce(n => n + 1);
  }, []);

  // Ctrl/Cmd + Enter anywhere on the page: a new text.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        newText();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [newText]);

  const meta = metaFor(opts.script);

  const stats = useMemo(() => {
    if (!text) return { words: 0, characters: 0, paragraphs: 0 };
    const plain = text.replace(/<[^>]+>/g, '');
    return {
      words: countWords(text, opts.script),
      characters: [...plain].length,
      paragraphs: result.blocks.filter(b => b.kind === 'p').length,
    };
  }, [text, opts.script, result.blocks]);

  const handleCopy = useCallback(() => {
    if (!text) return;
    copyText(text).then(() => setCopied('main')).catch(() => {});
  }, [text]);

  const handleCopyStandard = useCallback(() => {
    copyText(STANDARD_PASSAGE).then(() => setCopied('standard')).catch(() => {});
  }, []);

  const handleDownload = useCallback(() => {
    if (!text) return;
    const blob = new Blob([text], { type: FORMAT_MIME[opts.format] });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lorem-${opts.script}-${opts.count}-${opts.unit}.${FORMAT_EXT[opts.format]}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Revoked on a timer: Safari cancels an in-flight download if the URL goes
    // away in the same tick.
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, [text, opts.format, opts.script, opts.count, opts.unit]);

  const handleReset = useCallback(() => {
    setOpts(DEFAULTS);
    setCountInput(String(DEFAULTS.count));
    setView('code');
    setNonce(n => n + 1);
  }, []);

  const applyPreset = (unit: Unit, count: number) => {
    setOpts(prev => ({ ...prev, unit, count }));
    setCountInput(String(count));
  };

  const changeUnit = (unit: Unit) => {
    const count = Math.min(opts.count, MAX_COUNT[unit]);
    setOpts(prev => ({ ...prev, unit, count }));
    setCountInput(String(count));
  };

  const changeCount = (raw: string) => {
    setCountInput(raw);
    const n = Math.floor(Number(raw));
    if (raw.trim() && Number.isFinite(n) && n >= 1) set('count', Math.min(MAX_COUNT[opts.unit], n));
  };

  const unitLabel = (u: Unit) =>
    u === 'paragraphs'
      ? t.unit_paragraphs || 'Paragraphs'
      : u === 'sentences'
      ? t.unit_sentences || 'Sentences'
      : u === 'words'
      ? t.unit_words || 'Words'
      : t.unit_characters || 'Characters';

  const formatLabel = (f: Format) =>
    f === 'text' ? t.format_text || 'Plain text' : f === 'html' ? 'HTML' : 'Markdown';

  const presetLabels = t.presets || {};
  const showPreview = opts.format !== 'text' && view === 'preview';

  const steps = [
    { art: StepScript, artProps: {}, title: t.step1Title || 'Pick the script', text: t.step1Text },
    { art: StepAmount, artProps: {}, title: t.step2Title || 'Say how much', text: t.step2Text },
    { art: StepSeed, artProps: { semilla: t.artSameSeed, texto: t.artSameText }, title: t.step3Title || 'Lock it with a seed', text: t.step3Text },
    { art: StepFormat, artProps: {}, title: t.step4Title || 'Take it as you need it', text: t.step4Text },
  ];

  const features = [
    { icon: IconScripts, title: t.feat1Title, text: t.feat1Text },
    { icon: IconRtl, title: t.feat2Title, text: t.feat2Text },
    { icon: IconSeed, title: t.feat3Title, text: t.feat3Text },
    { icon: IconExact, title: t.feat4Title, text: t.feat4Text },
    { icon: IconFormats, title: t.feat5Title, text: t.feat5Text },
    { icon: IconOffline, title: t.feat6Title, text: t.feat6Text },
  ];

  const faq: { question: string; answer: string }[] = Array.isArray(t.faq) ? t.faq : [];

  /** Reset from the tool name in the header: defaults and a fresh text. */
  const handleSoftReset = () => handleReset();

  return (
    <div className="min-h-screen flex flex-col bg-[#0a0408] text-slate-200 font-sans relative overflow-x-hidden pt-16 md:pt-20">
      <Header
        onReset={handleSoftReset}
        currentLang={lang}
        onLanguageChange={l => (window.location.href = `/${l.toLowerCase()}/lorem-flow`)}
        t={t}
      />

      <main className="flex-grow w-full max-w-6xl mx-auto min-[1400px]:max-w-[min(72rem,calc(100vw-440px))] px-4 md:px-8 pt-6 md:pt-10 pb-8 relative z-10 flex flex-col gap-12 md:gap-20">
        {/* Generator ------------------------------------------------------ */}
        <section className="space-y-5" aria-labelledby="lorem-h1">
          <div className="space-y-2 max-w-3xl">
            <h1 id="lorem-h1" className="text-[1.75rem] leading-tight sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white text-balance">
              {t.seoHeroTitle || 'Lorem Ipsum Generator'}
            </h1>
            <p className="text-slate-400 text-sm md:text-base leading-relaxed text-pretty">{t.seoHeroText}</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_19rem] gap-4 lg:gap-6 items-start">
            {/* Output --------------------------------------------------- */}
            <div className="bg-slate-900/50 border border-white/[0.07] rounded-3xl p-4 md:p-5 space-y-4 shadow-2xl shadow-black/30">
              <div className="space-y-2">
                <span className={label}>{t.presetsLabel || 'Quick sizes'}</span>
                <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 [scrollbar-width:none]">
                  {PRESETS.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p.unit, p.count)}
                      aria-pressed={opts.unit === p.unit && opts.count === p.count}
                      className={`${chip(opts.unit === p.unit && opts.count === p.count)} shrink-0 whitespace-nowrap`}
                    >
                      {presetLabels[p.id] || p.fallback}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={!text}
                  className={`flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl text-sm font-black transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300 ${
                    copied === 'main'
                      ? 'bg-emerald-500 text-white'
                      : 'bg-violet-600 text-white hover:bg-violet-500 shadow-lg shadow-violet-500/25'
                  }`}
                >
                  {copied === 'main' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span aria-live="polite">{copied === 'main' ? t.message_copied || 'Copied!' : t.button_copy || 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={newText}
                  title={t.shortcutHint || 'Ctrl + Enter'}
                  className="flex items-center gap-2 px-4 min-h-[44px] rounded-xl border border-white/10 bg-white/5 text-slate-200 hover:text-white hover:border-violet-500/40 text-sm font-bold transition-colors cursor-pointer"
                >
                  <Dices className="w-4 h-4" />
                  {t.newText || 'New text'}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={!text}
                  className="flex items-center gap-2 px-4 min-h-[44px] rounded-xl border border-white/10 bg-white/5 text-slate-300 hover:text-white hover:border-violet-500/40 text-sm font-bold transition-colors cursor-pointer disabled:opacity-40"
                >
                  <Download className="w-4 h-4" />
                  .{FORMAT_EXT[opts.format]}
                </button>
                <span className="ml-auto text-[11px] font-mono text-slate-400 tabular-nums">
                  {(t.statsLine || '{w} words · {c} characters · {p} paragraphs')
                    .replace('{w}', String(stats.words))
                    .replace('{c}', String(stats.characters))
                    .replace('{p}', String(stats.paragraphs))}
                </span>
              </div>

              {opts.format !== 'text' && (
                <div role="tablist" className="inline-flex rounded-xl bg-slate-950/60 border border-white/5 p-1">
                  <button type="button" role="tab" aria-selected={view === 'code'} onClick={() => setView('code')} className={segment(view === 'code')}>
                    {opts.format === 'html' ? 'HTML' : 'Markdown'}
                  </button>
                  <button type="button" role="tab" aria-selected={view === 'preview'} onClick={() => setView('preview')} className={segment(view === 'preview')}>
                    {t.viewPreview || 'Preview'}
                  </button>
                </div>
              )}

              {showPreview ? (
                <Preview blocks={result.blocks} script={opts.script} />
              ) : (
                // dir on the box itself: an RTL script laid out left-to-right is
                // exactly the bug this tool is meant to expose, not reproduce.
                <textarea
                  readOnly
                  value={text}
                  dir={meta.rtl && opts.format === 'text' ? 'rtl' : 'ltr'}
                  lang={SCRIPT_LANG[opts.script]}
                  aria-label={t.label_output || 'Generated text'}
                  onFocus={e => e.currentTarget.select()}
                  className={`block w-full h-64 md:h-80 px-4 py-3 rounded-2xl bg-slate-950/60 border border-white/5 focus:border-violet-500/50 text-[15px] text-slate-200 outline-none transition-colors resize-y leading-relaxed ${
                    opts.format === 'text' ? '' : 'font-mono text-xs'
                  }`}
                />
              )}
              <p className="hidden md:block text-[11px] text-slate-400">{t.shortcutHint || 'Ctrl + Enter: new text'}</p>
            </div>

            {/* Options -------------------------------------------------- */}
            <div className="bg-slate-900/40 border border-white/[0.07] rounded-3xl p-4 md:p-5 space-y-5">
              <div className="space-y-2">
                <span className={label}>{t.label_script || 'Script'}</span>
                <div className="flex flex-wrap gap-1.5">
                  {SCRIPTS.map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => set('script', s)}
                      aria-pressed={opts.script === s}
                      lang={SCRIPT_LANG[s]}
                      className={chip(opts.script === s)}
                    >
                      {SCRIPT_LABEL[s]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className={label}>{t.label_unit_type || 'Unit'}</span>
                <div className="flex items-stretch gap-2">
                  <div className="grid grid-cols-2 flex-1 rounded-xl bg-slate-950/60 border border-white/5 p-1 gap-0.5">
                    {UNITS.map(u => (
                      <button key={u} type="button" onClick={() => changeUnit(u)} aria-pressed={opts.unit === u} className={segment(opts.unit === u)}>
                        {unitLabel(u)}
                      </button>
                    ))}
                  </div>
                  <label className="w-20 shrink-0">
                    <span className="sr-only">{t.label_count || 'Count'}</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={MAX_COUNT[opts.unit]}
                      value={countInput}
                      onChange={e => changeCount(e.target.value)}
                      onBlur={() => setCountInput(String(opts.count))}
                      className="w-full h-full px-2 rounded-xl bg-slate-950/70 border border-white/10 focus:border-violet-500/60 font-mono text-base text-center text-white outline-none transition-colors"
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <span className={label}>{t.label_format || 'Format'}</span>
                <div className="grid grid-cols-3 rounded-xl bg-slate-950/60 border border-white/5 p-1 gap-0.5">
                  {FORMATS.map(f => (
                    <button key={f} type="button" onClick={() => set('format', f)} aria-pressed={opts.format === f} className={segment(opts.format === f)}>
                      {formatLabel(f)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                {opts.script === 'latin' && (
                  <label className="flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer min-h-[32px]">
                    <input
                      type="checkbox"
                      checked={opts.startClassic}
                      onChange={e => set('startClassic', e.target.checked)}
                      className="w-4 h-4 accent-violet-500 cursor-pointer"
                    />
                    {t.label_start_lorem || 'Start with "Lorem ipsum"'}
                  </label>
                )}
                <label className="flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer min-h-[32px]">
                  <input
                    type="checkbox"
                    checked={opts.richStructure}
                    onChange={e => set('richStructure', e.target.checked)}
                    className="w-4 h-4 accent-violet-500 cursor-pointer"
                  />
                  {t.label_rich || 'Add headings and lists'}
                </label>
              </div>

              <label className="block space-y-2">
                <span className={label}>{t.label_seed || 'Seed (optional)'}</span>
                <span className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={opts.seed}
                    maxLength={64}
                    onChange={e => set('seed', e.target.value)}
                    placeholder={t.seedPlaceholder || 'empty = new every time'}
                    spellCheck={false}
                    className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 focus:border-violet-500/60 font-mono text-base md:text-sm text-white outline-none transition-colors placeholder-slate-600"
                  />
                  <button
                    type="button"
                    onClick={() => set('seed', randomSeed())}
                    title={t.newSeed || 'New seed'}
                    aria-label={t.newSeed || 'New seed'}
                    className="w-11 h-11 flex items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-400 hover:text-violet-300 hover:border-violet-500/40 transition-colors cursor-pointer shrink-0"
                  >
                    <Dices className="w-4 h-4" />
                  </button>
                </span>
              </label>

              <button
                type="button"
                onClick={handleReset}
                className="flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.button_reset || 'Reset'}
              </button>
            </div>
          </div>
        </section>

        {/* One manual ad, after the tool and never above it. */}
        <AdBanner id="adsense-lorem-flow-top" />

        {/* What is Lorem ipsum ---------------------------------------------- */}
        {t.whatTitle && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 items-start">
            <div className="space-y-4">
              <h2 className="text-2xl md:text-3xl font-black tracking-tight text-white">{t.whatTitle}</h2>
              <p className="text-sm md:text-base text-slate-400 leading-relaxed">{t.whatText1}</p>
              <p className="text-sm md:text-base text-slate-400 leading-relaxed">{t.whatText2}</p>
            </div>
            <figure className="glass-card rounded-2xl p-5 space-y-4">
              <figcaption className={label}>{t.whatQuoteLabel || 'The standard Lorem ipsum passage'}</figcaption>
              <blockquote lang="la" className="text-sm text-slate-300 leading-relaxed italic">
                {STANDARD_PASSAGE}
              </blockquote>
              <button
                type="button"
                onClick={handleCopyStandard}
                className={`flex items-center gap-2 px-4 min-h-[40px] rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                  copied === 'standard'
                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:text-white hover:border-violet-500/40'
                }`}
              >
                {copied === 'standard' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied === 'standard' ? t.message_copied || 'Copied!' : t.copyStandard || 'Copy this paragraph'}
              </button>
            </figure>
          </section>
        )}

        {/* How it works ---------------------------------------------------- */}
        <section id="how-it-works" className="space-y-8 scroll-mt-28">
          <h2 className="text-2xl md:text-3xl font-black tracking-tight text-white text-center">
            {t.howTitle || 'How it works'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {steps.map((s, i) => (
              <div key={i} className="glass-card rounded-2xl p-4 space-y-3">
                <s.art {...s.artProps} />
                <div className="space-y-1.5">
                  <h3 className="text-sm font-black text-white flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-violet-500/15 text-violet-300 text-[11px] font-black flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    {s.title}
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{s.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Features -------------------------------------------------------- */}
        <section className="space-y-8">
          <h2 className="text-2xl md:text-3xl font-black tracking-tight text-white text-center">
            {t.featuresTitle || 'What it actually does'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((f, i) => (
              <div key={i} className="glass-card rounded-2xl p-5 space-y-3">
                <div className="w-10 h-10">
                  <f.icon />
                </div>
                <h3 className="text-sm font-black text-white">{f.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{f.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ ------------------------------------------------------------- */}
        {faq.length > 0 && (
          <section className="space-y-6">
            <h2 className="text-2xl md:text-3xl font-black tracking-tight text-white text-center">
              {t.faqTitle || 'Frequently Asked Questions'}
            </h2>
            <div className="space-y-3 max-w-3xl mx-auto w-full">
              {faq.map((item, i) => (
                <details key={i} className="group glass-card rounded-2xl overflow-hidden">
                  <summary className="flex items-center justify-between gap-4 px-5 py-4 cursor-pointer list-none text-sm font-bold text-white hover:text-violet-300 transition-colors">
                    <span>{item.question}</span>
                    <span className="text-violet-400 text-lg leading-none shrink-0 transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="px-5 pb-5 text-sm text-slate-400 leading-relaxed">{item.answer}</p>
                </details>
              ))}
            </div>
          </section>
        )}
      </main>

      <Footer lang={lang} t={t} onOpenModal={m => setLegalModal(m)} />

      {showScrollTop && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label={t.scrollTop || 'Back to top'}
          className="fixed bottom-6 right-6 z-[190] w-11 h-11 rounded-full bg-violet-500 text-white flex items-center justify-center shadow-lg shadow-violet-500/30 hover:bg-violet-400 transition-colors cursor-pointer"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}

      <LegalModal
        isOpen={legalModal === 'privacy'}
        onClose={() => setLegalModal(null)}
        title={legalTranslations[lang]?.privacy.title || 'Privacy Policy'}
        content={legalTranslations[lang]?.privacy.content}
        t={t}
      />
      <LegalModal
        isOpen={legalModal === 'terms'}
        onClose={() => setLegalModal(null)}
        title={legalTranslations[lang]?.terms.title || 'Terms of Service'}
        content={legalTranslations[lang]?.terms.content}
        t={t}
      />
      <LegalModal
        isOpen={legalModal === 'cookies'}
        onClose={() => setLegalModal(null)}
        title={legalTranslations[lang]?.cookies.title || 'Cookie Policy'}
        content={legalTranslations[lang]?.cookies.content}
        t={t}
      />
    </div>
  );
}
