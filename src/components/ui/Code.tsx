import React, { useEffect, useMemo, useState } from 'react';
import { cx } from './cx';

export type CodeLang = 'markup' | 'css' | 'javascript' | 'json' | 'sql' | 'bash' | 'python' | 'php' | 'markdown' | 'typescript' | 'graphql' | 'yaml';
type Prism = { languages: Record<string, unknown>; highlight: (code: string, grammar: any, lang: string) => string; manual?: boolean };

let prism: Prism | null = null;
const EXTRA: Partial<Record<CodeLang, () => Promise<unknown>>> = {
  json: () => import('prismjs/components/prism-json'),
  sql: () => import('prismjs/components/prism-sql'),
  bash: () => import('prismjs/components/prism-bash'),
  python: () => import('prismjs/components/prism-python'),
  typescript: () => import('prismjs/components/prism-typescript'),
  graphql: () => import('prismjs/components/prism-graphql'),
  yaml: () => import('prismjs/components/prism-yaml'),
  markdown: () => import('prismjs/components/prism-markdown'),
  php: async () => { await import('prismjs/components/prism-markup-templating'); await import('prismjs/components/prism-php'); },
};

async function load(lang: CodeLang): Promise<Prism> {
  if (!prism) {
    prism = (await import('prismjs')).default as unknown as Prism;
    prism.manual = true;
    // The grammar files expect a global.
    (globalThis as any).Prism = prism;
  }
  if (!prism.languages[lang]) await EXTRA[lang]?.();
  return prism;
}

/** Above this the tokenizer costs more than the colour is worth. */
const LIMIT = 200_000;

/** Highlighted HTML in the same render as the text, once the grammar is in memory. Null while loading or when the text is long. */
export function useHighlight(code: string, lang: CodeLang | undefined, limit = 60_000): string | null {
  const [ready, setReady] = useState<CodeLang | null>(null);
  useEffect(() => { if (!lang) return; let live = true; void load(lang).then(() => { if (live) setReady(lang); }).catch(() => undefined); return () => { live = false; }; }, [lang]);
  return useMemo(() => { const g = lang && ready === lang && prism?.languages[lang]; return g && code.length <= limit ? prism!.highlight(code, g, lang) : null; }, [code, lang, ready, limit]);
}

/** Read-only highlighted code. Paints plain text first and adds the colour when the grammar arrives. */
export function Code({ code, lang, className, wrap = true, lines }: { code: string; lang: CodeLang; className?: string; wrap?: boolean; lines?: boolean }) {
  const [html, setHtml] = useState<{ code: string; html: string } | null>(null);
  useEffect(() => {
    if (!code || code.length > LIMIT) return setHtml(null);
    let live = true;
    void load(lang).then(p => { if (live && p.languages[lang]) setHtml({ code, html: p.highlight(code, p.languages[lang], lang) }); }).catch(() => undefined);
    return () => { live = false; };
  }, [code, lang]);
  const cls = cx('ui-code block font-mono text-[13px] leading-relaxed text-ui-text', wrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre', className);
  const body = html?.code === code ? <code className={cls} dangerouslySetInnerHTML={{ __html: html.html }} /> : <code className={cls}>{code}</code>;
  if (!lines) return <pre className="m-0">{body}</pre>;
  return (
    <pre className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-4">
      <span aria-hidden="true" className="select-none text-end font-mono text-[13px] leading-relaxed text-ui-subtle/70 whitespace-pre">{code.split('\n').map((_, i) => i + 1).join('\n')}</span>
      <code className={cx(cls, 'whitespace-pre! overflow-x-auto')} {...(html?.code === code ? { dangerouslySetInnerHTML: { __html: html.html } } : { children: code })} />
    </pre>
  );
}
