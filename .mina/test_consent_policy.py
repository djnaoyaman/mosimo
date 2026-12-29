"""Failure injection for the separate contract review and full consent output gate."""
from consent_policy import *
from tempfile import TemporaryDirectory
def hashes(d):return {k:digest(v) for k,v in d.items()}
def transition_run(a,b):return transition(hashes(a),hashes(b),lambda side,path:(a if side=='base' else b)[path])
def reject(fn):
    try:fn()
    except (ValueError,KeyError,FileNotFoundError):return
    raise AssertionError('Invalid transition/output accepted')
old=json.dumps({'site_url':SITE,'source_mode':'generated','analytics_mode':'search-only','exclude':[]}).encode()
new=old.replace(b'search-only',b'consent')
source=b'const routes=/*MINA_ROUTES*/[]; const x="GTM-5C8NB8QH";'
browser=b'approved browser fixture'
changes={k:(source if k==SOURCE else b'candidate '+k.encode()) for k in CANDIDATES}
policy=json.dumps({'site_url':SITE,'transition':'search-only-to-guardian-consent',
 'old_config_sha256':digest(old),'new_config_sha256':digest(new),'candidate_sha256':hashes(changes),
 'browser_test_sha256':digest(browser)}).encode()
base={**{k:b'reviewed guard' for k in CONTROLS},CONFIG:old,POLICY:policy,BROWSER:browser}
head={**base,**changes,CONFIG:new}
assert transition_run(base,base) is False
assert transition_run(base,head) is True
reject(lambda:transition_run({k:v for k,v in base.items() if k!=POLICY},head))
reject(lambda:transition_run(base,{**head,POLICY:b'changed'}))
reject(lambda:transition_run(base,{**head,BROWSER:b'modified test'}))
reject(lambda:transition_run(base,{**head,CONFIG:new.replace(b'[]',b'["secret"]')}))
reject(lambda:transition_run(base,{**head,CONFIG:new+b'\n'}))
reject(lambda:transition_run(base,{**head,SOURCE:b'wrong'}))
reject(lambda:transition_run(base,{**head,'new-unrelated.txt':b'new'}))
reject(lambda:transition_run(base,{**head,'.mina/release.py':b'changed'}))
reject(lambda:transition_run(base,{**base,CONFIG:new}))
reject(lambda:transition_run(head,base))
with TemporaryDirectory() as d:
 root=Path(d)
 files={'.launch-manifest.json':json.dumps({'baseUrl':SITE,'siteRoot':PREFIX,'pageCount':1,'pages':[{'path':''}]}),'sitemap.xml':f'<urlset><url><loc>{SITE}</loc></url></urlset>',
    'index.html':f'<link rel="canonical" href="{SITE}"><script src="{PREFIX}mina.js"></script><button data-mina-settings></button>',
    '404.html':'<meta name="robots" content="noindex">','mina.js':source.replace(b'/*MINA_ROUTES*/[]',b'["/mosimo/"]').decode()}
 def fill(d):
    for k,v in d.items():(root/k).write_text(v)
 def run():return consent_output(root,source,policy,browser)
 fill(files);assert run()==1
 for k,v in [
    ('index.html',files['index.html'].replace('data-mina-settings','')),
    ('index.html',files['index.html']+f'<script src="{PREFIX}mina.js"></script>'),
    ('index.html',files['index.html']+'<script>gtag("page_view")</script>'),
    ('404.html',files['404.html']+f'<script src="{PREFIX}mina.js"></script>'),
    ('sitemap.xml',files['sitemap.xml'].replace('mosimo/','mosimo/other/')),
    ('mina.js',files['mina.js']+'/* drift */'),
    ('index.html',files['index.html']+'<script src="https://doubleclick.net/x"></script>'),
 ]:
    fill({**files,k:v});reject(run)
 fill(files)
 reject(lambda:consent_output(root,b'changed',policy,browser))
 reject(lambda:consent_output(root,source,policy,b'changed'))
 assert run()==1
print('PASS: separate review, exact transition, immutable controls, route gate, 404, duplicate hook, unexpected tracking/ads, generated/source/QA drift (19 injected faults)')
