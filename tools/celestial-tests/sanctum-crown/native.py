from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageChops
from playwright.sync_api import sync_playwright,expect
import base64,json,os,re
p=ArgumentParser();p.add_argument('--freeze',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--chromium',type=Path,required=True);p.add_argument('--reuse',type=Path)
a=p.parse_args();a.out=a.out.resolve();a.freeze=a.freeze.resolve();a.chromium=a.chromium.absolute();a.out.mkdir(parents=True,exist_ok=False)
atlas=a.freeze/'atlas-drift.html';exp=a.freeze/'atlas-explore.html'
sha=lambda p:sha256(p.read_bytes()).hexdigest()
R={'id':'sanctum-crown','atlas_sha256':sha(atlas),'explore_sha256':sha(exp),'frames':[],'errors':[],'webgl_errors':[],'native':{}}
N=R['native'];path=a.out/'manifest.json'; prior={}
if a.reuse:
    prev=json.loads(a.reuse.read_text())
    assert prev['id']==R['id'] and all(prev[k]==R[k] for k in ['atlas_sha256','explore_sha256'])
    for f in prev['frames']:
        assert f['origin']=='game-capture' and sha(Path(f['file']))==f['sha256']
        prior[f['caption']]=f
def save():path.write_text(json.dumps(R,ensure_ascii=False,indent=2)+'\n')
def shot(q,cdp,caption,scope,hold=False):
    if caption in prior:
        f=prior[caption];assert scope==f['scope']
        R['frames'].append(f);save();print('reused exact bytes',caption,flush=True);return Path(f['file'])
    if not hold:
        q.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>r()))')
        q.evaluate('window.__crownCapture(true)')
    f=a.out/f"{len(R['frames'])+1:02}.png"
    try:
        result=cdp.send('Page.captureScreenshot',{'format':'png','fromSurface':True,'captureBeyondViewport':False,'optimizeForSpeed':True})
        f.write_bytes(base64.b64decode(result['data']))
    finally:
        if not hold:q.evaluate('window.__crownCapture(false)')
    with Image.open(f) as pix:assert pix.size==(q.viewport_size['width'],q.viewport_size['height'])
    R['frames'].append({'file':str(f),'caption':caption,'origin':'game-capture','scope':scope,'sha256':sha(f),'viewport':q.viewport_size});save();print(caption,flush=True)
    return f
