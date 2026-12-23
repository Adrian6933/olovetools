/** Clean HTML to Markdown. Covers what the cleaner lets through; anything else keeps its text. */
export function toMarkdown(html: string): string {
  const root = new DOMParser().parseFromString(html, 'text/html').body;
  const esc = (s: string) => s.replace(/\s+/g, ' ').replace(/([\\`*_[\]])/g, '\\$1');

  const inline = (n: Node): string => {
    if (n.nodeType === Node.TEXT_NODE) return esc(n.textContent ?? '');
    if (!(n instanceof HTMLElement)) return '';
    const inner = Array.from(n.childNodes, inline).join('');
    const wrap = (m: string) => (inner.trim() ? inner.replace(/^(\s*)([\s\S]*?)(\s*)$/, `$1${m}$2${m}$3`) : inner);
    switch (n.tagName) {
      case 'STRONG': case 'B': return wrap('**');
      case 'EM': case 'I': return wrap('*');
      case 'S': case 'DEL': return wrap('~~');
      case 'CODE': return `\`${n.textContent}\``;
      case 'BR': return '  \n';
      case 'IMG': return `![${n.getAttribute('alt') ?? ''}](${n.getAttribute('src') ?? ''})`;
      case 'A': return n.getAttribute('href') ? `[${inner}](${n.getAttribute('href')})` : inner;
      default: return inner;
    }
  };

  const list = (el: Element, depth: number): string => {
    let n = Number(el.getAttribute('start')) || 1;
    return Array.from(el.children, li => {
      const nested = Array.from(li.children).filter(c => /^[UO]L$/.test(c.tagName));
      const text = Array.from(li.childNodes).filter(c => !nested.includes(c as Element)).map(inline).join('').trim();
      const mark = el.tagName === 'OL' ? `${n++}.` : '-';
      return [`${'  '.repeat(depth)}${mark} ${text}`, ...nested.map(x => list(x, depth + 1))].join('\n');
    }).join('\n');
  };

  const table = (el: Element): string => {
    const rows = Array.from(el.querySelectorAll('tr'), r => Array.from(r.children, c => inline(c).trim().replace(/\|/g, '\\|')));
    if (!rows.length) return '';
    const cols = Math.max(...rows.map(r => r.length));
    const line = (r: string[]) => `| ${Array.from({ length: cols }, (_, i) => r[i] ?? '').join(' | ')} |`;
    return [line(rows[0]), `|${' --- |'.repeat(cols)}`, ...rows.slice(1).map(line)].join('\n');
  };

  const blocks = (parent: Node): string[] => {
    const out: string[] = [];
    let run = '';
    const flush = () => { if (run.trim()) out.push(run.trim()); run = ''; };
    for (const n of Array.from(parent.childNodes)) {
      const tag = n instanceof HTMLElement ? n.tagName : '';
      if (/^H[1-6]$/.test(tag)) { flush(); out.push(`${'#'.repeat(Number(tag[1]))} ${inline(n).trim()}`); }
      else if (tag === 'P' || tag === 'FIGCAPTION') { flush(); const s = inline(n).trim(); if (s) out.push(s); }
      else if (tag === 'UL' || tag === 'OL') { flush(); out.push(list(n as Element, 0)); }
      else if (tag === 'TABLE') { flush(); out.push(table(n as Element)); }
      else if (tag === 'PRE') { flush(); out.push(`\`\`\`\n${(n.textContent ?? '').replace(/\n$/, '')}\n\`\`\``); }
      else if (tag === 'HR') { flush(); out.push('---'); }
      else if (tag === 'BLOCKQUOTE') { flush(); out.push(blocks(n).join('\n\n').replace(/^/gm, '> ')); }
      else if (/^(DIV|SECTION|ARTICLE|MAIN|HEADER|FOOTER|ASIDE|FIGURE|NAV|DETAILS)$/.test(tag)) { flush(); out.push(...blocks(n)); }
      else run += inline(n);
    }
    flush();
    return out;
  };
  return blocks(root).join('\n\n');
}
