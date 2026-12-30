"""Offline-only browser acceptance of the guardian consent contract."""
from pathlib import Path
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
import json,os,re
root=Path('launch-dist').resolve()
manifest=json.loads((root/'.launch-manifest.json').read_text())
origin='https://djnaoyaman.github.io'
prefix='/mosimo/'
allowed={prefix+x['path'] for x in manifest['pages']}
field={'site_id':'mosimo','site_category':'education','content_group':'site','page_location':origin+prefix,'page_title':'MINA / mosimo','page_referrer':'','send_to':'G-H8FLV1B8H1'}
def pv(page):
    return page.evaluate("() => (window.dataLayer||[]).map(a=>Array.from(a)).filter(a=>a[0]==='event').map(a=>[a[1],a[2]])")
def assert_shared(page,expected,case):
    # The common keys are tab-wide across MINA's same-origin public paths.
    # Ordinary input/query exclusion and refusals must not become production state.
    found=page.evaluate('''() => [sessionStorage.getItem("mina:preview"),
      sessionStorage.getItem("mina:production"),localStorage.getItem("mina:production")]''')
    assert found[:2]==(['1','1'] if expected else [None,None]),(case,found)
    # Only an explicitly pre-existing durable marker may remain. No new one is written by the loader.
    if case not in ('localStorage.setItem("mina:production","1")',):
        assert found[2] is None,(case,found)
def init(ctx,grant=False,extra=''):
    # Never use a live request. The origin is virtual and all network is fulfilled or aborted.
    ctx.add_init_script("Object.defineProperty(navigator,'webdriver',{get:()=>false,configurable:true});"+("localStorage.setItem('mina:consent:mosimo:v1','guardian-granted');" if grant else '')+extra)
