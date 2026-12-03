"""compact_family_d.py <tool.tsx> <slug>
For regex/markdown/wordflow: main flex-col gap-16 with pt-28 md:pt-36, `{/* ==== */}` 8-space
markers (65 '='), Hero <section> then Workspace; ad order-last."""
import sys, re
p, slug = sys.argv[1], sys.argv[2]
s = open(p, encoding='utf-8').read()
MARK = re.search(r'        \{/\* =+ \*/\}\n', s).group(0)
h = s.index(MARK + '        {/* Hero')
a = s.index('<section', h); a = s.rindex('\n', 0, a) + 1
b = s.index('        </section>\n', a) + len('        </section>\n')
hero = s[a:b]
d = re.search(r'<p[^>]*>\s*(\{[^}]*\})', hero)
desc = d.group(1) if d else ''
s = s[:a] + ('        <header className="-mb-10 max-w-3xl space-y-2">\n'
             '          <h1 className="text-balance text-[1.75rem] font-extrabold leading-tight tracking-tight text-white sm:text-4xl md:text-5xl">\n'
             '            {t.seoH1 || t.seoHeroTitle}\n'
             '          </h1>\n'
             f'          <p className="text-pretty text-sm leading-relaxed text-slate-400 md:text-base">{desc}</p>\n'
             '        </header>\n') + s[b:]
ad = f'        <AdBanner id="adsense-{slug}-top" className="order-last mt-16" />\n'
assert ad in s
s = s.replace(ad, '', 1)
w = s.index(MARK + '        {/* Workspace')
n = s.index(MARK, w + 2 * len(MARK) + 40)
s = s[:n] + f'        {{/* One manual ad, after the tool and never above it. */}}\n        <AdBanner id="adsense-{slug}-top" />\n\n' + s[n:]
s = s.replace('pt-28 md:pt-36 pb-20', 'pt-24 md:pt-28 pb-20', 1).replace('pt-28 md:pt-36 pb-24', 'pt-24 md:pt-28 pb-24', 1).replace('px-4 sm:px-6 pt-36 pb-20', 'px-4 sm:px-6 pt-24 md:pt-28 pb-20', 1)
s = re.sub(r'\n  [A-Z][A-Za-z]*HeroArt,', '', s, count=1)
open(p, 'w', encoding='utf-8').write(s)
print('ok', desc)
