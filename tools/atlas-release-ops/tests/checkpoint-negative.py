from pathlib import Path
from tempfile import TemporaryDirectory
import argparse,io,json,sys,tarfile,zipfile
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import checkpoint as c
results=[]
def expect(name,match,action):
    try:action()
    except ValueError as e:
        if match not in str(e):raise
        results.append(name)
    else:raise AssertionError(name+' was accepted')
def renderzip(p,rows):
    with zipfile.ZipFile(p,'w') as z:
        for name,body in rows.items():z.writestr(name,body)
def rendertar(p,duplicate=False):
    with tarfile.open(p,'w:gz') as t:
        for name in sorted(c.SOURCE_FILES)+([c.RECIPE] if duplicate else []):
            data=b'fail("a restored probe must never execute")\n'
            entry=tarfile.TarInfo(name);entry.size=len(data);t.addfile(entry,io.BytesIO(data))
with TemporaryDirectory() as tmp:
    tmp=Path(tmp);base=tmp/'base.zip';candidate=tmp/'candidate.zip';extra=tmp/'extra.zip'
    src=tmp/'source.tar.gz';dupe=tmp/'dupe.tar.gz'
    art={c.ENTRY:b'<html>allowed clean candidate</html>','screen.css':b'baseline'}
    renderzip(base,{**art,c.ENTRY:b'old baseline'})
    renderzip(candidate,art)
    renderzip(extra,{**art,'screen.css':b'unexpected same-name file change'})
    rendertar(src);rendertar(dupe,True)
    near=c.inspect_tar(src)
    contract={'schema':2,'baseSHA256':c.sha(base),'candidateSHA256':c.sha(candidate),'sourceSHA256':c.sha(src),
       'recipeSHA256':near[c.RECIPE],'checkerSHA256':near[c.CHECKER],
       'allowedChanges':{c.ENTRY:{'beforeSHA256':c.digest_bytes(b'old baseline'),'afterSHA256':c.digest_bytes(art[c.ENTRY])}}}
    pin=tmp/'approved.json';c.json_file(pin,contract)
    wrong=c.sha(pin)
    expect('wrong candidate under a valid path','candidate SHA',lambda:c.verify_inputs(contract,wrong,base,extra,src))
    expect('correctly pinned archive with extra same-name file change','allowlist',
       lambda:c.verify_inputs({**contract,'candidateSHA256':c.sha(extra)},wrong,base,extra,src))
    expect('duplicate regular TAR member rejected before extraction','duplicate TAR',lambda:c.inspect_tar(dupe,tmp/'dupe'))
    assert not (tmp/'dupe').exists()
    expect('independent manifest SHA required before reading package metadata','trusted input',lambda:c.read_trusted(pin,'0'*64))
    expect('unsafe extracted manifest basename','basename',lambda:c.safe_basename('../outside.zip'))
    _,_,_,bound=c.verify_inputs(contract,wrong,base,candidate,src)
    good={'schema':2,'status':'PASS','checks':{key:True for key in c.CHECKS},
          'inputs':bound,'scope':'bounded automatic gameplay checks only'}
    bad=tmp/'stale.json'
    c.json_file(bad,{**good,'inputs':{**bound,'candidateSHA256':c.sha(extra)}})
    expect('old PASS cannot be relabeled to new candidate','QA inputs',lambda:c.gate_ok(bad,bound))
    proof=tmp/'qa.json';c.json_file(proof,good)
    manifest=tmp/'sealed.json'
    c.freeze(argparse.Namespace(contract=pin,expect_contract_sha=wrong,base=base,candidate=candidate,source=src,evidence=proof,out=manifest))
    recovered=c.restore(argparse.Namespace(manifest=manifest,expect_manifest_sha=c.sha(manifest),restored=tmp,base=base,
       evidence=proof,work=tmp/'restore',out=tmp/'restore-proof.json'))
    assert recovered['executedBundleCode'] is False
    assert (tmp/'restore/sources'/c.RECIPE).read_bytes().startswith(b'fail(')
    results.append('data-only restore never executes even a correctly pinned recipe')
print(json.dumps({'status':'PASS','cases':results}))
