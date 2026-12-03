"""compact_family_b.py <tool.tsx> <slug> <fallback-h1>
For the epoch/time/binary family: `{/* Hero ---` comment + <section>, ad with order-last,
`{/* How it works ---` marker, wrapper div with pt-36 md:pt-24."""
import sys
p, slug, fb = sys.argv[1], sys.argv[2], sys.argv[3]
s = open(p, encoding='utf-8').read()
a = s.index('        {/* Hero ---')
a = s.index('<section', a); a = s.rindex('\n', 0, a) + 1
b = s.index('        </section>\n', a) + len('        </section>\n')
s = s[:a] + (
    '        <header className="-mb-6 md:-mb-12 max-w-3xl space-y-2">\n'
    '          <h1 className="text-balance text-[1.75rem] font-extrabold leading-tight tracking-tight text-white sm:text-4xl md:text-5xl">\n'
    f"            {{t.seoH1 || t.seoHeroTitle || '{fb}'}}\n"
    '          </h1>\n'
    '          <p className="text-pretty text-sm leading-relaxed text-slate-400 md:text-base">{t.seoHeroText}</p>\n'
    '        </header>\n') + s[b:]
ad = f'        <AdBanner id="adsense-{slug}-top" className="order-last mt-16" />\n'
assert ad in s
s = s.replace(ad, '', 1)
k = s.index('        {/* How it works ---')
s = s[:k] + f'        {{/* One manual ad, after the tool and never above it. */}}\n        <AdBanner id="adsense-{slug}-top" />\n\n' + s[k:]
s = s.replace('relative overflow-x-hidden pt-36 md:pt-24', 'relative overflow-x-hidden pt-16 md:pt-20', 1).replace('relative overflow-x-hidden pt-36 md:pt-28', 'relative overflow-x-hidden pt-16 md:pt-20', 1)
s = s.replace('  HeroArt,\n', '', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
