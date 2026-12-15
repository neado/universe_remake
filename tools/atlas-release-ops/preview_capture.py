"""Private visual capture. Does not stage game files, publish, or stop another preview."""
from pathlib import Path
import argparse, contextlib, fcntl, json, os, shutil, socket, stat, subprocess, time, urllib.parse, urllib.request, urllib.error, zipfile
from checkpoint import json_file, sha, snap, filesafe
BASE='http://127.0.0.1:4173'
CLOCK=time.monotonic
HERE=Path(__file__).resolve().parent
OPENER=urllib.request.build_opener(urllib.request.ProxyHandler({}))
IMAGES=['ATLAS-DRIFT-B07-01-hall.jpg','ATLAS-DRIFT-B07-02-terminal.jpg']

def request(path='/',timeout=1):
    with OPENER.open(BASE+path,timeout=timeout) as r:return r.status,r.read(65536)

def official_status():
    result=subprocess.run(['sites-preview','status','--json'],timeout=5,check=True,text=True,capture_output=True)
    return json.loads(result.stdout)

def live_probe():
    try:
        # A slow/unresponsive handler still owns its socket; don't seize it.
        url=urllib.parse.urlsplit(BASE)
        with socket.create_connection((url.hostname,url.port),timeout=1):return True
    except OSError:return False

def health(token):
    try:
        code,body=request('/healthz',1)
        return code==200 and json.loads(body).get('token')==token
    except (OSError,urllib.error.URLError,ValueError):return False

def may_start(state,listening):
    return not(state.get('launch_id') or state.get('work_listening') or listening)

def guarded_preview(site,token,record,deadline=38):
    """Only start on the verified idle shared service. Never do 'stop; start'."""
    t=CLOCK();state=official_status()
    if not may_start(state,live_probe()):raise RuntimeError('Shared preview is occupied; coordinate with its owner. No stop was attempted.')
    log=(site/'preview-start.log').open('x',encoding='utf-8')
    proc=subprocess.Popen(['sites-preview','start',str(site.resolve())],stdout=log,stderr=subprocess.STDOUT,start_new_session=True)
    log.close()
    while CLOCK()-t < deadline:
        same_health=health(token)
        reported='Sites preview running' in (site/'preview-start.log').read_text(errors='replace')
        if same_health or reported:
            # Depending on attachment, the shell can be on a different view
            # of localhost. A CLI banner is not a browser health check.
            payload={'status':'LOCAL_HEALTH_MATCH' if same_health else 'WAITING_FOR_BROWSER_HEALTH',
                'preview':BASE,'marker':token,'startupSeconds':round(CLOCK()-t,3),
                'leaseAtStartup':official_status(),'logs':'preview-start.log','ownStartPid':proc.pid}
            json_file(record,payload);return payload
        if proc.poll() not in (None,0):break
        time.sleep(.25)
    fail={'status':'BLOCKED','reason':'official browser preview/start or health timeout',
      'ageSeconds':round(CLOCK()-t,3),'log':'preview-start.log','stopAttempted':False}
    json_file(record,fail)
    raise RuntimeError(f'No verifiable preview; inspect {site.name}/preview-start.log. Do not stop a foreign lease.')

def lease_info(args):
    receipt=json.loads((args.root/'preview-receipt.json').read_bytes())
    saved=receipt.get('leaseAtStartup',{}).get('launch_id')
    now=official_status()
    owner=bool(saved and saved==now.get('launch_id') and health(receipt.get('marker')))
    return {'status':'OWNERSHIP_OBSERVED' if owner else 'UNVERIFIED_OR_FOREIGN',
      'didStop':False,'guidance':'Ask the preview owner to coordinate release manually. The official stop has no atomic launch-ID guard.'}

def global_lock_path():
    # One coordinator per OS user and reserved preview port, regardless of
    # working directory or output root. The official service lock still
    # handles cross-runtime or cross-container coordination.
    return Path('/tmp') / ('atlas-private-preview-4173-uid'+str(os.getuid())+'.lock')

@contextlib.contextmanager
def global_preview_gate():
    fd=os.open(global_lock_path(),os.O_RDWR|os.O_CREAT|os.O_NOFOLLOW,0o600)
    try:
        m=os.fstat(fd)
        if not stat.S_ISREG(m.st_mode) or m.st_uid!=os.getuid() or m.st_mode&0o077:
            raise RuntimeError('Unsafe shared preview lock file; no preview taken.')
        try:fcntl.flock(fd,fcntl.LOCK_EX|fcntl.LOCK_NB)
        except BlockingIOError as exc:raise RuntimeError('Another release operation owns this preview port.') from exc
        yield
    finally:os.close(fd)

