"""Replay solely with visible native controls. Browser may be shared only under an external permit."""
import argparse,json,os,hashlib,math,base64,subprocess,tempfile,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from PIL import Image
p=argparse.ArgumentParser();p.add_argument('frozen',type=Path);p.add_argument('output',type=Path);p.add_argument('--chromium',type=Path,required=True);p.add_argument('--baseline',action='store_true');p.add_argument('--movie',action='store_true');a=p.parse_args();art=a.frozen.resolve();out=a.output.resolve();out.mkdir(exist_ok=True,parents=True)
H=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
r={'route':'deep-approach:ori-moon','products':{k:H(art/k) for k in ['atlas-drift.html','explore/atlas-explore.html']},'frames':[],'checks':{},'pageErrors':[],'glErrors':[]}
r['build']=hashlib.sha256(''.join(f'{k} {v}\n' for k,v in r['products'].items()).encode()).hexdigest()
def save():(out/'capture-report.json').write_text(json.dumps(r,indent=2,ensure_ascii=False)+'\n')
def check(k,v):r['checks'][k]=v;save();print('CHECK',k,str(v)[:180],flush=True)
status="""()=>{const s=window.__ATLAS_EXPLORE__.getStatus();return {active:s.wonderDiveActive,id:s.wonderDiveBodyId,sys:s.systemId,cam:s.cameraMode,pos:s.pos,focus:document.activeElement?.id||document.activeElement?.dataset?.nativeFlightAction||document.activeElement?.tagName}}"""
A='[data-native-flight-action="{}"]'
def ctl(k):return page.locator(A.format(k))
def two():page.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
def rd():return json.loads(hud.get_attribute('data-renderer-state'))
def pose():return json.loads(hud.get_attribute('data-held-camera'))
def guide(target):
    item=page.locator(f'[data-body-id="{target}"]')
    if not item.is_visible():page.keyboard.press('g')
    expect(item).to_be_visible();item.scroll_into_view_if_needed();return item
def enter(item,target):
    item.locator('strong').click();page.wait_for_function('(id)=>window.__ATLAS_EXPLORE__.getStatus().wonderDiveBodyId===id',arg=target)
