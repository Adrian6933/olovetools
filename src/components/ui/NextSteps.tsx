import React, { useState } from 'react';
import { ArrowUpRight, Loader2 } from 'lucide-react';
import { sendToTool } from '../../lib/handoff';
import { cx } from './cx';

/**
 * Sends the finished file straight into another tool. `steps` pairs the target
 * slug with the dictionary key of its label ("nextCompress").
 */
export function NextSteps({ steps, t, lang, from, getResult, className }: {
  steps: Array<[slug: string, labelKey: string]>;
  t: Record<string, any>;
  lang: string;
  from: string;
  getResult: (slug: string) => Promise<{ blob: Blob; name: string } | null>;
  className?: string;
}) {
  const [pending, setPending] = useState<string | null>(null);
  const go = async (slug: string) => {
    if (pending) return;
    setPending(slug);
    try {
      const r = await getResult(slug);
      if (r) await sendToTool(slug, lang, r.blob, r.name, from);
      else setPending(null);
    } catch {
      setPending(null);
    }
  };
  return (
    <div className={cx('flex flex-wrap items-center gap-2', className)}>
      <span className="text-[13px] text-ui-subtle me-1">{t.nextStepTitle || t.ui?.next}</span>
      {steps.map(([slug, key]) => (
        <button key={slug} type="button" disabled={pending !== null} onClick={() => go(slug)} className="ui-focus inline-flex items-center gap-1.5 min-h-9 px-3.5 rounded-full bg-ui-fill hover:bg-ui-fill-strong text-[13px] font-medium text-ui-text cursor-pointer disabled:opacity-50 transition-colors">
          {t[key] || slug}
          {pending === slug ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowUpRight className="w-3.5 h-3.5 text-ui-subtle" />}
        </button>
      ))}
    </div>
  );
}
