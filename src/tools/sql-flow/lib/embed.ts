import type { CodeLang } from '../../../components/ui';
export interface Host { id: string; label: string; lang: CodeLang; wrap: (sql: string) => string }
const bars = (s: string, n = 4) => s.split('\n').map(l => (l ? ' '.repeat(n) + l : l)).join('\n');
/** The query as a value ready to paste in a program. */
export const HOSTS: Host[] = [
  { id: 'js', label: 'JavaScript', lang: 'javascript', wrap: s => `const query = \`\n${bars(s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${'), 2)}\n\`;` },
  { id: 'python', label: 'Python', lang: 'python', wrap: s => `query = """\n${bars(s.replace(/\\/g, '\\\\').replace(/"""/g, '\\"""'))}\n"""` },
  { id: 'php', label: 'PHP', lang: 'php', wrap: s => `$query = <<<'SQL'\n${bars(s)}\n    SQL;` },
  { id: 'java', label: 'Java', lang: 'javascript', wrap: s => `String query = """\n${bars(s.replace(/\\/g, '\\\\').replace(/"""/g, '\\"""'))}\n    """;` },
  { id: 'csharp', label: 'C#', lang: 'javascript', wrap: s => `var query = """\n${bars(s)}\n    """;` },
  { id: 'go', label: 'Go', lang: 'javascript', wrap: s => `query := \`\n${bars(s.replace(/`/g, '` + "`" + `'))}\n\`` },
  { id: 'ruby', label: 'Ruby', lang: 'python', wrap: s => `query = <<~SQL\n${bars(s, 2)}\nSQL` },
];
