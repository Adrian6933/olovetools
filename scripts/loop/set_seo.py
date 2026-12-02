"""set_seo.py <slug> <json {lang:[title,h1]}> : sets seo_title and adds/updates seoH1."""
import sys,re,json
slug=sys.argv[1]; T=json.loads(open(sys.argv[2],encoding='utf-8').read())
for l,(title,h1) in T.items():
    p=f'src/locales/{l}/{slug}.ts'
    s=open(p,encoding='utf-8').read()
    s,n=re.subn(r'"seo_title": "[^"\n]*"', lambda m:'"seo_title": '+json.dumps(title,ensure_ascii=False), s, count=1)
    assert n==1,(p,'seo_title')
    if '"seoH1"' in s:
        s=re.sub(r'"seoH1": "[^"\n]*"', lambda m:'"seoH1": '+json.dumps(h1,ensure_ascii=False), s, count=1)
    else:
        s=re.sub(r'("seo_title": "[^"\n]*",)', lambda m:m.group(1)+'\n  "seoH1": '+json.dumps(h1,ensure_ascii=False)+',', s, count=1)
    open(p,'w',encoding='utf-8').write(s)
print('ok')
