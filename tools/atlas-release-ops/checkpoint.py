"""Private B07 checkpoint verification. Restoring data never runs archive code."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import shutil
import stat
import tarfile
import time
import zipfile

CLOCK=time.monotonic
ENTRY='explore/atlas-explore.html'
RECIPE='rebuild-src/rebuild.py'
CHECKER='rebuild-src/check.mjs'
SOURCE_FILES=frozenset({RECIPE,CHECKER,'rebuild-src/README.md',
    'rebuild-src/b07-runtime.js','recovered-manifest.json','recovered-test.json'})
SOURCE_DIRS=frozenset({'rebuild-src'})
CHECKS=('savedA03ActualTrainAndCamera','B07Geometry','actionGuards',
    'noNewStorageOrNetwork','originalA03CameraEqual')

def digest_bytes(data):
    return hashlib.sha256(data).hexdigest()

def sha(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()

def safe_basename(name):
    if not isinstance(name,str) or name in ('','.','..') or '/' in name or '\\' in name or any(ord(x)<32 for x in name):
        raise ValueError('untrusted artifact basename')
    return name

def regular(p):
    if p.is_symlink() or not p.is_file():raise ValueError('expected a real regular file')
    return p

def snap(p):
    p=regular(p);return {'name':safe_basename(p.name),'bytes':p.stat().st_size,'sha256':sha(p)}

def json_file(p,d):
    p.parent.mkdir(parents=True,exist_ok=True)
    with p.open('x',encoding='utf-8') as f:json.dump(d,f,ensure_ascii=False,indent=2);f.write('\n')

def filesafe(names):
    for n in names:
        p=PurePosixPath(n)
        if not n or '\\' in n or p.is_absolute() or '..' in p.parts or any(ord(x)<32 for x in n):
            raise ValueError('untrusted archive path')

def sha256_value(s):
    if not isinstance(s,str) or len(s)!=64 or any(c not in '0123456789abcdef' for c in s):
        raise ValueError('expected an independently trusted SHA-256')
    return s

def read_trusted(path,expected):
    expected=sha256_value(expected);b=regular(path).read_bytes()
    if digest_bytes(b)!=expected:raise ValueError('trusted input SHA-256 mismatch')
    return json.loads(b)

def zip_hashes(path):
    with zipfile.ZipFile(regular(path)) as z:
        rows=z.infolist()
        keys=[PurePosixPath(r.filename).as_posix().casefold() for r in rows]
        filesafe(r.filename for r in rows)
        if len(keys)!=len(set(keys)) or any(stat.S_ISLNK(r.external_attr>>16) for r in rows) or z.testzip():
            raise ValueError('ZIP duplicate, link, or CRC error')
        return {r.filename:digest_bytes(z.read(r)) for r in rows}

def member_digest(rows):
    return digest_bytes(json.dumps(rows,sort_keys=True,separators=(',',':'),ensure_ascii=True).encode())

def inspect_tar(path, destination=None):
    """Validate *all* entries before extraction. Never applies tar permissions."""
    with tarfile.open(regular(path),'r:gz') as t:
        rows=t.getmembers()
        filesafe(r.name for r in rows)
        keys=[PurePosixPath(r.name).as_posix().casefold() for r in rows]
        if len(keys)!=len(set(keys)):raise ValueError('duplicate TAR member')
        for m in rows:
            if m.name!=PurePosixPath(m.name).as_posix():raise ValueError('noncanonical TAR member')
            if m.isdir() and m.name in SOURCE_DIRS:continue
            if m.type not in (tarfile.REGTYPE,tarfile.AREGTYPE) or m.name not in SOURCE_FILES or not 0 < m.size <= 2_000_000:
                raise ValueError('unapproved TAR member or type')
        content={r.name:digest_bytes(t.extractfile(r).read()) for r in rows if r.type in (tarfile.REGTYPE,tarfile.AREGTYPE)}
        if content.keys()!=SOURCE_FILES:raise ValueError('incomplete TAR allowlist')
        if destination:
            destination.mkdir(parents=False)
            for name in sorted(content):
                out=destination/name;out.parent.mkdir(parents=True,exist_ok=True)
                with t.extractfile(name) as f, out.open('xb') as g:shutil.copyfileobj(f,g)
                if sha(out)!=content[name]:raise ValueError('extracted bytes differ')
        return content

def contract_ok(c):
    fields={'schema','baseSHA256','candidateSHA256','sourceSHA256','recipeSHA256','checkerSHA256','allowedChanges'}
    if c.keys()!=fields or c['schema']!=2:raise ValueError('unsupported release contract schema')
    for name in fields-{'schema','allowedChanges'}:sha256_value(c[name])
    changes=c['allowedChanges']
    if not isinstance(changes,dict) or set(changes)!={ENTRY}:raise ValueError('only the frozen B07 Explore entry may change')
    row=changes[ENTRY]
    if row.keys()!={'beforeSHA256','afterSHA256'} or row['beforeSHA256']==row['afterSHA256']:
        raise ValueError('expected two distinct entry fingerprints')
    for value in row.values():sha256_value(value)

def verify_inputs(c,contract_sha,base,candidate,source):
    contract_ok(c);sha256_value(contract_sha)
    records={key:snap(p) for key,p in {'base':base,'candidate':candidate,'source':source}.items()}
    for key in records:
        if records[key]['sha256']!=c[key+'SHA256']:raise ValueError(key+' SHA does not match independent contract')
    before,after=zip_hashes(base),zip_hashes(candidate)
    if before.keys()!=after.keys():raise ValueError('archive members added or removed')
    delta={name:{'beforeSHA256':digest,'afterSHA256':after[name]} for name,digest in before.items() if digest!=after[name]}
    if delta!=c['allowedChanges']:raise ValueError('member delta is outside the approved allowlist')
    source_members=inspect_tar(source)
    if source_members[RECIPE]!=c['recipeSHA256'] or source_members[CHECKER]!=c['checkerSHA256']:
        raise ValueError('unapproved recipe/checker in source archive')
    wanted={'contractSHA256':contract_sha,'baseSHA256':c['baseSHA256'],
            'candidateSHA256':c['candidateSHA256'],'sourceSHA256':c['sourceSHA256'],
            'checkerSHA256':c['checkerSHA256'],'candidateMembersSHA256':member_digest(after)}
    return records,after,source_members,wanted

def gate_ok(path,wanted):
    row=json.loads(regular(path).read_bytes())
    if set(row)!={'schema','status','inputs','checks','scope'} or row['schema']!=2 or row['status']!='PASS' or row['inputs']!=wanted:
        raise ValueError('QA inputs do not bind to approved candidate/source')
    if row['scope']!='bounded automatic gameplay checks only' or set(row['checks'])!=set(CHECKS):
        raise ValueError('unknown QA scope')
    if any(value is not True for value in row['checks'].values()):raise ValueError('required QA check has not passed')
    return row

def freeze(args):
    start=CLOCK();c=read_trusted(args.contract,args.expect_contract_sha)
    files,after,src,wanted=verify_inputs(c,args.expect_contract_sha,args.base,args.candidate,args.source)
    gate=gate_ok(args.evidence,wanted)
    files['evidence']=snap(args.evidence)
    manifest={'schema':2,'contract':c,'contractSHA256':args.expect_contract_sha,'files':files,
       'candidateMembers':after,'sourceMembers':src,'qa':gate,'timingSeconds':round(CLOCK()-start,3)}
    json_file(args.out,manifest)
    return {'status':'SEALED','manifest':snap(args.out),'changedMembers':sorted(c['allowedChanges']),'seconds':manifest['timingSeconds']}

def restore(args):
    start=CLOCK()
    m=read_trusted(args.manifest,args.expect_manifest_sha)
    if not isinstance(m,dict) or m.get('schema')!=2 or set(m.get('files',{}))!={'base','candidate','source','evidence'}:
        raise ValueError('unsupported frozen manifest')
    for row in m['files'].values():
        safe_basename(row['name']);sha256_value(row['sha256'])
    if args.restored.is_symlink() or not args.restored.is_dir():raise ValueError('invalid restored source directory')
    pulled={k:regular(args.restored/m['files'][k]['name']) for k in ('candidate','source')}
    for key,p in {'evidence':args.evidence,'base':args.base,**pulled}.items():
        if snap(p)!=m['files'][key]:raise ValueError(key+' restored artifact mismatch')
    files,after,source,wanted=verify_inputs(m['contract'],m['contractSHA256'],args.base,pulled['candidate'],pulled['source'])
    if after!=m['candidateMembers'] or source!=m['sourceMembers'] or gate_ok(args.evidence,wanted)!=m['qa']:
        raise ValueError('rehydration checks do not match fixed manifest')
    if args.work.exists() or args.work.is_symlink():raise ValueError('restore directory must be new')
    args.work.mkdir(parents=False)
    inspect_tar(pulled['source'],args.work/'sources')
    for key in ('source','candidate'):
        with pulled[key].open('rb') as f,(args.work/pulled[key].name).open('xb') as dest:shutil.copyfileobj(f,dest)
        if snap(args.work/pulled[key].name)!=files[key]:raise ValueError('materialized artifact differs')
    payload={'status':'PASS','restoredMembers':len(source),'verifiedCandidateMembers':len(after),
        'manifestSHA256':args.expect_manifest_sha,'executedBundleCode':False,'timingSeconds':round(CLOCK()-start,3)}
    json_file(args.out,payload)
    return payload

if __name__=='__main__':
    p=argparse.ArgumentParser(description='Independently pin and restore an ATLAS B07 checkpoint without executing it')
    sub=p.add_subparsers(dest='cmd',required=True)
    for cmd,handler,paths,pin in [
      ('freeze',freeze,('base','candidate','source','evidence','contract','out'),'expect-contract-sha'),
      ('restore',restore,('manifest','restored','base','evidence','work','out'),'expect-manifest-sha'),
    ]:
        q=sub.add_parser(cmd);q.set_defaults(run=handler)
        for opt in paths:q.add_argument('--'+opt,required=True,type=Path)
        q.add_argument('--'+pin,required=True)
    args=p.parse_args();print(json.dumps(args.run(args),ensure_ascii=False,indent=2))