def sheet():
    if not R['frames']:return
    cw,ch=708,550;cols=3;rows=(len(R['frames'])+cols-1)//cols
    im=Image.new('RGB',(40+cw*cols,127+ch*rows),'#15161d');d=ImageDraw.Draw(im)
    family='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
    title=ImageFont.truetype(family,42);caption=ImageFont.truetype(family,22)
    d.text((24,12),'金环冠冕 · 极区、纬带与极涡  /  ATLAS DRIFT',font=title,fill='#fff0d1')
    d.text((26,76),'虚构巨行星 · 原生全景实截 · 卡西尼真实土星仅作独立类比',font=caption,fill='#d9b98e')
    for i,f in enumerate(R['frames']):
        x,y=20+i%cols*cw,122+i//cols*ch
        d.rounded_rectangle((x,y,x+691,y+535),11,fill='#0b0c13')
        with Image.open(f['file']) as pix:
            pix.thumbnail((672,459),Image.Resampling.LANCZOS)
            im.paste(pix,(x+(690-pix.width)//2,y+(463-pix.height)//2))
        d.text((x+12,y+465),f"{i+1:02}  "+f['caption'],font=caption,fill='#f2dcb5')
        d.text((x+12,y+499),f['scope'],font=caption,fill='#bfae96')
    out=a.out/'crown-native-sheet.jpg';im.save(out,quality=93,subsampling=0);R['sheet']={'file':str(out),'sha256':sha(out)}
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=str(a.chromium),args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],env={**os.environ,'LD_LIBRARY_PATH':str(a.chromium.parent)})
    q=b.new_page(viewport={'width':1050,'height':750},reduced_motion='reduce');q.set_default_timeout(42000);R['browser']=b.version
    q.route('https://**/*',lambda route:route.abort());q.route('http://**/*',lambda route:route.abort())
    q.on('pageerror',lambda e:R['errors'].append(str(e)))
    q.on('console',lambda m:R['webgl_errors'].append(m.text) if any(k in m.text for k in ['Shader Error','CONTEXT_LOST','GL_INVALID','WebGL: INVALID','VALIDATE_STATUS']) else None)
    q.add_init_script("""(()=>{const req=window.requestAnimationFrame.bind(window),queue=[];let paused=false;
     window.requestAnimationFrame=f=>req(t=>paused?queue.push(f):f(t));window.__crownCapture=v=>{paused=Boolean(v);if(!paused)for(const f of queue.splice(0))req(f);};})()""")
    cdp=q.context.new_cdp_session(q)
    launch=q.locator('[data-atlas-observation=sanctum-crown]')
    dia=q.locator('dialog[data-atlas-observation-panel=sanctum-crown]')
    condition="document.querySelector('#app.flight-mode') && document.querySelector('#atlas-warp-banner').hidden"
    def hop(id):
        q.keyboard.press('g');m=q.locator(f'[data-warp-mode=intra][data-warp-id="{id}"]');t=m.inner_text();m.click()
        q.wait_for_function(condition,timeout=110000)
        return t
    def tap(name):
        x=dia.locator(f'[data-sc-mode={name}]');x.focus();q.keyboard.press('Enter');expect(x).to_have_attribute('aria-pressed','true')
    def img():return dia.locator('canvas').evaluate('x=>x.toDataURL()')
    try:
        q.goto(atlas.as_uri()+'#galaxy',wait_until='load',timeout=110000);q.evaluate("document.querySelector('[data-quality=low]')?.click()")
        q.keyboard.press('g');q.locator('[data-warp-mode=interstellar][data-warp-id=elysian-sanctum]').click()
        q.wait_for_function("document.querySelector('[data-view=solar][aria-pressed=true]')&&document.querySelector('#atlas-warp-banner').hidden",timeout=110000)
        print('Elysian system arrived',flush=True)
        q.emulate_media(reduced_motion='no-preference')
        q.keyboard.press('g');m=q.locator('[data-warp-mode=intra][data-warp-id=sanctum-crown]')
        N['game_menu']=m.inner_text();assert '金环冠冕' in N['game_menu']
        m.click();expect(q.locator('#atlas-warp-banner')).to_be_visible(timeout=12000);N['actual_animated_approach']=True;save()
        q.wait_for_function(condition,timeout=110000);expect(launch).to_be_visible(timeout=100000)
        q.emulate_media(reduced_motion='reduce');N['entry']=True
        q.keyboard.press('u');expect(q.locator('#app')).to_have_class(re.compile('hud-hidden'))
        shot(q,cdp,'冠冕全体 · 金色云带与暗极眼','全幅原生近轨 · U 隐藏 HUD')
        q.keyboard.press('v')
        shot(q,cdp,'追尾近观 · 舰体与外环同框','全幅原生近轨 · V 实际追尾')
        q.keyboard.down('a');q.wait_for_timeout(1280);q.keyboard.up('a')
        shot(q,cdp,'实机转向 · 斜看环面、云带与暗边','全幅原生近轨 · 真实机动')
        q.keyboard.press('u');expect(launch).to_be_visible()
        launch.focus();q.keyboard.press('Enter');dia.wait_for(state='visible')
        assert '虚构巨行星' in dia.inner_text()
        N['source_titles']=dia.locator('a').all_text_contents()
        expect(dia.locator('[data-sc-readout]')).to_contain_text('不是一个结构')
        q.evaluate('window.__crownCapture(true)')
        try:
            shot(q,cdp,'仪器极区 · 外急流和内极眼单独标记','全幅游戏 · 实际仪器打开',True)
            tap('jets');r0=img()
            phase=dia.locator('[data-sc-phase]');phase.fill('65');assert img()!=r0
            expect(dia.locator('[data-sc-data]')).to_contain_text('A 向东')
            shot(q,cdp,'展开纬带 · 两枚标记向相反方向','全幅游戏 · 合成漂移图',True)
            tap('eddy');before=img();phase.fill('88');assert img()!=before
            expect(dia.locator('[data-sc-readout]')).to_contain_text('内圈更快')
            shot(q,cdp,'局部跟踪 · 涡旋内外不同转角','全幅游戏 · 合成涡旋',True)
            guide=dia.locator('[data-sc-guides]');guide.focus();q.keyboard.press('Enter')
            expect(guide).to_have_attribute('aria-pressed','false')
            phase.fill('28')
            shot(q,cdp,'去除示踪 · 接着观察暗眼旁卷云','全幅游戏 · 同一涡旋，另一相位',True)
            dia.locator('[data-sc-reset]').focus();q.keyboard.press('Enter')
            expect(phase).to_have_value('0')
            expect(dia.locator('[data-sc-mode=polar]')).to_have_attribute('aria-pressed','true')
        finally:q.evaluate('window.__crownCapture(false)')
        N['visual']=True;N['observation']=True
        q.keyboard.press('Escape');expect(dia).to_have_count(0);expect(launch).to_be_focused()
        launch.focus();q.keyboard.press('Enter');expect(dia.locator('[data-sc-phase]')).to_have_value('0')
        q.keyboard.press('Escape');expect(dia).to_have_count(0)
        q.keyboard.press('x');expect(launch).to_have_count(0)
        expect(q.locator('[data-system-planet=sanctum-crown]')).to_have_attribute('aria-pressed','true')
        N['esc_focus_reset']=True;N['return']=True;save()
        shot(q,cdp,'X 实际返回 · 冠冕天体仍被选中','全幅游戏 · 原生恒星系')
        moon=hop('scrown-i');assert 'Sanctum I' in moon
        expect(launch).to_have_count(0);N['moon_not_intercepted']=True
    except BaseException as e:N['failure']=str(e);raise
    finally:sheet();save();b.close()