def make_export(args):
    """One command stages a fresh, narrowly scoped capture viewer and leases preview."""
    from secrets import token_hex
    t=CLOCK()
    if sha(args.candidate)!=args.sha:raise ValueError('candidate hash mismatch')
    source=args.runtime.read_text()
    with zipfile.ZipFile(args.candidate) as z:
        raw=z.read('explore/atlas-explore.html').decode()
    if raw.count(source)!=1:raise ValueError('input runtime is not frozen candidate code')
    old='const api={createTransfer,wrapPort,install'
    if source.count(old)!=1:raise ValueError('unrecognized render export anchor; do not guess')
    if args.root.exists():raise ValueError('fresh capture directory required')
    with global_preview_gate():
        # Check before staging, then check again immediately before startup.
        if not may_start(official_status(),live_probe()):raise RuntimeError('A preview owner is already listening; leaving it untouched.')
        token=token_hex(16)
        site=args.root.resolve();web=site/'www';web.mkdir(parents=True); (site/'captures').mkdir()
        (web/'frozen-room.js').write_text(source.replace(old,'const api={makeHall,createTransfer,wrapPort,install',1))
        page=(HERE/'templates/capture.html').read_text().replace('__CANDIDATE__',args.sha[:8]).replace('__TOKEN__',token)
        (web/'index.html').write_text(page)
        shutil.copy2(args.three,web/'three.module.js')
        linked=args.three.parent/'three.core.js'
        if linked.is_file():shutil.copy2(linked,web/linked.name)
        (site/'frame-server.cjs').write_text((HERE/'templates/frame-server.cjs').read_text().replace('__TOKEN__',token))
        json_file(site/'package.json',{'name':'atlas-capture-private','private':True,'scripts':{'dev':'node frame-server.cjs'}})
        result=guarded_preview(site,token,site/'preview-receipt.json')
        result.update({'candidateSHA256':args.sha,'threeSHA256':sha(args.three),'captureRoot':site.name,
          'timingTotalSeconds':round(CLOCK()-t,3),'renderRoute':'http://localhost:4173/?capture=all'})
        json_file(site/'capture-manifest.json',result)
        return result

def jpeg_size(path):
    from struct import unpack
    a=path.read_bytes()
    if len(a)<5000 or a[:2]!=b'\xff\xd8' or a[-2:]!=b'\xff\xd9':raise ValueError('invalid JPEG')
    i=2
    while i+8<len(a):
        if a[i]!=255:break
        typ=a[i+1]; L=int.from_bytes(a[i+2:i+4],'big')
        if typ in (0xc0,0xc1,0xc2):
            h,w=unpack('>HH',a[i+5:i+9]);return w,h
        if L<2:break
        i+=L+2
    raise ValueError('JPEG dimensions not found')

def capture_verify(args):
    t=CLOCK();site=args.root
    meta=json.loads((site/'capture-manifest.json').read_bytes())
    status=json.loads((site/'captures'/'capture-evidence.json').read_bytes())
    if status.get('browserHealth')!=meta['marker']:raise ValueError('wrong private browser preview')
    rows=[]
    for fn in IMAGES:
        p=site/'captures'/fn;size=jpeg_size(p)
        if size!=(1536,864):raise ValueError('wrong capture dimensions')
        item=snap(p)
        if item['sha256']!=status['frames'][fn] or item['bytes']<5000:raise ValueError('capture proof mismatch')
        rows.append({**item,'pixels':list(size)})
    if rows[0]['sha256']==rows[1]['sha256']:raise ValueError('duplicate camera exports')
    proof={'status':'PASS','candidateSHA256':meta['candidateSHA256'],'images':rows,
        'visualOnly':True,'browserHealthVerified':True,'fullBrowserGameplay':False,'previewStartupState':meta['status'],'startupSeconds':meta['startupSeconds'],
        'browserReportedSeconds':status['browserMs']/1000,'localVerifySeconds':round(CLOCK()-t,3)}
    json_file(args.out,proof);return proof

def self_test():
    assert may_start({},False)
    assert not may_start({'launch_id':'other'},False)
    assert not may_start({'work_listening':True},False)
    assert not may_start({},True)
    for unsafe in ['/etc/passwd','../data','a/../../b','x\\y']:
        try:filesafe([unsafe])
        except ValueError:pass
        else:raise AssertionError('unsafe')
    return {'status':'PASS','cases':['refuse other preview launch','refuse live unknown listener','refuse data-path escapes']}

def main():
    p=argparse.ArgumentParser(); subs=p.add_subparsers(dest='cmd',required=True)
    def add(name,handler,files=(),text_args=()):
        parser=subs.add_parser(name);parser.set_defaults(run=handler)
        for opt in files:parser.add_argument('--'+opt,required=True,type=Path)
        for opt in text_args:parser.add_argument('--'+opt,required=True)
    add('capture',make_export,('candidate','runtime','three','root'),('sha',))
    add('lease-info',lease_info,('root',))
    add('verify-capture',capture_verify,('root','out'))
    add('self-test',lambda args:self_test())
    args=p.parse_args()
    outcome=args.run(args)
    print(json.dumps(outcome,ensure_ascii=False,indent=2),flush=True)
    if args.cmd=='capture':
        # Hang on to the official process session until the browser writes the
        # proof. Reaping the launcher early can cut a managed preview off.
        deadline=CLOCK()+75
        while CLOCK()<deadline:
            if (args.root/'captures/capture-evidence.json').exists():
                verified=argparse.Namespace(root=args.root,out=args.root/'capture-result.json')
                print(json.dumps(capture_verify(verified),ensure_ascii=False,indent=2),flush=True)
                return
            time.sleep(.25)
        json_file(args.root/'capture-timeout.json',{'status':'BLOCKED','stage':'browser health or export did not return proof','seconds':75})
        raise RuntimeError('Browser proof timed out; no success claimed and no other preview was stopped.')

if __name__=='__main__':main()
