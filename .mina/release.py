"""Compare clean builds of the deployed commit and the candidate; never publish from PRs."""
from pathlib import Path
import os, re, json, hashlib, subprocess, tempfile, shutil
from risk import scan, tree, read, RASTER, HTML, TRACK, CODE, git
from publish_guard import compare
from consent_policy import transition, consent_output, POLICY, SOURCE, BROWSER
here=Path(__file__).resolve().parent
cfg=json.loads((here/'publication.json').read_text())
base=os.environ['BASE_SHA']
head=git('rev-parse','HEAD').decode().strip()
assert re.fullmatch('[0-9a-f]{40}',base) and int(base,16)
before,after=tree(base),tree(head)
delta=sorted(p for p in before.keys()|after.keys() if before.get(p)!=after.get(p))
for p in ['.github/workflows/pages.yml']:
    if p in before:assert before[p]==after.get(p), 'Review changes in the publication contract separately: '+p
transition(before,after,lambda side,p:read(base if side=='base' else head,p))
for p in cfg['required_repo_files']:assert p in after,p
assert not (before.keys()-after.keys()),'Removed source, archive or QA file'
for p in delta:
    assert after[p][0] in ('100644','100755'),p
def build(work,ref):
    env=dict(os.environ,BASE_URL=cfg['site_url'],GITHUB_SHA=ref)
    for command in cfg['build_commands']:
        subprocess.run(command,cwd=work,env=env,check=True,timeout=300)
    out=work/cfg['public_root']
    assert (out/'index.html').is_file() and (out/'sitemap.xml').is_file()
    return out
def manifest(root):
    entries={}
    for p in root.rglob('*'):
        assert not p.is_symlink()
        if p.is_file():entries[p.relative_to(root).as_posix()]=hashlib.sha256(p.read_bytes()).hexdigest()
    return entries
def equal(a,b):
    if a!=b:raise ValueError('Build drift: '+str(sorted(k for k in a.keys()|b.keys() if a.get(k)!=b.get(k))[:10]))
def snapshot(target,src):
    for p in target.iterdir():
        if p.name=='.git':continue
        if p.is_dir():shutil.rmtree(p)
        else:p.unlink()
    shutil.copytree(src,target,dirs_exist_ok=True)
    def run(*args):return subprocess.check_output(['git',*args],cwd=target)
    run('add','-f','-A')
    run('-c','user.name=MINA QA','-c','user.email=check@example.invalid','commit','--allow-empty','-qm','release')
    return run('rev-parse','HEAD').decode().strip()
with tempfile.TemporaryDirectory(prefix='mina-release-') as temp:
    tmp=Path(temp)
    deployed=tmp/'deployed'
    git('worktree','add','--detach',str(deployed),base)
    try:
        old=build(deployed,base)
        baseline=manifest(old)
        fresh=tmp/'fresh'
        git('worktree','add','--detach',str(fresh),head)
        try:
            first=manifest(build(fresh,head))
        finally:git('worktree','remove','--force',str(fresh))
        current=build(Path.cwd(),head)
        candidate=manifest(current)
        equal(first,candidate)
        try:equal(first,{**candidate,'index.html':'fault'})
        except ValueError:print('Injected output drift rejected')
        else:raise RuntimeError('Failure injection not detected')
        assert not git('diff','HEAD','--name-only'), 'Build modified committed source'
        assert not (baseline.keys()-candidate.keys()),'Lost a deployed path'
        for p in candidate:
            ext=Path(p).suffix.lower()
            if ext in CODE|HTML|{'.json','.xml','.webmanifest'}:
                data=(current/p).read_text(encoding='utf-8-sig')
                if (TRACK.search(data) and not (cfg['analytics_mode']=='consent' and p=='mina.js')) or re.search(r'adsbygoogle|googlesyndication|doubleclick[.]net|googleadservices|connect[.]facebook[.]net',data,re.I):
                    raise ValueError('Tracking or advertising detected: '+p)
        if cfg['analytics_mode']=='consent':
            count=consent_output(current,read(head,SOURCE),read(head,POLICY),read(head,BROWSER))
            print('Reviewed guardian consent:',count,'canonical routes')
        relcfg={**cfg,'public_root':'.','required_repo_files':[],'source_mode':'static'}
        report=compare(relcfg,baseline,candidate,lambda side,p:((old if side=='base' else current)/p).read_bytes())
        assert not report['errors'],report['errors']
        target=tmp/'published'
        git('init','-q',str(target))
        left=snapshot(target,old)
        right=snapshot(target,current)
        original=Path.cwd()
        try:
            os.chdir(target)
            plan=scan(left,right,'auto',relcfg)
        finally:os.chdir(original)
        assert not plan['errors'],plan['errors']
        if cfg['public_root']=='launch-dist':
            for key in ('cases','topics','practices'):
                def ids(d):return [v['id'] for v in json.loads((d/'content.json').read_text())[key]]
                prior,post=ids(old),ids(current)
                assert set(prior)<=set(post) and len(set(post))==len(post),key
        def source_level(p):
            if p.startswith('dist/') and Path(p).suffix.lower() in CODE|RASTER|HTML and p in before and p[5:] in plan['reasons']:
                return plan['reasons'][p[5:]]
            return 4
        level=max([plan['level']]+[source_level(p) for p in delta])
        assert level in (1,2,3,4)
        assert all(p in candidate for p in cfg['live_samples'])
        plan.update(level=level,base=base,head=head,source_changes=delta,files=len(candidate))
        for key in ['html','images']:plan[key]=[str(Path(cfg['public_root'])/p) for p in plan[key]]
        for p in plan['images']:
            from PIL import Image
            with Image.open(p) as image:image.load()
        for name,obj in [('mina-risk',plan),('mina-publication-report',report)]:
            (Path(os.environ['RUNNER_TEMP'])/(name+'.json')).write_text(json.dumps(obj,ensure_ascii=False,indent=2))
        print(cfg['analytics_mode'],'L',level,'published',len(baseline),'candidate',len(candidate),'clean builds identical')
        with open(os.environ['GITHUB_OUTPUT'],'a') as f:print('level='+str(level),file=f)
        with open(os.environ['GITHUB_STEP_SUMMARY'],'a') as f:print(f"L{level}  {base} → {head}  {len(candidate)} files, validated {cfg['analytics_mode']} policy, no advertising",file=f)
    finally:git('worktree','remove','--force',str(deployed))
