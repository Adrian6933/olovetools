import React, { useMemo } from 'react';
import { PenLine } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, CopyButton } from '../../../components/ui';
import { renderBody } from '../lib/exporters';
import { allThemesCss } from '../lib/themes';

/** Every piece of Markdown, as it is written and as it looks. */
export function Cheat({ t, onUse }: ToolProps & { onUse: (md: string) => void }) {
  const css = useMemo(allThemesCss, []), row = (label: string, code: string) => ({ label, code });
  const groups: [string, { label: string; code: string }[]][] = [
    [t.groupText, [row(t.heading, `# ${t.heading} 1\n## ${t.heading} 2\n### ${t.heading} 3`), row(t.tooltip_bold, `**${t.sample_bold}**`), row(t.tooltip_italic, `*${t.sample_italic}*`), row(t.tooltip_strike, `~~${t.sample_strike}~~`), row(t.tooltip_mark, `==${t.sample_mark}==`), row(t.tooltip_quote, `> ${t.sample_quote}`), row(t.lineBreak, `${t.sample_line} 1  \n${t.sample_line} 2`), row(t.tooltip_hr, '---')]],
    [t.groupLists, [row(t.tooltip_ul, `- ${t.sample_item} 1\n- ${t.sample_item} 2\n  - ${t.sample_item} 2.1`), row(t.tooltip_ol, `1. ${t.sample_item} 1\n2. ${t.sample_item} 2`), row(t.tooltip_task, `- [x] ${t.sample_item} 1\n- [ ] ${t.sample_item} 2`), row(t.tooltip_table, `| ${t.sample_col1} | ${t.sample_col2} |\n| :--- | ---: |\n| A | 10 |\n| B | 20 |`)]],
    [t.groupMore, [row(t.tooltip_link, `[${t.sample_link}](https://example.com)`), row(t.tooltip_image, `![${t.sample_image}](https://example.com/photo.jpg)`), row(t.tooltip_code, `\`${t.sample_code}\``), row(t.tooltip_codeblock, `\`\`\`js\n${t.sample_codeblock}\n\`\`\``), row(t.footnote, `${t.sample_line}[^1]\n\n[^1]: ${t.sample_note}`), row(t.escapeMark, '\\*\\*')]],
  ];
  return (
    <div className="max-w-5xl mx-auto w-full grid gap-10"><style dangerouslySetInnerHTML={{ __html: css }} />
      {groups.map(([title, rows]) => <section key={title}><h2 className="font-display text-2xl sm:text-3xl tracking-[-0.015em] mb-3">{title}</h2><ul className="border-t border-ui-border">
        {rows.map(r => <li key={r.label} className="group grid grid-cols-1 md:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1fr)_auto] gap-x-6 gap-y-2 items-center py-4 border-b border-ui-border">
          <h3 className="font-medium text-ui-text">{r.label}</h3><pre dir="ltr" className="font-mono text-sm leading-6 whitespace-pre-wrap [overflow-wrap:anywhere] text-acc-text text-start">{r.code}</pre>
          <div className="md-body md-cheat" dir="auto" dangerouslySetInnerHTML={{ __html: r.label === t.tooltip_image ? `<p class="md-picture">${r.code.slice(2, r.code.indexOf(']'))}</p>` : renderBody(r.code, { bare: false }).replace(/ (id|href)="[^"]*"/g, '') }} />
          <div className="flex gap-1 md:justify-end"><CopyButton size="icon" variant="ghost" text={r.code} label={t.ui.copy} /><Button size="icon" variant="ghost" icon={<PenLine />} aria-label={t.toDoc} title={t.toDoc} onClick={() => onUse(r.code)} /></div>
        </li>)}</ul></section>)}
    </div>
  );
}
