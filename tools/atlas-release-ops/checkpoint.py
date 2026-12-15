"""Private source/build checkpoint; no upload or repository writes."""
from pathlib import Path
import argparse, hashlib, json, subprocess, time, zipfile, tarfile, os
CLOCK=time.monotonic

def sha(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()

def snap(p):return {'name':p.name,'bytes':p.stat().st_size,'sha256':sha(p)}

def json_file(p, d):
    p.parent.mkdir(parents=True,exist_ok=True)
    with p.open('x',encoding='utf-8') as f:json.dump(d,f,ensure_ascii=False,indent=2);f.write('\n')

def run(cmd,limit=60,**kw):
    return subprocess.run([str(s) for s in cmd],check=True,timeout=limit,text=True,capture_output=True,**kw).stdout

def filesafe(names):
    for n in names:
        p=Path(n)
        if not n or p.is_absolute() or '..' in p.parts or '\\' in n:raise ValueError('unsafe archive path')

def zip_hashes(path):
    with zipfile.ZipFile(path) as z:
        names=z.namelist();filesafe(names)
        if len(names)!=len(set(names)) or z.testzip():raise ValueError('corrupt or duplicate ZIP member')
        return {name:hashlib.sha256(z.read(name)).hexdigest() for name in names}

def tar_safe(p,out=None):
    with tarfile.open(p,'r:gz') as t:
        filesafe(t.getnames())
        if any(not(m.isfile() or m.isdir()) for m in t.getmembers()):raise ValueError('non-file in portable source')
        if out:t.extractall(out,filter='data')

def compare(p,expected):
    got=snap(p)
    for key in ('bytes','sha256'):
        if got[key]!=expected[key]:raise ValueError(f'{p.name}: {key} does not match manifest')
    return got

def checkpoint(args):
    """Seal local evidence before doing any network upload. Receipts are separate."""
    t=CLOCK()
    paths={k:getattr(args,k).resolve() for k in ('base','candidate','source','evidence')}
    files={name:snap(p) for name,p in paths.items()}
    base,candidate=map(zip_hashes,(paths['base'],paths['candidate']))
    tar_safe(paths['source'])
    proof=json.loads(paths['evidence'].read_bytes())
    if proof.get('status')!='PASS':raise ValueError('cannot seal failed quick gate evidence')
    if base.keys()!=candidate.keys():raise ValueError('unexpected archive membership change')
    payload={'schema':1,'files':files,'changedMembers':[k for k in base if base[k]!=candidate[k]],
      'candidateMembers':candidate,'scope':['quick-gates only','browser/manual checks separately recorded'],
      'timingSeconds':round(CLOCK()-t,3)}
    json_file(args.out,payload)
    return payload

def restore(args):
    """Prove byte-level restore, rebuilt member equivalence and new gate results."""
    t=CLOCK();ref=json.loads(args.manifest.read_bytes());times={}
    for kind in ('candidate','source'):
        row=ref['files'][kind]; compare(args.restored/row['name'],row)
    compare(args.base,ref['files']['base'])
    cand=args.restored/ref['files']['candidate']['name']
    src=args.restored/ref['files']['source']['name']
    assert zip_hashes(cand)==ref['candidateMembers']
    times['validated_download_and_members']=round(CLOCK()-t,3)
    args.work.mkdir(parents=True)
    tar_safe(src,args.work)
    if 'evidence' in ref['files']:
        old=args.work/ref['files']['evidence']['name'];compare(old,ref['files']['evidence'])
    rebuilt=args.work/'rebuilt.zip'
    tbuild=CLOCK()
    b=run(['python3',args.work/'rebuild-src/rebuild.py',args.base.resolve(),rebuilt],70)
    after=zip_hashes(rebuilt)
    if after!=ref['candidateMembers']:raise ValueError('reconstructed ZIP members differ')
    times['rebuild_and_member_comparison']=round(CLOCK()-tbuild,3)
    start=CLOCK()
    original=args.work/'rebuild-src/check.mjs'
    fixed=original.read_text()
    imp="../../atlas-arrival-work/node_modules/three/build/three.module.js"
    count=fixed.count(imp)
    if count>1:raise ValueError('ambiguous original checker import')
    harness=original
    env={**os.environ,'ATLAS_THREE_MODULE':str(args.three.resolve())}
    if count==1:
        harness=original.with_name('check-restored.mjs')
        harness.write_text(fixed.replace(imp,args.three.resolve().as_uri(),1))
    test=run(['node',harness,args.base.resolve(),rebuilt],45,env=env)
    gates=json.loads(test)
    if gates.get('status')!='PASS':raise ValueError('fresh quick gate failed')
    times['fresh_quick_gate']=round(CLOCK()-start,3)
    payload={'status':'PASS','libraryReceipt':ref.get('libraryReceipt'),'restoredOriginal':snap(cand),'restoredCheckpoint':snap(src),
      'rebuildMembersIdentical':len(after),'rebuildArchiveSHA256':sha(rebuilt),'browserGameplay':False,'timingSeconds':times,
      'freshGate':gates,'testDependency':snap(args.three),'testSourceSHA256':sha(original),'testRelocation':'dependency override only' if count==0 else 'only the Three.js import path is rebased','rebuild':json.loads(b)}
    json_file(args.out,payload); return payload


if __name__=='__main__':
    p=argparse.ArgumentParser(description='Seal and rehearse an independent private ATLAS checkpoint')
    sub=p.add_subparsers(dest='cmd',required=True)
    for cmd,handler,options in [
      ('freeze',checkpoint,('base','candidate','source','evidence','out')),
      ('restore',restore,('manifest','restored','base','work','out','three')),
    ]:
        q=sub.add_parser(cmd);q.set_defaults(run=handler)
        for opt in options:q.add_argument('--'+opt,required=True,type=Path)
    args=p.parse_args();print(json.dumps(args.run(args),ensure_ascii=False,indent=2))
