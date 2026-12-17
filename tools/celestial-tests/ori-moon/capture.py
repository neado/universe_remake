"""Replay solely with visible native controls. Browser may be shared only under an external permit."""
import argparse,json,os,hashlib,math,base64
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from PIL import Image
p=argparse.ArgumentParser();p.add_argument('frozen',type=Path);p.add_argument('output',type=Path);p.add_argument('--chromium',type=Path,required=True);a=p.parse_args();art=a.frozen.resolve();out=a.output.resolve();out.mkdir(exist_ok=True,parents=True)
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
    two();two();assert hud.get_attribute('data-held')=='true'
def snap(key,cap):
    two();cdp=page.context.new_cdp_session(page)
    try:png=cdp.send('Page.captureScreenshot',{'format':'png','fromSurface':True,'captureBeyondViewport':False,'optimizeForSpeed':True})['data']
    finally:cdp.detach()
    f=out/(key+'.png');f.write_bytes(base64.b64decode(png));sz=list(Image.open(f).size);assert sz==[1120,704];state=page.evaluate(status)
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
        snap('02-approach','启动巡飞，尚未替换灰岩卫星原生材质')
        ctl('launch').click();expect(hud).to_have_attribute('data-mode','0');expect(ctl('compare')).to_be_focused();check('launchFocus',page.evaluate(status)['focus'])
        phase(10);snap('03-east-inbound','东灯进场：主盆地在暗面右缘进入视野')
        phase(39);page.wait_for_function('JSON.parse(document.querySelector("[data-native-flight]").dataset.rendererState).opticalCamera?.phase===.39');before=rd();bp=pose();snap('04-basin-east','固定巡飞 39%：东灯照射陨坑台阶与抛射纹')
        ctl('compare').click();expect(hud).to_have_attribute('data-mode','1');two();after=rd();ap=pose();assert bp==ap,(bp,ap);assert before['opticalCamera']['pose']==after['opticalCamera']['pose'];assert before['westWallDirect']!=after['westWallDirect'];check('fixedComparison',{'cameraBefore':bp,'cameraAfter':ap,'before':before,'after':after,'phase':39})
        snap('05-basin-west','同机位同地形：西灯反向照射，亮壁与阴影翻转')
        phase(58);snap('06-rim','西灯侧掠：母行星从坑缘背后进入视野')
        phase(77);ctl('compare').click();expect(hud).to_have_attribute('data-mode','0');snap('07-parent-rise','东灯远侧掠影：主盆地落到左缘，次级环形山铺开')
        phase(94);snap('08-depart','离场回望：卫星远侧和右方母行星同时入画')
        # Close and reopen with a genuine G key, away from the range input; compare before close to ensure reset is nontrivial.
        ctl('compare').click();expect(hud).to_have_attribute('data-mode','1');page.keyboard.press('g');expect(ctl('compare')).to_be_hidden();check('closeFocus',page.evaluate(status)['focus'])
        page.keyboard.press('g');expect(hud).to_have_attribute('data-mode','0');expect(ctl('compare')).to_be_focused();check('gReopen',rd())
        ctl('exit').click();page.wait_for_function('!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive');expect(hud).to_be_hidden()
        back=page.evaluate(status);assert back['cam']=='chase' and back['sys']=='ancient-gate';assert back['focus'] in ('CANVAS','space','explore-canvas','viewport'),back;check('explicitTakeover',back)
        p0=back['pos'];page.keyboard.down('w')
        try:page.wait_for_function('p=>{let q=window.__ATLAS_EXPLORE__.getStatus().pos;return Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)>2}',arg=p0,timeout=60000)
        finally:page.keyboard.up('w')
        m=page.evaluate(status);check('movementAfterTakeover',{'before':p0,'after':m['pos'],'distance':math.dist(list(p0.values()),list(m['pos'].values()))});snap('09-takeover','退出实景观测后接管飞船，W 前进回到追尾视角')
        neighbor=guide('ori-ice');enter(neighbor,'ori-ice');two();expect(hud).to_be_hidden();assert hud.get_attribute('data-route')!=r['route'];check('neighbor',page.evaluate(status));page.keyboard.press('Escape')
        page.wait_for_function('!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive')
        item=guide('ori-moon');enter(item,'ori-moon');expect(ctl('launch')).to_be_visible();page.keyboard.press('g');expect(hud).to_have_attribute('data-mode','0');expect(ctl('compare')).to_be_focused();check('routeReentry',rd())
        page.keyboard.press('Escape');page.wait_for_function('!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive');expect(hud).to_be_hidden();check('escape',page.evaluate(status));assert not r['pageErrors'] and not r['glErrors'],r
        assert all(H(art/k)==v for k,v in r['products'].items());r['ok']=True
    except Exception as error:
        r['ok']=False;r['error']=str(error);r['lastState']=page.evaluate(status) if not page.is_closed() else None
        try:page.screenshot(path=str(out/'diagnostic.png'),timeout=12000)
        except:pass
        raise
    finally:save();b.close()
