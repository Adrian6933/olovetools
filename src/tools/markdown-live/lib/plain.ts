import type { Block, Inline } from '../types';
import { parse } from './parser';

type Marks = Record<'strong' | 'em' | 'del' | 'mark' | 'code', string>;
const NONE: Marks = { strong: '', em: '', del: '', mark: '', code: '' }, CHAT: Marks = { strong: '*', em: '_', del: '~', mark: '*', code: '`' };
/** Without symbols, for anywhere; or with the ones WhatsApp, Telegram and Slack understand. */
export function toPlain(markdown: string, chat = false): string {
  const m = chat ? CHAT : NONE;
  const run = (nodes: Inline[]): string => nodes.map(n => { switch (n.type) { case 'text': return n.value; case 'code': return m.code + n.value + m.code; case 'link': { const s = run(n.children); return !n.href || n.href.startsWith('#') || s === n.href ? s : `${s} (${n.href.replace(/^mailto:/, '')})`; } case 'image': return n.alt; case 'break': return '\n'; case 'footnoteRef': return ` [${n.index}]`; default: { const s = run(n.children), k = m[n.type]; return s.trim() ? k + s + k : s; } } }).join('');
  const list = (all: Block[], sep = '\n\n'): string => all.map(one).filter(Boolean).join(sep);
  const one = (b: Block): string => { switch (b.type) {
    case 'heading': { const s = run(b.children); return chat ? `*${s.replace(/\*/g, '')}*` : s; } case 'paragraph': return run(b.children); case 'code': return chat ? `\`\`\`\n${b.value}\n\`\`\`` : b.value; case 'hr': return '———';
    case 'blockquote': return list(b.children).replace(/^/gm, chat ? '> ' : '');
    case 'list': return b.items.map((it, i) => { const mark = it.checked !== null ? (it.checked ? '☑ ' : '☐ ') : b.ordered ? `${b.start + i}. ` : '• '; return mark + list(it.children, '\n').replace(/\n/g, '\n   '); }).join('\n');
    case 'table': return b.rows.map(r => r.map((c, i) => `${run(b.header[i] ?? [])}: ${run(c)}`).join('\n')).join('\n\n');
    case 'footnotes': return b.items.map(f => `[${f.index}] ${list(f.children, ' ')}`).join('\n'); } };
  return list(parse(markdown).blocks);
}
