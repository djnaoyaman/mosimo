"""Independent policy transition, never an approval override or a network test."""
import hashlib,json,re
from pathlib import Path
from urllib.parse import urlsplit
from collections import Counter
from html.parser import HTMLParser
from xml.etree import ElementTree as ET

POLICY='.mina/consent-policy.json'
CONFIG='.mina/publication.json'
SOURCE='dist/mina.js'
BROWSER='.mina/consent-browser.py'
CONTROLS={POLICY, '.mina/consent_policy.py', BROWSER, '.mina/release.py',
          '.github/workflows/mina-publication.yml', '.mina/live.py', '.mina/test_consent_policy.py',
          '.mina/risk.py', '.mina/publish_guard.py', '.mina/browser.py'}
SITE='https://djnaoyaman.github.io/mosimo/'
PREFIX='/mosimo/'
CANDIDATES={'README.md','dist/app.js','dist/styles.css',SOURCE,'scripts/build-launch.mjs'}
AD=re.compile(r'adsbygoogle|googlesyndication|doubleclick[.]net|googleadservices|connect[.]facebook[.]net',re.I)
TEXT={'.html','.htm','.js','.mjs','.cjs','.css','.json','.xml','.webmanifest'}
TRACK=re.compile(r'googletagmanager|google-analytics|\bgtag\s*\(|\bGTM-[A-Z0-9]+\b|\bG-[A-Z0-9]{8,}\b|\bdataLayer\b|sendBeacon\s*\(',re.I)
def digest(data):return hashlib.sha256(data).hexdigest()
def check(condition,message):
    if not condition:raise ValueError(message)
def parse_policy(raw):
    p=json.loads(raw)
    check(p['site_url']==SITE and p['transition']=='search-only-to-guardian-consent','Wrong policy/site')
    check(set(p['candidate_sha256'])==CANDIDATES,'Unexpected candidate list')
    check(all(re.fullmatch('[0-9a-f]{64}',h) for h in [p['old_config_sha256'],p['new_config_sha256'],p['browser_test_sha256'],*p['candidate_sha256'].values()]),'Malformed review digests')
    return p
def transition(before,after,read):
    """The only allowed contract edit requires a previously reviewed exact candidate.
    read(side,path) reads from immutable commits, not worktree files."""
    old_raw=read('base',CONFIG);new_raw=read('head',CONFIG)
    old=json.loads(old_raw);new=json.loads(new_raw)
    check(old['site_url']==new['site_url']==SITE,'Canonical origin changed')
    check(new['analytics_mode'] in {'search-only','consent'},'Unexpected analytics policy')
    if old_raw==new_raw:
        return False
    check(old['analytics_mode']=='search-only' and new=={**old,'analytics_mode':'consent'},'Contract change requires separate review')
    check(all(x in before and before[x]==after.get(x) for x in CONTROLS),'Policy/gate must already be reviewed on base and unchanged')
    p=parse_policy(read('base',POLICY))
    check(digest(old_raw)==p['old_config_sha256'] and digest(new_raw)==p['new_config_sha256'],'Unreviewed exact contract bytes')
    check(digest(read('head',BROWSER))==p['browser_test_sha256'],'Consent QA differs from reviewed version')
    delta={k for k in before.keys()|after.keys() if before.get(k)!=after.get(k)}
    check(delta==CANDIDATES|{CONFIG},'Contract transition must contain only the reviewed source changes')
    for name,h in p['candidate_sha256'].items():
        check(name in after and digest(read('head',name))==h,'Unreviewed source change: '+name)
    return True

class Hooks(HTMLParser):
    def __init__(self,raw):
        super().__init__();self.loader=0;self.control=0;self.canonical=[];self.noindex=False
        self.feed(raw)
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='script' and a.get('src')==PREFIX+'mina.js':self.loader+=1
        if 'data-mina-settings' in a:self.control+=1
        if tag=='link' and 'canonical' in (a.get('rel') or '').split():self.canonical.append(a.get('href'))
        if tag=='meta' and (a.get('name') or '').lower() in {'robots','googlebot'} and re.search(r'\b(noindex|none)\b',a.get('content') or '',re.I):self.noindex=True

def consent_output(root,source,policy,browser_test):
    """Full output allowlist, not just changed pages. Source digest reviewed separately."""
    p=parse_policy(policy)
    check(digest(source)==p['candidate_sha256'][SOURCE],'Loader source differs from review')
    check(digest(browser_test)==p['browser_test_sha256'],'Browser QA differs from review')
    manifest=json.loads((root/'.launch-manifest.json').read_text())
    xml=ET.fromstring((root/'sitemap.xml').read_bytes())
    urls=[str(e.text or '') for e in xml.findall('./*/{*}loc')]
    paths=[PREFIX+x['path'] for x in manifest['pages']]
    check(manifest['baseUrl']==SITE and manifest['siteRoot']==PREFIX,'Wrong launch root')
    check(len(urls)==len(set(urls))==len(paths)==len(set(paths))==manifest['pageCount'] and set(urls)=={'https://djnaoyaman.github.io'+x for x in paths},'Route manifest/sitemap mismatch')
    marker=b'/*MINA_ROUTES*/[]'
    check(source.count(marker)==1,'Invalid loader generation marker')
    expected=source.replace(marker,json.dumps(paths,ensure_ascii=False,separators=(',',':')).encode())
    check((root/'mina.js').read_bytes()==expected,'Compiled loader differs from reviewed source and approved routes')
    seen=set()
    for f in root.rglob('*'):
        if not f.is_file() or f.suffix.lower() not in TEXT:continue
        name=f.relative_to(root).as_posix();data=f.read_text(encoding='utf-8-sig')
        check(not AD.search(data),'Advertising signature: '+name)
        if name!='mina.js':check(not TRACK.search(data),'Unapproved measurement signature: '+name)
        if f.suffix.lower() not in {'.html','.htm'}:continue
        h=Hooks(data)
        path=PREFIX+(name[:-10] if name.endswith('index.html') else name)
        if path in paths:
            check(not h.noindex and h.canonical==['https://djnaoyaman.github.io'+path] and h.loader==1 and h.control==1,'Canonical page consent hook missing or duplicated: '+name)
            seen.add(path)
        else:check(h.loader==0 and h.control==0,'Measurement hook on excluded page: '+name)
    check(seen==set(paths),'Missing approved canonical publication route')
    return len(seen)
