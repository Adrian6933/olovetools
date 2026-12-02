import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUp, Dices, Download, RotateCcw } from 'lucide-react';
import {
  ACCENTS,
  Button,
  Card,
  Chip,
  CopyButton,
  FaqBlock,
  FeatureGrid,
  FieldLabel,
  HowToSteps,
  SectionTitle,
  Segmented,
  ToolHeading,
  accentVars,
  copyText,
  downloadBlob,
} from '../../components/ui';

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

  const handleDownload = useCallback(() => {
    if (!text) return;
    downloadBlob(text, `lorem-${opts.script}-${opts.count}-${opts.unit}.${FORMAT_EXT[opts.format]}`, FORMAT_MIME[opts.format]);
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
    <div
      className="min-h-screen flex flex-col bg-ui-bg text-ui-text font-sans relative overflow-x-hidden pt-16 md:pt-20"
      style={accentVars(ACCENTS.violet)}
    >
      <Header
        onReset={handleSoftReset}
        currentLang={lang}
        onLanguageChange={l => (window.location.href = `/${l.toLowerCase()}/lorem-flow`)}
        t={t}
      />

      <main className="flex-grow w-full max-w-6xl mx-auto min-[1400px]:max-w-[min(72rem,calc(100vw-440px))] px-4 md:px-8 pt-6 md:pt-10 pb-8 relative z-10 flex flex-col gap-12 md:gap-20">
        {/* Generator ------------------------------------------------------ */}
        <section className="space-y-5" aria-labelledby="lorem-h1">
          <ToolHeading id="lorem-h1" title={t.seoHeroTitle || 'Lorem Ipsum Generator'} lead={t.seoHeroText} />

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_19rem] gap-4 lg:gap-6 items-start">
            {/* Output --------------------------------------------------- */}
            <Card className="space-y-4">
              <div className="space-y-2">
                <FieldLabel>{t.presetsLabel || 'Quick sizes'}</FieldLabel>
                <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 [scrollbar-width:none]">
                  {PRESETS.map(p => (
                    <Chip
                      key={p.id}
                      onClick={() => applyPreset(p.unit, p.count)}
                      active={opts.unit === p.unit && opts.count === p.count}
                      className="shrink-0"
                    >
                      {presetLabels[p.id] || p.fallback}
                    </Chip>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <CopyButton
                  text={text}
                  disabled={!text}
                  label={t.button_copy || 'Copy'}
                  copiedLabel={t.message_copied || 'Copied!'}
                  className="font-black"
                />
                <Button onClick={newText} title={t.shortcutHint || 'Ctrl + Enter'} icon={<Dices />}>
                  {t.newText || 'New text'}
                </Button>
                <Button onClick={handleDownload} disabled={!text} icon={<Download />}>
                  .{FORMAT_EXT[opts.format]}
                </Button>
                <span className="ms-auto text-[11px] font-mono text-ui-muted tabular-nums">
                  {(t.statsLine || '{w} words · {c} characters · {p} paragraphs')
                    .replace('{w}', String(stats.words))
                    .replace('{c}', String(stats.characters))
                    .replace('{p}', String(stats.paragraphs))}
                </span>
              </div>

              {opts.format !== 'text' && (
                <Segmented
                  role="tabs"
                  label={t.viewPreview || 'Preview'}
                  value={view}
                  onChange={setView}
                  options={[
                    { value: 'code', label: opts.format === 'html' ? 'HTML' : 'Markdown' },
                    { value: 'preview', label: t.viewPreview || 'Preview' },
                  ]}
                />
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
                  className={`block w-full h-64 md:h-80 px-4 py-3 rounded-ui-lg bg-ui-sunken border border-ui-border focus:border-acc/60 text-[15px] text-ui-text outline-none transition-colors resize-y leading-relaxed ${
                    opts.format === 'text' ? '' : 'font-mono text-xs'
                  }`}
                />
              )}
              <p className="hidden md:block text-[11px] text-ui-subtle">{t.shortcutHint || 'Ctrl + Enter: new text'}</p>
            </Card>

            {/* Options -------------------------------------------------- */}
            <Card className="space-y-5">
              <div className="space-y-2">
                <FieldLabel>{t.label_script || 'Script'}</FieldLabel>
                <div className="flex flex-wrap gap-1.5">
                  {SCRIPTS.map(s => (
                    <Chip key={s} onClick={() => set('script', s)} active={opts.script === s} lang={SCRIPT_LANG[s]}>
                      {SCRIPT_LABEL[s]}
                    </Chip>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <FieldLabel>{t.label_unit_type || 'Unit'}</FieldLabel>
                <div className="flex items-stretch gap-2">
                  <Segmented
                    fill
                    columns={2}
                    className="flex-1"
                    label={t.label_unit_type || 'Unit'}
                    value={opts.unit}
                    onChange={changeUnit}
                    options={UNITS.map(u => ({ value: u, label: unitLabel(u) }))}
                  />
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
                      className="w-full h-full px-2 rounded-ui bg-ui-sunken border border-ui-border-strong focus:border-acc/70 font-mono text-base text-center text-ui-text outline-none transition-colors"
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <FieldLabel>{t.label_format || 'Format'}</FieldLabel>
                <Segmented
                  fill
                  label={t.label_format || 'Format'}
                  value={opts.format}
                  onChange={f => set('format', f)}
                  options={FORMATS.map(f => ({ value: f, label: formatLabel(f) }))}
                />
              </div>

              <div className="space-y-3">
                {opts.script === 'latin' && (
                  <label className="flex items-center gap-2.5 text-sm text-ui-muted hover:text-ui-text cursor-pointer min-h-[32px]">
                    <input
                      type="checkbox"
                      checked={opts.startClassic}
                      onChange={e => set('startClassic', e.target.checked)}
                      className="w-4 h-4 accent-violet-500 cursor-pointer"
                    />
                    {t.label_start_lorem || 'Start with "Lorem ipsum"'}
                  </label>
                )}
                <label className="flex items-center gap-2.5 text-sm text-ui-muted hover:text-ui-text cursor-pointer min-h-[32px]">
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
                <FieldLabel>{t.label_seed || 'Seed (optional)'}</FieldLabel>
                <span className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={opts.seed}
                    maxLength={64}
                    onChange={e => set('seed', e.target.value)}
                    placeholder={t.seedPlaceholder || 'empty = new every time'}
                    spellCheck={false}
                    className="flex-1 min-w-0 px-3 py-2.5 rounded-ui bg-ui-sunken border border-ui-border-strong focus:border-acc/70 font-mono text-base md:text-sm text-ui-text outline-none transition-colors placeholder:text-ui-subtle"
                  />
                  <Button
                    size="icon"
                    onClick={() => set('seed', randomSeed())}
                    title={t.newSeed || 'New seed'}
                    aria-label={t.newSeed || 'New seed'}
                    icon={<Dices />}
                  />
                </span>
              </label>

              <Button variant="ghost" size="sm" onClick={handleReset} icon={<RotateCcw />} className="-ms-2">
                {t.button_reset || 'Reset'}
              </Button>
            </Card>
          </div>
        </section>

        {/* One manual ad, after the tool and never above it. */}
        <AdBanner id="adsense-lorem-flow-top" />

        {/* What is Lorem ipsum ---------------------------------------------- */}
        {t.whatTitle && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 items-start">
            <div className="space-y-4">
              <SectionTitle align="start">{t.whatTitle}</SectionTitle>
              <p className="text-sm md:text-base text-ui-muted leading-relaxed">{t.whatText1}</p>
              <p className="text-sm md:text-base text-ui-muted leading-relaxed">{t.whatText2}</p>
            </div>
            <Card as="figure" className="space-y-4">
              <figcaption>
                <FieldLabel>{t.whatQuoteLabel || 'The standard Lorem ipsum passage'}</FieldLabel>
              </figcaption>
              <blockquote lang="la" className="text-sm text-ui-muted leading-relaxed italic">
                {STANDARD_PASSAGE}
              </blockquote>
              <CopyButton
                text={STANDARD_PASSAGE}
                variant="secondary"
                size="sm"
                label={t.copyStandard || 'Copy this paragraph'}
                copiedLabel={t.message_copied || 'Copied!'}
              />
            </Card>
          </section>
        )}

        <HowToSteps
          title={t.howTitle || 'How it works'}
          steps={steps.map(s => ({ title: s.title, text: s.text, art: <s.art {...s.artProps} /> }))}
        />

        <FeatureGrid
          title={t.featuresTitle || 'What it actually does'}
          items={features.map(f => ({ title: f.title, text: f.text, icon: <f.icon /> }))}
        />

        <FaqBlock title={t.faqTitle || 'Frequently Asked Questions'} items={faq} />
      </main>

      <Footer lang={lang} t={t} onOpenModal={m => setLegalModal(m)} />

      {showScrollTop && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label={t.scrollTop || 'Back to top'}
          className="fixed bottom-6 right-6 z-[190] w-11 h-11 rounded-full bg-acc text-acc-ink flex items-center justify-center shadow-ui-pop hover:bg-acc-hover ui-focus transition-colors cursor-pointer"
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