def phase(i):
    # Range keys are standard, user-operable slider commands. Never inject game state.
    slider=ctl('scrub');slider.press('Home');cur=int(slider.input_value())
    if cur!=0:raise RuntimeError(('Home',cur))
    for _ in range(i//10):slider.press('PageUp')
    cur=int(slider.input_value())
    for _ in range(abs(cur-i)):slider.press('ArrowRight' if cur<i else 'ArrowLeft')
    assert int(slider.input_value())==i
    if hud.get_attribute('data-held')!='true': slider.press('ArrowRight');slider.press('ArrowLeft')
    page.wait_for_function('(i)=>JSON.parse(document.querySelector("[data-native-flight]").dataset.rendererState).opticalCamera?.phase===i/100',arg=i)
    two();two();assert hud.get_attribute('data-held')=='true'
def snap(key,cap):
    two();cdp=page.context.new_cdp_session(page)
    try:png=cdp.send('Page.captureScreenshot',{'format':'png','fromSurface':True,'captureBeyondViewport':False,'optimizeForSpeed':True})['data']
    finally:cdp.detach()
    f=out/(key+'.png');f.write_bytes(base64.b64decode(png));sz=list(Image.open(f).size);assert sz==[1120,704];state=page.evaluate(status)
    if hud.get_attribute('data-route')==r['route'] and hud.get_attribute('data-renderer-state'):
        state['effect']=rd()
        if ctl('compare').is_visible() and hud.get_attribute('data-held')=='true' and rd()['opticalCamera']:state['optics']=rd()['opticalCamera'];state['shipCamera']=pose();state['lamp']=rd()['lamp']
    r['frames'].append({'file':f.name,'caption':cap,'sha256':H(f),'viewport':sz,'route':r['route'],'build':r['build'],'origin':'game-capture','captureScope':'viewport','state':state})
    assert len({f['sha256'] for f in r['frames']})==len(r['frames']);save();print('FRAME',key,flush=True)
expect.set_options(timeout=100000)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=str(a.chromium),headless=True,env={**os.environ,'LD_LIBRARY_PATH':str(a.chromium.parent)},args=['--no-sandbox','--disable-dev-shm-usage','--no-zygote','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling'])
    r['browser']=b.version;page=b.new_page(viewport={'width':1120,'height':704},device_scale_factor=1);page.set_default_timeout(100000);hud=page.locator('[data-native-flight]')
    page.on('pageerror',lambda e:r['pageErrors'].append(str(e)));page.on('console',lambda m:r['glErrors'].append(m.text) if any(x in m.text for x in ('Shader Error','GL_INVALID','CONTEXT_LOST','VALIDATE_STATUS','OUT_OF_MEMORY')) else None)
    page.route('http://**/*',lambda route:route.abort());page.route('https://**/*',lambda route:route.abort())
    try:
        page.goto((art/'explore/atlas-explore.html').as_uri()+'?system=ancient-gate&quality=perf',wait_until='load',timeout=160000)
        page.wait_for_function('window.__ATLAS_EXPLORE__ && document.querySelector("#atlas-boot-veil")?.classList.contains("is-done")',timeout=160000);print('BOOT',flush=True)
        item=guide('ori-moon');snap('01-guide','正式 G 导览：在远古星门星系选择霜晶伴行卫星');enter(item,'ori-moon')
        expect(hud).to_have_attribute('data-route',r['route']);expect(ctl('launch')).to_be_visible()
        start=page.evaluate(status);check('entry',start)
        # Close the navigation drawer only if the game kept it open. The visible button is safe in both builds.
        if item.is_visible():page.locator('#btn-colony').click()
        expect(hud).to_have_attribute('data-mode','0');expect(ctl('compare')).to_be_hidden()
        cold=rd();assert cold['mesh'] and not cold['opticalCamera'] and cold['driverFov']==44,cold
        check('coldDefaultNoSecondG',cold)
        snap('02-approach','只选目标：新版台地与中央峰已在正常巡飞主景；东灯开启，对照面板关闭')
        if a.movie:
            # Record the compositor, not rerendered screenshots: real timestamps and full uncropped viewport.
            with tempfile.TemporaryDirectory() as work:
                c=page.context.new_cdp_session(page);samples=[];work=Path(work)
                def write_frame(ev):
                    t=ev['metadata']['timestamp'];name=f'f{len(samples):06d}.jpg';(work/name).write_bytes(base64.b64decode(ev['data']));samples.append((t,name));c.send('Page.screencastFrameAck',{'sessionId':ev['sessionId']})
                c.on('Page.screencastFrame',write_frame);c.send('Page.startScreencast',{'format':'jpeg','quality':88,'maxWidth':1120,'maxHeight':704,'everyNthFrame':1})
                u=[];positions=[];start=time.monotonic()
                while time.monotonic()-start<310:
                    page.wait_for_timeout(150)
                    if not ctl('launch').is_visible():break
                    assert not ctl('compare').is_visible() and rd()['opticalCamera'] is None and rd()['mesh']
                    v=rd()['phase'];u.append(v);positions.append(page.evaluate(status)['pos'])
                    if v>=.91:break
                c.send('Page.stopScreencast');c.detach()
                assert len(samples)>=16 and u and u[-1]>.85 and min(u)<.20,(len(samples),u[-10:])
                assert all(y>=x-.001 for x,y in zip(u,u[1:]))
                lst=work/'frames.ffconcat';lst.write_text('ffconcat version 1.0\n'+''.join("file '"+name+"'\nduration "+str(max(.001,samples[i+1][0]-t))+"\n" for i,(t,name) in enumerate(samples[:-1]))+"file '"+samples[-1][1]+"'\n")
                subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',str(lst),'-fps_mode','vfr','-c:v','libx264','-preset','veryfast','-crf','23','-threads','2','-pix_fmt','yuv420p','-movflags','faststart',str(out/'flythrough.mp4')],check=True)
                check('continuousFlythrough',{'uninterrupted':True,'frames':len(samples),'durationSeconds':samples[-1][0]-samples[0][0],'timestampsUnix': [f[0] for f in samples],'phaseSamples':u,'shipPositions':positions,'secondG':False,'holdActivated':False,'nativeCameraFov':44,'viewport':[1120,704],'format':'CDP compositor; time-stamped VFR AVC; no cuts, no interpolation, live flight only','sha256':H(out/'flythrough.mp4')});r['ok']=True;save();raise SystemExit(0)
        ctl('launch').click();expect(hud).to_have_attribute('data-mode','0');expect(ctl('compare')).to_be_focused()
        assert rd()['geometryId']==cold['geometryId'];check('launchFocus',page.evaluate(status)['focus'])
        phase(10);snap('03-entrance','东灯 10% · 巡飞入口全貌，斜视盆地及坑缘')
        phase(28);snap('04-mid','东灯 28% · 大坡面与坍塌缺口，中距横掠')
        phase(50);snap('05-close','东灯 50% · 最近点，台地、中央山体和低洼薄霜')
        if a.baseline:
            r['ok']=True;save();raise SystemExit(0)
        phase(39);before=rd();bp=pose();snap('06-basin-east','东灯 39% · 锁定机位和同一坑壁')
        ctl('compare').click();expect(hud).to_have_attribute('data-mode','1');two();after=rd();ap=pose();assert bp==ap,(bp,ap);assert before['opticalCamera']['pose']==after['opticalCamera']['pose'];assert before['westWallDirect']!=after['westWallDirect'];check('fixedComparison',{'cameraBefore':bp,'cameraAfter':ap,'before':before,'after':after,'phase':39})
        snap('07-basin-west','西灯 39% · 同一实体坑壁与坑底，投影转向')
        ctl('compare').click();expect(hud).to_have_attribute('data-mode','0');snap('07b-east-return','同机位回切东灯，验证原图可逆')
        ctl('compare').click();expect(hud).to_have_attribute('data-mode','1')
        ctl('hold').click();page.wait_for_function("()=>!JSON.parse(document.querySelector('[data-native-flight]').dataset.rendererState).opticalCamera");z=rd();assert z['driverFov']==44 and z['mesh'] and z['geometryId']==cold['geometryId'];check('unfreezeReturnsToDriver',z);snap('07c-driving','解除光学定格，恢复 44° 实际飞行视角，西灯主景仍在')
        phase(62);snap('08-rim','西灯 62% · 远壁错台与穿出轮廓的山峰')
        phase(77);ctl('compare').click();expect(hud).to_have_attribute('data-mode','0');snap('09-depart','东灯 77% · 远侧坑缘与母星参照')
        # Close and reopen with a genuine G key, away from the range input; compare before close to ensure reset is nontrivial.
        ctl('compare').click();expect(hud).to_have_attribute('data-mode','1');page.keyboard.press('g');expect(ctl('compare')).to_be_hidden();check('closeFocus',page.evaluate(status)['focus'])
        page.wait_for_function("()=>{const x=JSON.parse(document.querySelector('[data-native-flight]').dataset.rendererState);return !x.opticalCamera&&x.mode===0&&x.driverFov===44&&x.mesh}")
        reset=rd();assert cold['geometryId']==reset['geometryId'] and cold['materialId']==reset['materialId'];check('closeRetainsMesh',reset);snap('09b-closed','G 关对照，驾驶视角与东灯复位，保留同一个盆地网格')
        page.keyboard.press('g');expect(hud).to_have_attribute('data-mode','0');expect(ctl('compare')).to_be_focused();check('gReopen',rd())
        ctl('exit').click();page.wait_for_function('!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive');expect(hud).to_be_hidden()
        back=page.evaluate(status);assert back['cam']=='chase' and back['sys']=='ancient-gate';assert back['focus'] in ('CANVAS','space','explore-canvas','viewport'),back;check('explicitTakeover',back)
        p0=back['pos'];page.keyboard.down('w')
        try:page.wait_for_function('p=>{let q=window.__ATLAS_EXPLORE__.getStatus().pos;return Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)>2}',arg=p0,timeout=60000)
        finally:page.keyboard.up('w')
        m=page.evaluate(status);check('movementAfterTakeover',{'before':p0,'after':m['pos'],'distance':math.dist(list(p0.values()),list(m['pos'].values()))});snap('10-takeover','退出实景观测后接管飞船，W 前进回到追尾视角')
        neighbor=guide('ori-ice');enter(neighbor,'ori-ice');two();expect(hud).to_be_hidden();assert hud.get_attribute('data-route')!=r['route'];check('neighbor',page.evaluate(status));page.keyboard.press('Escape')
        page.wait_for_function('!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive')
        item=guide('ori-moon');enter(item,'ori-moon');expect(ctl('launch')).to_be_visible();expect(ctl('compare')).to_be_hidden();expect(hud).to_have_attribute('data-mode','0')
        re=rd();assert re['mesh'] and re['geometryId']!=cold['geometryId'] and re['opticalCamera'] is None;check('newRouteFreshMesh',re)
        page.keyboard.press('g');expect(hud).to_have_attribute('data-mode','0');expect(ctl('compare')).to_be_focused();check('routeReentry',rd())
        page.keyboard.press('Escape');page.wait_for_function('!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive');expect(hud).to_be_hidden();check('escape',page.evaluate(status));assert not r['pageErrors'] and not r['glErrors'],r
        assert all(H(art/k)==v for k,v in r['products'].items());r['ok']=True
    except Exception as error:
        r['ok']=False;r['error']=str(error);r['lastState']=page.evaluate(status) if not page.is_closed() else None
        try:page.screenshot(path=str(out/'diagnostic.png'),timeout=12000)
        except:pass
        raise
    finally:save();b.close()