def suite(engine,width):
    launch={'executable_path':'/tmp/chromium','args':['--no-sandbox']} if engine.name=='chromium' and os.environ.get('MINA_LOCAL_CHROMIUM') else {}
    br=engine.launch(**launch)
    def context(grant=False,extra=''):
        ctx=br.new_context(viewport={'width':width,'height':840},user_agent='Mozilla/5.0 MINA isolated browser',service_workers='block',reduced_motion='reduce')
        requests=[]
        def serve(route):
            u=urlsplit(route.request.url)
            if u.netloc=='www.googletagmanager.com':
                requests.append(route.request.url)
                return route.fulfill(status=200,content_type='application/javascript',body='/* offline simulated GTM */')
            if u.netloc!='djnaoyaman.github.io' or not u.path.startswith(prefix):
                requests.append(route.request.url); return route.abort()
            path=(root/unquote(u.path[len(prefix):])).resolve()
            if path.is_dir():path=path/'index.html'
            if not path.is_relative_to(root) or not path.is_file():return route.fulfill(status=404,body='Missing')
            return route.fulfill(path=path)
        ctx.route('**/*',serve);init(ctx,grant,extra);return ctx,requests
    def go(page,path):
        page.goto(origin+path,wait_until='load',timeout=15000)
        page.wait_for_function("() => !!window.__minaMosimo && !document.querySelector('main .loading')",timeout=8000)
        page.wait_for_timeout(50)
    ctx,requests=context()
    page=ctx.new_page()
    go(page,prefix)
    assert not pv(page) and not requests
    assert_shared(page,False,'before guardian consent')
    page.locator('[data-mina-settings]').click()
    page.locator('[data-mina-yes]').click()
    page.wait_for_function("() => window.dataLayer && window.dataLayer.some(x => x[0]==='event')")
    assert pv(page)==[['page_view',field]]
    page.wait_for_timeout(100);assert len(requests)==1
    page.evaluate("location.hash='#/sources'")
    page.wait_for_function("() => location.pathname.endsWith('/sources/')")
    page.wait_for_timeout(100)
    assert pv(page)==[['page_view',field],['page_view',field]]
    page.locator('#record-search').fill('private-synthetic-token')
    assert len(pv(page))==2
    assert_shared(page,False,'ordinary input and SPA')
    page.locator('[data-mina-settings]').click();page.locator('[data-mina-no]').click()
    assert page.evaluate("localStorage.getItem('mina:consent:mosimo:v1')")=='denied'
    assert_shared(page,False,'guardian refusal')
    assert page.evaluate("window['ga-disable-G-H8FLV1B8H1']") is True
    page.locator('[data-mina-settings]').click();page.locator('[data-mina-yes]').click()
    assert len(pv(page))==2 and len(requests)==1
    go(page,prefix)
    assert pv(page)==[['page_view',field]]
    ctx.close()
    # Reload every canonical document with guardian grant; metadata must remain generic.
    ctx,requests=context(True);page=ctx.new_page()
    for path in sorted(allowed):
        go(page,path)
        assert pv(page)==[['page_view',field]],path
    ctx.close()
    # Precise exclusions, including case-insensitive debug flags after SPA erases query.
    cases=[
      ('?PREVIEW=1','',True),('?gtm_preview=1','',True),('?gtm_auth=1','',True),
      ('?q=private-synthetic-token','',False),('#/sources?preview=1','',True),
      ('','localStorage.setItem("mina:production","1")',True),
      ('','localStorage.setItem("analytics_consent","denied")',False),
      ('','Object.defineProperty(navigator,"globalPrivacyControl",{get:()=>true})',False),
      ('','Object.defineProperty(navigator,"doNotTrack",{get:()=>"1"})',False),
      ('','Object.defineProperty(navigator,"webdriver",{get:()=>true})',False),
      ('?via=test','',True),('?MINA_INTERNAL=1','',True),('?MINA%3APRODUCTION=1','',True),
      ('?preview=1#%broken','',True),
      ('?mina_no_track=1','',False),('#/sources%3Fmina_no_track%3D1','',False),
      ('?search=private-synthetic-token','',False),('?via=visitor','',False),
      ('#/sources%3Fq%3Dprivate-synthetic-token','',False),
      ('?analytics_consent=denied','',False),('#/sources?analytics_consent=denied','',False),
      ('?mina%3Apreview=1','',True),('#/sources?MINA%3APRODUCTION=1','',True),
      ('#mina:preview','',True),('#mina:opt-out','',False),
    ]
    for suffix,extra,shared in cases:
        ctx,requests=context(True,extra);page=ctx.new_page()
        page.goto(origin+prefix+suffix,wait_until='load');page.wait_for_timeout(350)
        assert not pv(page) and not requests,(suffix,extra)
        assert_shared(page,shared,extra or suffix)
        page.evaluate("location.hash='#/about'");page.wait_for_timeout(250)
        assert not pv(page) and not requests,(suffix,extra)
        assert_shared(page,shared,extra or suffix)
        ctx.close()
    # Case-insensitive/trimmed old flags, and persistence after a transient production
    # marker is removed. Set the marker on the first real page only, not after reload.
    extra_cases=[
        ('localStorage.setItem("MINA:PRODUCTION"," TRUE ")','localStorage.removeItem("MINA:PRODUCTION")'),
        ('sessionStorage.setItem("MINA:PREVIEW","yes")','sessionStorage.removeItem("MINA:PREVIEW")'),
        ('sessionStorage.setItem("MINA:PREVIEW:ONE","yes")','sessionStorage.removeItem("MINA:PREVIEW:ONE")'),
        ('localStorage.setItem("mina.kikizake.internal","on")','localStorage.removeItem("mina.kikizake.internal")'),
        ('localStorage.setItem("SANREI_ANALYTICS_DEBUG","1")','localStorage.removeItem("SANREI_ANALYTICS_DEBUG")'),
        ('document.cookie="MINA:PREVIEW=TRUE;path=/mosimo/"','document.cookie="MINA:PREVIEW=;Max-Age=0;path=/mosimo/"'),
        ('window.__MINA_INTERNAL__=true','delete window.__MINA_INTERNAL__'),
        # Do not short-circuit the production marker when the refusal is also present.
        ('localStorage.setItem("ANALYTICS_CONSENT"," DENIED ");sessionStorage.setItem("MINA_TEST","TRUE")',
         'localStorage.removeItem("ANALYTICS_CONSENT");sessionStorage.removeItem("MINA_TEST")'),
    ]
    for setup,clear in extra_cases:
        extra='if(!sessionStorage.getItem("mina:synthetic-fixture-once")){'+setup+';sessionStorage.setItem("mina:synthetic-fixture-once","1")}'
        ctx,requests=context(True,extra);page=ctx.new_page()
        go(page,prefix)
        assert not pv(page) and not requests,setup
        assert page.evaluate('sessionStorage.getItem("mina:mosimo:exclude")')=='1',setup
        assert_shared(page,True,setup)
        page.evaluate(clear)
        page.evaluate("location.hash='#/about'");page.wait_for_timeout(250)
        assert not pv(page) and not requests,setup
        page.reload(wait_until='load');page.wait_for_timeout(350)
        assert not pv(page) and not requests,setup
        assert_shared(page,True,setup)
        ctx.close()
    for extra in ('localStorage.setItem("ANALYTICS_CONSENT"," DENIED ")',
                  'sessionStorage.setItem("MINA:OPT-OUT"," YES ")',
                  'localStorage.setItem("ANALYTICS:CONSENT"," DENIED ")',
                  'sessionStorage.setItem("MINA:OPT-OUT:ONE"," YES ")',
                  'document.cookie="MINA_NO_TRACK=TRUE;path=/mosimo/"',
                  'window["GA-DISABLE-G-LEGACY"]=true',
                  'Object.defineProperty(navigator,"doNotTrack",{get:()=>"TRUE"})',
                  'Object.defineProperty(navigator,"userAgent",{get:()=>"ChatGPT-User"})',
                  'Object.defineProperty(navigator,"userAgent",{get:()=>"Google-InspectionTool"})'):
        ctx,requests=context(True,extra);page=ctx.new_page();go(page,prefix)
        assert not pv(page) and not requests,extra
        page.locator('[data-mina-settings]').click()
        assert page.locator('[data-mina-yes]').is_disabled(),extra
        assert_shared(page,False,extra)
        ctx.close()
    for suffix in ('#release=preview','#analytics=0','#previewabc','#/about&previewabc','#/about&testfoo','#/PREVIEW','#/test','#/qa','#release%3Dpreview','#/%70review','#%broken','#/sources%3Fpreview%3D1'):
        ctx,requests=context(True);page=ctx.new_page()
        page.goto(origin+prefix+suffix,wait_until='load');page.wait_for_timeout(250)
        assert not pv(page) and not requests,suffix
        assert page.evaluate('sessionStorage.getItem("mina:mosimo:exclude")')=='1',suffix
        assert_shared(page,suffix!='#%broken',suffix)
        page.evaluate("location.hash='#/about'");page.wait_for_timeout(250)
        assert not pv(page) and not requests,suffix
        page.reload(wait_until='load');page.wait_for_timeout(350)
        assert not pv(page) and not requests,suffix
        assert_shared(page,suffix!='#%broken',suffix)
        ctx.close()
    # An escaped reader value is still one value; it must not become a production flag.
    # Conversely, valid explicit keys must survive even with partially escaped/malformed fragments.
    for suffix,shared in (
        ('#%70review?x=1',True),('#%broken?preview=1',True),
        ('?preview=1#%broken',True),('#q=foo%26preview%3D1',False),
        ('#q=foo%3Fpreview%3D1',False),('#q=foo?preview=1',False),
        # Colon namespaces and a mixed encoded path separator remain shared QA
        # state even after the local lock is deliberately removed and reloaded.
        ('?mina:preview:one=1',True),('?MINA%3APRODUCTION%3AONE=1',True),
        ('?mina:qa:one=1',True),('?mina:test:one=1',True),('?mina:debug:one=1',True),
        ('?analytics:debug=1',True),('?release:preview=1',True),('?gtm:preview=1',True),
        ('#x%3Fpreview%3Aone=1',True),('#/sources%3FMINA%3APREVIEW%3AONE=1',True),
        ('#x%3Fpreview%3Aone%3D1',True),('#x%3Fq=foo%26preview%3D1',False),
        ('#q=foo%3Fpreview%3Aone=1',False),('#x?q=foo%3Fpreview%3Aone=1',False),
        ('#x%3Fq%3Dfoo%26preview%3D1&something=1',False),
        ('#x%3Fq%3Dfoo%26preview%3D1&preview%3Aone=1',True),
        ('#x%3Fq%3Dfoo%2526preview%253D1',False),
        ('?analytics%3Aconsent=denied',False),('?mina%3Aopt-out%3Aone=1',False),
        ('#x%3Fanalytics%3Aconsent=denied',False),('#x%3Fmina%3Aopt-out%3Aone=1',False),
        ('#art-stars?keyword=qa',False),('#/sources%3Fmina%3Apreview%3D1',True),
        ('#/sources%3Fanalytics_consent%3Ddenied',False),('#%6dina%3Apreview%3D1',True)):
        ctx,requests=context(True);page=ctx.new_page()
        page.goto(origin+prefix+suffix,wait_until='load');page.wait_for_timeout(350)
        assert not pv(page) and not requests,suffix
        assert_shared(page,shared,suffix)
        page.evaluate("location.hash='#/about'");page.wait_for_timeout(250)
        if shared:
            page.evaluate('sessionStorage.removeItem("mina:mosimo:exclude")')
        go(page,prefix)
        assert not pv(page) and not requests,suffix
        assert_shared(page,shared,suffix)
        ctx.close()
    ctx,requests=context(True);page=ctx.new_page();page.goto(origin+prefix+'404.html')
    assert not pv(page) and not requests and page.locator('[data-mina-settings]').count()==0
    ctx.close()
    br.close();print(engine.name,width,'89 canonical views, 85 exclusion cases (including 51 remove/reload), shared-session production vs ordinary/refusal separation, 404, withdrawal/regrant, generic PV only PASS',flush=True)
with sync_playwright() as pw:
    mode=os.environ.get('MINA_ENGINE','both')
    if mode in ('chromium','both'):suite(pw.chromium,1366)
    if mode in ('webkit','both'):suite(pw.webkit,390)
