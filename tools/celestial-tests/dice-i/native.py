from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
from urllib.parse import urlencode
from PIL import Image, ImageFont, ImageDraw, ImageChops
from playwright.sync_api import sync_playwright,expect
import base64, json, os, re
p=ArgumentParser()
p.add_argument('--reuse',type=Path);p.add_argument('--freeze',required=True,type=Path);p.add_argument('--out',required=True,type=Path);p.add_argument('--chromium',required=True,type=Path)
a=p.parse_args();a.out=a.out.resolve();a.freeze=a.freeze.resolve();a.chromium=a.chromium.absolute()
a.out.mkdir(parents=True,exist_ok=False)
atlas=a.freeze/'atlas-drift.html';exp=a.freeze/'atlas-explore.html'
sha=lambda x:sha256(x.read_bytes()).hexdigest()
R={'id':'dice-i','atlas_sha256':sha(atlas),'explore_sha256':sha(exp),'frames':[],'errors':[],'webgl_errors':[],'native':{}}
N=R['native']; files=a.out/'manifest.json'; prior={}
if a.reuse:
    prev=json.loads(a.reuse.read_text())
    assert prev['id']==R['id'] and all(prev[k]==R[k] for k in ['atlas_sha256','explore_sha256'])
    for item in prev['frames']:
        assert item['origin']=='game-capture' and sha(Path(item['file']))==item['sha256']
        prior[item['caption']]=item
    R['verified_source_for_reused_bytes']=str(a.reuse.resolve())
def save():files.write_text(json.dumps(R,ensure_ascii=False,indent=2)+'\n')
def shot(q,cdp,caption,scope):
    if caption in prior:
        f=prior[caption]; assert f['scope']==scope
        R['frames'].append(f);save();print('exact unchanged prior proof',caption,flush=True);return Path(f['file'])
    q.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
    q.evaluate('window.__relayPause(true)')
    f=a.out/f"{len(R['frames'])+1:02}.png"
    try:
        v=cdp.send('Page.captureScreenshot',{'format':'png','fromSurface':True,'captureBeyondViewport':False,'optimizeForSpeed':True})
        f.write_bytes(base64.b64decode(v['data']))
    finally:q.evaluate('window.__relayPause(false)')
    with Image.open(f) as im: assert im.width==q.viewport_size['width'] and im.height==q.viewport_size['height']
    R['frames'].append({'file':str(f),'sha256':sha(f),'origin':'game-capture','scope':scope,'caption':caption,'viewport':q.viewport_size})
    save()
    print(len(R['frames']),caption,flush=True)
    return f