assert len(R['frames'])==len(set(f['sha256'] for f in R['frames']))==8
assert not R['errors'] and not R['webgl_errors'],R
assert all(N[k] for k in ['entry','visual','observation','return','esc_focus_reset','moon_not_intercepted','actual_animated_approach'])
for item in [*R['frames'],R['sheet']]:assert sha(Path(item['file']))==item['sha256']
build=sha256(f"atlas-drift.html {R['atlas_sha256']}\nexplore/atlas-explore.html {R['explore_sha256']}\n".encode()).hexdigest()
e={'scope':'fixed-natural-v1','build':build,'targets':{'sanctum-crown':{
  'progress':'candidate',
  'science':{'basis':'fiction-with-analogue','source':'https://science.nasa.gov/photojournal/vortex-and-rings/','label':'虚构云场，土星原始卡西尼资料是独立类比；无实测风速、深度。','checkedInEntry':True},
  'routes':{'atlas-orbit:sanctum-crown':{'build':build,'origin':'production-browser','checks':dict.fromkeys(['entry','visual','observation','return'],'pass'),
  'artifact':str(path),'browser':R['browser'],'observed':'G→Elysian→G→Crown, real approach, three cloud views, controls, Esc, reset, X return and wrong moon negative.'}},
  'sheet':{'artifact':R['sheet']['file'],'frames':R['frames']}}}}
(a.out/'evidence.json').write_text(json.dumps(e,ensure_ascii=False,indent=2)+'\n')
print(build,flush=True)
