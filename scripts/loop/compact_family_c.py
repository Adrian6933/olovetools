"""compact_family_c.py <tool.tsx> <slug>
For the jwt/xml/morse/framesnap family: hero `<section className="mb-12 grid ...">`, AdBanner
right after <main>, 8-space `{/* ==== */}` markers with Workspace, main pt-28 md:pt-36."""
import sys, re
p, slug = sys.argv[1], sys.argv[2]
s = open(p, encoding='utf-8').read()
m = re.search(r'        <section className="mb-12 grid grid-cols-1 items-center gap-8 lg:grid-cols-\[1\.05fr_1fr\] lg:gap-12">', s)
a = m.start()
b = s.index('        </section>\n', a) + len('        </section>\n')
hero = s[a:b]
d = re.search(r'<p[^>]*>\s*(\{t\.[^}]*\})', hero)
desc = d.group(1) if d else ''
s = s[:a] + ('        <header className="mb-5 max-w-3xl space-y-2">\n'
             '          <h1 className="text-balance text-[1.75rem] font-extrabold leading-tight tracking-tight text-white sm:text-4xl md:text-5xl">\n'
             '            {t.seoH1 || t.seoHeroTitle}\n'
             '          </h1>\n'
             f'          <p className="text-pretty text-sm leading-relaxed text-slate-400 md:text-base">{desc}</p>\n'
             '        </header>\n') + s[b:]
ad = f'        <AdBanner id="adsense-{slug}-top" />\n'
assert ad in s
s = s.replace(ad, '', 1)
MARK = '        {/* ================================================================ */}\n'
w = s.index(MARK + '        {/* Workspace')
n = s.index(MARK, w + 2 * len(MARK) + 40)
s = s[:n] + f'        {{/* One manual ad, after the tool and never above it. */}}\n        <AdBanner id="adsense-{slug}-top" className="mt-12" />\n\n' + s[n:]
s = s.replace('pt-28 min-[1400px]:max-w-[min(72rem,calc(100vw-440px))] md:px-8 md:pt-36', 'pt-24 min-[1400px]:max-w-[min(72rem,calc(100vw-440px))] md:px-8 md:pt-28', 1)
s = re.sub(r'\n  [A-Z][A-Za-z]*HeroArt,', '', s, count=1)
open(p, 'w', encoding='utf-8').write(s)
print('ok', desc)
