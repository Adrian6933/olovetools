/**
 * Saca de los diccionarios (cada herramienta nació con sus propias claves) los
 * bloques que la web pinta en HTML estático debajo de la herramienta.
 */
export interface StoryItem { title: string; text: string }
export interface Story {
  h1: string;
  lead: string;
  howTitle: string;
  steps: StoryItem[];
  featuresTitle: string;
  features: StoryItem[];
  aboutTitle: string;
  about: StoryItem[];
  faqTitle: string;
  faq: Array<{ question: string; answer: string }>;
}

type Dict = Record<string, any>;
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const firstOf = (d: Dict, keys: string[]): string => keys.map((k) => str(d[k])).find(Boolean) ?? '';

function items(v: unknown): StoryItem[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((x) => (typeof x === 'string' ? { title: '', text: str(x) } : { title: str(x?.title ?? x?.name ?? x?.label ?? x?.t), text: str(x?.text ?? x?.desc ?? x?.description ?? x?.d) }))
    .filter((x) => x.text);
}
/** step1Title/step1Text… , feat1Title/feat1Text… */
function numbered(d: Dict, prefixes: string[]): StoryItem[] {
  for (const p of prefixes) {
    const out: StoryItem[] = [];
    for (let i = 1; i <= 12; i++) {
      const title = firstOf(d, [`${p}${i}Title`, `${p}${i}_title`, `${p}_${i}_title`]);
      const text = firstOf(d, [`${p}${i}Text`, `${p}${i}Desc`, `${p}${i}_text`, `${p}${i}_desc`, `${p}_${i}_text`, `${p}_${i}_desc`]);
      if (title && text) out.push({ title, text });
    }
    if (out.length) return out;
  }
  return [];
}
const firstList = (...lists: StoryItem[][]): StoryItem[] => lists.find((l) => l.length > 0) ?? [];

export function buildStory(d: Dict, ui: Dict, name: string): Story {
  const about = [
    [firstOf(d, ['footer_seo_title']), firstOf(d, ['footer_seo_paragraph1'])],
    [firstOf(d, ['seoHeroTitle']), firstOf(d, ['seoHeroText'])],
    [firstOf(d, ['seoSecondaryTitle']), firstOf(d, ['seoSecondaryText'])],
    [firstOf(d, ['seoBrowserSpeedTitle']), firstOf(d, ['seoBrowserSpeedText'])],
    [firstOf(d, ['seoUseCaseTitle']), firstOf(d, ['seoUseCaseText'])],
    [firstOf(d, ['seoPrivacyTitle']), firstOf(d, ['seoPrivacyText'])],
  ]
    .filter(([t, x]) => t && x)
    .map(([title, text]) => ({ title, text }))
    .concat(items(d.sections))
    .concat(d.whatTitle && d.whatText1 ? [{ title: str(d.whatTitle), text: [d.whatText1, d.whatText2, d.whatText3].map(str).filter(Boolean).join('\n\n') }] : []);
  const seen = new Set<string>();
  return {
    h1: firstOf(d, ['seoH1', 'h1', 'heroTitle', 'hero_title', 'seoHeroTitle', 'title']) || name,
    lead: firstOf(d, ['siteLead', ...(d.h1 ? ['subtitle'] : []), 'description', 'seo_description', 'seoHeroText']),
    howTitle: firstOf(d, ['howItWorksTitle', 'howTitle', 'how_title', 'stepsTitle', 'guideTitle']) || str(d.how?.title) || ui.how,
    steps: firstList(items(d.howItWorks), items(d.steps), items(d.howSteps), items(d.guideSteps), items(d.how?.steps), numbered(d, ['step', 'how', 'howStep'])),
    featuresTitle: firstOf(d, ['featuresTitle', 'features_title', 'whatTitle']) || str(d.formats?.title) || ui.features,
    features: firstList(items(d.features), items(d.featureList), items(d.formats?.rows), numbered(d, ['feat', 'feature'])),
    aboutTitle: ui.about,
    about: about.filter((a) => !seen.has(a.title) && seen.add(a.title)),
    faqTitle: firstOf(d, ['faqTitle', 'faq_title']) || ui.faq,
    faq: (Array.isArray(d.faq) ? d.faq : []).filter((f: any) => str(f?.question) && str(f?.answer)),
  };
}

/** Texts that only the page around the tool writes. Sent to the browser too, they would travel twice. */
const PAGE_ONLY = /^(seo[_A-Z]|footer_|(faq|faqTitle|faq_title|features|featureList|howItWorks|howItWorksTitle|steps|howSteps|guideSteps|sections|siteLead)$)/;
export const toolTexts = (d: Dict): Dict => Object.fromEntries(Object.entries(d).filter(([key]) => !PAGE_ONLY.test(key)));