def sheet():
    if not R['frames']:return
    cw,ch=700,555;cols=3;rows=(len(R['frames'])+cols-1)//cols
    im=Image.new('RGB',(40+cols*cw,125+rows*ch),'#091622');d=ImageDraw.Draw(im)
    font='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
    title=ImageFont.truetype(font,40);style=ImageFont.truetype(font,22)
    d.text((24,13),'RELAY-I · 中继一号 · 极区见日图谱',font=title,fill='#e5fffa')
    d.text((24,74),'ATLAS DRIFT · 全幅游戏实截 · 轨道画面与机内实验分别标注 · 虚构卫星',font=style,fill='#a1cfe5')
    for i,f in enumerate(R['frames']):
        x,y=20+cw*(i%cols),121+ch*(i//cols)
        d.rounded_rectangle((x,y,x+684,y+540),9,fill='#050d17')
        with Image.open(f['file']) as src:
            src.thumbnail((670,468),Image.Resampling.LANCZOS);im.paste(src,(x+(684-src.width)//2,y+(470-src.height)//2))
        d.text((x+12,y+480),f"{i+1:02}  "+f['caption'],font=style,fill='#c5f5ef')
        d.text((x+12,y+510),f['scope'],font=style,fill='#8ebbd7')
    output=a.out/'relay-i-sheet.jpg';im.save(output,quality=93,subsampling=0)
    R['sheet']={'file':str(output),'sha256':sha(output)}
def conf(q):
    q.set_default_timeout(40000)
    q.on('pageerror',lambda e:R['errors'].append(str(e)))
    q.on('console',lambda m:R['webgl_errors'].append(m.text) if any(t in m.text for t in ['Shader Error','CONTEXT_LOST','GL_INVALID','VALIDATE_STATUS']) else None)
    q.route('https://**/*',lambda req:req.abort());q.route('http://**/*',lambda req:req.abort())
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=str(a.chromium),args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],env={**os.environ,'LD_LIBRARY_PATH':str(a.chromium.parent)})
    q=browser.new_page(viewport={'width':1020,'height':740},reduced_motion='reduce')
    R['browser']=browser.version;conf(q)
    cdp=q.context.new_cdp_session(q)
    launch=q.locator('[data-atlas-observation=dice-i]');dialog=q.locator('dialog[data-atlas-observation-panel=dice-i]')
    q.add_init_script("""(()=>{const req=window.requestAnimationFrame.bind(window),queue=[];let paused=false;
     window.requestAnimationFrame=f=>req(t=>paused?queue.push(f):f(t));
     window.__relayPause=v=>{paused=Boolean(v);if(!paused)for(const f of queue.splice(0))req(f);};})()""")
    def loc(system,id):return q.locator(f'[data-warp-mode={system}][data-warp-id="{id}"]')
    def warp(id):
        q.keyboard.press('g')
        b=loc('intra',id);m=b.inner_text();b.click()
        q.wait_for_function("document.querySelector('#app.flight-mode')&&document.querySelector('#atlas-warp-banner').hidden",timeout=110000)
        return m
    def action(cat,v):
        btn=dialog.locator(f'[data-rp-{cat}="{v}"]');btn.focus();q.keyboard.press('Enter');expect(btn).to_have_attribute('aria-pressed','true')
    try:
        q.goto(atlas.as_uri()+'#galaxy',wait_until='load',timeout=110000)
        q.evaluate("document.querySelector('[data-quality=low]')?.click()")
        q.keyboard.press('g');loc('interstellar','dyson-horizon').click()
        q.wait_for_function("document.querySelector('[data-view=solar][aria-pressed=true]')&&document.querySelector('#atlas-warp-banner').hidden",timeout=110000)
        wrong='dyson-shepherd';different=q.locator(f'[data-system-planet={wrong}]')
        q.locator('[data-action=open-catalog]').click(force=True)
        expect(different).to_be_visible();different.click(force=True);expect(different).to_have_attribute('aria-pressed','true')
        N['different_initial_host']=wrong;save();print('solar with different host',flush=True)
        q.emulate_media(reduced_motion='no-preference')
        q.keyboard.press('g');b=loc('intra','dice-i')
        N['menu']=b.inner_text();assert 'Relay-I' in N['menu']
        b.click()
        expect(q.locator('#atlas-warp-banner')).to_be_visible(timeout=10000)
        N['actual_cinematic_approach_seen']=True
        launch.wait_for(state='visible',timeout=110000)
        q.wait_for_function("document.querySelector('#atlas-warp-banner').hidden",timeout=110000)
        q.emulate_media(reduced_motion='reduce')
        expect(q.locator('#location')).to_contain_text('Relay-I')
        N['entry']=True;save()
        q.keyboard.press('u');expect(q.locator('#app')).to_have_class(re.compile('hud-hidden'))
        q.wait_for_timeout(450)
        shot(q,cdp,'低阳极区 · 双坑与破碎高脊','原生近轨 · HUD 隐藏')
        q.keyboard.press('v');q.wait_for_timeout(650)
        shot(q,cdp,'真实追尾 · 舰体见证卫星比例','原生近轨 · HUD 隐藏')
        q.keyboard.down('a');q.wait_for_timeout(1480);q.keyboard.up('a')
        shot(q,cdp,'转向掠视 · 极区裂脊与斜切天际','原生近轨 · 实际转向')
        q.keyboard.press('u');expect(q.locator('#app')).not_to_have_class(re.compile('hud-hidden'))
        expect(launch).to_be_visible()
        launch.focus();q.keyboard.press('Enter');dialog.wait_for(state='visible');assert '虚构自然卫星' in dialog.inner_text()
        N['provenance']=dialog.locator('a').all_text_contents()
        rr=dialog.locator('[data-rp-readout]')
        expect(rr).to_contain_text('0/24');expect(rr).to_contain_text('此刻遮挡')
        panel=shot(q,cdp,'4° 低太阳 · 深坑 A 此刻不可见日','全幅游戏 · 原生仪器打开')
        action('mode','coverage');expect(rr).to_contain_text('0/24')
        s2=shot(q,cdp,'覆盖伪彩 · 分离零见日区与偶尔见日区','全幅游戏 · 合成诊断')
        with Image.open(panel) as x,Image.open(s2) as y:
            a0=x.convert('RGB').crop((120,230,560,560));b0=y.convert('RGB').crop((120,230,560,560))
            d=ImageChops.difference(a0,b0).convert('L').histogram()
            assert sum(d[16:])/(440*330)>.075
        action('site','notch');dialog.locator('[data-rp-alt]').fill('12');dialog.locator('[data-rp-direction]').fill('120')
        expect(rr).to_contain_text('见日 12/24');expect(rr).to_contain_text('此刻见日')
        shot(q,cdp,'抬高到 12° · 缺口 B 部分方位见日','全幅游戏 · 合成诊断')
        action('mode','section');expect(dialog.locator('[data-rp-legend]')).to_contain_text('地形最高遮挡')
        shot(q,cdp,'穿过缺口 · 太阳射线与地平仰角','全幅游戏 · 归一化剖面')
        action('site','sink')
        expect(rr).to_contain_text('此刻遮挡');expect(rr).to_contain_text('见日 4/24')
        shot(q,cdp,'同样 12° 光源 · 深坑 A 剖面仍遮光','全幅游戏 · 深坑剖面')
        N['observation']=True;N['visual']=True
        q.keyboard.press('Escape');dialog.wait_for(state='detached');expect(launch).to_be_focused()
        launch.focus();q.keyboard.press('Enter');dialog.wait_for(state='visible');expect(dialog.locator('[data-rp-alt]')).to_have_value('4')
        expect(dialog.locator('[data-rp-mode=instant]')).to_have_attribute('aria-pressed','true')
        q.keyboard.press('Escape');dialog.wait_for(state='detached')
        q.keyboard.press('x');launch.wait_for(state='detached')
        expect(q.locator('[data-system-planet=dyson-ice-outpost]')).to_have_attribute('aria-pressed','true')
        expect(q.locator('[data-moon=dice-i]')).to_have_attribute('aria-pressed','true')
        N['restored_focus_defaults']=True;N['return']=True
        link=q.locator('#entry-explore-link')
        link.evaluate("a=>a.addEventListener('click',e=>e.preventDefault(),{once:true})");link.click(force=True)
        t=link.evaluate("a=>JSON.parse(new URLSearchParams(new URL(a.href).hash.slice(1)).get('atlas'))")
        assert t[1:6]==[7,'dyson-horizon',None,'dyson-ice-outpost','dice-i'],t
        N['serialized_return_tuple']=t;save()
        shot(q,cdp,'原路返回 · 正确母星和 Relay-I 仍选中','全幅游戏 · 实际 X 返回')
        m=warp('dshep-i');assert 'Helios M1' in m,m
        expect(launch).to_have_count(0);N['wrong_sibling_absent']=True
        q.close()
        q=browser.new_page(viewport={'width':950,'height':725},reduced_motion='reduce');conf(q)
        q.goto(atlas.as_uri()+'#'+urlencode({'atlas':json.dumps(t,ensure_ascii=False,separators=(',',':'))}),wait_until='load',timeout=95000)
        expect(q.locator('[data-view=solar]')).to_have_attribute('aria-pressed','true')
        expect(q.locator('[data-system-planet=dyson-ice-outpost]')).to_have_attribute('aria-pressed','true')
        expect(q.locator('[data-moon=dice-i]')).to_have_attribute('aria-pressed','true')
        N['fresh_native_reload_restored']=True
    except BaseException as e:
        N['failure']=str(e);raise
    finally:
        sheet();save();browser.close()
assert len(R['frames'])==len(set(f['sha256'] for f in R['frames']))==9
assert not R['errors'] and not R['webgl_errors'],R
assert all(N[k] for k in ('entry','visual','observation','return','fresh_native_reload_restored','wrong_sibling_absent'))
for item in [*R['frames'],R['sheet']]:assert sha(Path(item['file']))==item['sha256']
BUILD=sha256(f"atlas-drift.html {R['atlas_sha256']}\nexplore/atlas-explore.html {R['explore_sha256']}\n".encode()).hexdigest()
e={'scope':'fixed-natural-v1','build':BUILD,'targets':{'dice-i':{
 'progress':'candidate',
 'science':{'basis':'fiction-with-analogue','source':'https://science.nasa.gov/photojournal/south-pole-illumination-map/','label':'虚构自然卫星；仅比较 24 方位与示意地平线，不推断成分或温度。','checkedInEntry':True},
 'routes':{'atlas-orbit:dice-i':{'build':BUILD,'origin':'production-browser','checks':dict.fromkeys(['entry','visual','observation','return'],'pass'),'artifact':str(files),'browser':R['browser'],'observed':'Actual G→G orbit, U/V and flight; instantaneous illumination, 24 azimuths, cross section; Escape + reset, X canonical parent/moon, real reload and wrong sibling.'}},
 'sheet':{'artifact':R['sheet']['file'],'frames':R['frames']}}}}
(a.out/'evidence.json').write_text(json.dumps(e,ensure_ascii=False,indent=2)+'\n')
print(BUILD,flush=True)
