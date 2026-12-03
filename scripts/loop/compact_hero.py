"""Usage: compact_hero.py <tool.tsx> <h1-expr> <accent>
Replaces the big two-column hero with a compact heading, wraps heading+workspace,
places the AdBanner right after the workspace section, trims top padding."""
import sys, re

p, h1, acc = sys.argv[1], sys.argv[2], sys.argv[3]
s = open(p, encoding='utf-8').read()
MARK = '          {/* ================================================================ */}\n'
a = s.index(MARK + '          {/* Hero ')
b = s.index(MARK + '          {/* Workspace')
hero = s[a:b]
m = re.search(r"\{\((t\.\w+) \|\| \[\]\)\.slice\(0, 3\)", hero)
pts = m.group(1) if m else None
m2 = re.search(r"<p[^>]*>\s*(\{t\.description[^}]*\})\s*</p>", hero)
desc = m2.group(1) if m2 else ""
head = (
    '          {/* Heading + workspace: compact so the tool is on screen at 375 px. */}\n'
    '          <div className="space-y-5">\n'
    '          <header className="space-y-2 max-w-3xl">\n'
    '            <h1 className="text-[1.75rem] leading-tight sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white text-balance">\n'
    f'              {h1}\n'
    '            </h1>\n'
    f'            <p className="text-slate-400 text-sm md:text-base leading-relaxed text-pretty">{desc}</p>\n'
)
if pts:
    head += (
        '            <ul className="flex flex-wrap gap-1.5 pt-1">\n'
        f'              {{({pts} || []).slice(0, 3).map((point: string, i: number) => (\n'
        '                <li key={i} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-semibold text-slate-300">\n'
        f'                  <Check className="w-3 h-3 text-{acc}-400 stroke-[3]" aria-hidden="true" />\n'
        '                  {point}\n'
        '                </li>\n'
        '              ))}\n'
        '            </ul>\n'
    )
head += '          </header>\n\n'
s = s[:a] + head + s[b:]

m = re.search(r'\n\s*<AdBanner id="([^"]+)" className="order-last mt-16" />', s)
adid = m.group(1)
s = s.replace(m.group(0), '', 1)

w = s.index(MARK + '          {/* Workspace')
n = s.index(MARK, w + 2 * len(MARK) + 10)  # next block marker after the Workspace header
SEC = '          </section>\n'
close_tag = SEC if SEC in s[w:n] else '          </div>\n'
close = s.rindex(close_tag, w, n) + len(close_tag)
s = (s[:close] + '          </div>\n\n          {/* One manual ad, after the tool and never above it. */}\n'
     f'          <AdBanner id="{adid}" />\n\n' + s[close:])
s = s.replace('items-center pt-36 pb-32', 'items-center pt-24 md:pt-28 pb-32', 1)
s = s.replace('<div className="w-full space-y-20 md:space-y-28">', '<div className="w-full space-y-16 md:space-y-24">', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok', adid, pts)
