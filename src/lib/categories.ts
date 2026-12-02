import { ProjectCategory } from '../types';

/** URL slug of each category page: /{lang}/tools/{slug}/ */
export const CATEGORY_SLUGS: Record<ProjectCategory, string> = {
  [ProjectCategory.VIDEO_AUDIO]: 'video-audio',
  [ProjectCategory.IMAGE_DESIGN]: 'image-design',
  [ProjectCategory.DOCUMENT_PDF]: 'document-pdf',
  [ProjectCategory.DEVELOPER_TOOLS]: 'developer',
  [ProjectCategory.TEXT_UTILITIES]: 'text',
  [ProjectCategory.DATA_CONVERSION]: 'data-converters',
  [ProjectCategory.SECURITY_CRYPTO]: 'security-privacy',
  [ProjectCategory.NETWORK_SYSTEM]: 'network-system',
  [ProjectCategory.PRODUCTIVITY]: 'productivity',
  [ProjectCategory.SOCIAL_DOWNLOADS]: 'social-downloads',
};

export const categoryPath = (lang: string, c: ProjectCategory) => `/${lang}/tools/${CATEGORY_SLUGS[c]}/`;

/** Page copy per language. {cat} = category name, {n} = number of tools. */
export const CATEGORY_COPY: Record<string, { title: string; h1: string; intro: string; other: string; open: string; meta: string }> = {
  en: { title: '{cat}: free online tools', h1: 'Free {cat} tools', intro: '{n} free {cat} tools that run in your browser. No account, no watermark, and most never upload your files.', other: 'Other categories', open: 'Open', meta: '{n} free online {cat} tools that run in your browser: no sign-up, no watermark. {list}.' },
  es: { title: '{cat}: herramientas gratis online', h1: 'Herramientas gratis de {cat}', intro: '{n} herramientas gratis de {cat} que funcionan en tu navegador. Sin cuenta, sin marca de agua y la mayoría sin subir tus archivos.', other: 'Otras categorías', open: 'Abrir', meta: '{n} herramientas online gratis de {cat} que funcionan en el navegador, sin registro ni marca de agua: {list}.' },
  fr: { title: '{cat} : outils gratuits en ligne', h1: 'Outils gratuits : {cat}', intro: '{n} outils gratuits ({cat}) qui fonctionnent dans votre navigateur. Sans compte, sans filigrane, et la plupart n’envoient pas vos fichiers.', other: 'Autres catégories', open: 'Ouvrir', meta: '{n} outils en ligne gratuits ({cat}) dans votre navigateur, sans inscription ni filigrane : {list}.' },
  de: { title: '{cat}: kostenlose Online-Tools', h1: 'Kostenlose Tools: {cat}', intro: '{n} kostenlose Tools ({cat}), die direkt im Browser laufen. Ohne Konto, ohne Wasserzeichen, und die meisten laden deine Dateien nicht hoch.', other: 'Weitere Kategorien', open: 'Öffnen', meta: '{n} kostenlose Online-Tools ({cat}) im Browser, ohne Anmeldung und Wasserzeichen: {list}.' },
  pt: { title: '{cat}: ferramentas grátis online', h1: 'Ferramentas grátis de {cat}', intro: '{n} ferramentas grátis de {cat} que funcionam no navegador. Sem conta, sem marca d’água e a maioria não envia os seus arquivos.', other: 'Outras categorias', open: 'Abrir', meta: '{n} ferramentas online grátis de {cat} no navegador, sem cadastro nem marca d’água: {list}.' },
  ru: { title: '{cat}: бесплатные онлайн-инструменты', h1: 'Бесплатные инструменты: {cat}', intro: '{n} бесплатных инструментов ({cat}), которые работают прямо в браузере. Без регистрации и водяных знаков, большинство не загружает ваши файлы.', other: 'Другие категории', open: 'Открыть', meta: '{n} бесплатных онлайн-инструментов ({cat}) в браузере, без регистрации и водяных знаков: {list}.' },
  hi: { title: '{cat}: मुफ़्त ऑनलाइन टूल', h1: 'मुफ़्त {cat} टूल', intro: '{n} मुफ़्त {cat} टूल जो सीधे आपके ब्राउज़र में चलते हैं। न खाता, न वॉटरमार्क, और ज़्यादातर आपकी फ़ाइलें अपलोड नहीं करते।', other: 'अन्य श्रेणियाँ', open: 'खोलें', meta: 'ब्राउज़र में चलने वाले {n} मुफ़्त {cat} टूल, बिना साइन-अप और वॉटरमार्क: {list}।' },
  ja: { title: '{cat}の無料オンラインツール', h1: '{cat}の無料ツール', intro: 'ブラウザで動く{cat}の無料ツール{n}個。アカウント不要・透かしなし、ほとんどはファイルをアップロードしません。', other: 'ほかのカテゴリー', open: '開く', meta: 'ブラウザで使える{cat}の無料オンラインツール{n}個。登録不要・透かしなし：{list}。' },
  zh: { title: '{cat}：免费在线工具', h1: '免费{cat}工具', intro: '{n} 个在浏览器中运行的免费{cat}工具。无需账号，没有水印，大多数不会上传你的文件。', other: '其他分类', open: '打开', meta: '{n} 个在浏览器中运行的免费{cat}在线工具，无需注册、没有水印：{list}。' },
};

export const fill = (tpl: string, vars: Record<string, string | number>) =>
  tpl.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
