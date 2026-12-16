from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from PIL import Image, ImageDraw, ImageFont, ImageChops
import base64, json, os, re
p=ArgumentParser();p.add_argument('--freeze',type=Path,required=True);p.add_argument('--chromium',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--hero-only',action='store_true')
a=p.parse_args();a.freeze=a.freeze.resolve();a.out=a.out.resolve();a.chromium=a.chromium.absolute()
a.out.mkdir(exist_ok=False,parents=True)
atlas=a.freeze/'atlas-drift.html';explore=a.freeze/'atlas-explore.html'
digest=lambda path:sha256(path.read_bytes()).hexdigest()
r={'id':'acen-i','atlas_sha256':digest(atlas),'explore_sha256':digest(explore),'frames':[],'errors':[],'webgl_errors':[],'native':{}}
n=r['native']
def save(): (a.out/'manifest.json').write_text(json.dumps(r,ensure_ascii=False,indent=2)+'\n')
def snap(page,cdp,caption):
    page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
    f=a.out/f"{1+len(r['frames']):02}.png"
    snap=cdp.send('Page.captureScreenshot',{'format':'png','fromSurface':True,'captureBeyondViewport':False,'optimizeForSpeed':True})
    f.write_bytes(base64.b64decode(snap['data']))
    r['frames'].append({'file':str(f),'caption':caption,'origin':'game-capture','sha256':digest(f),'viewport':page.viewport_size})
    save();print('capture',caption,flush=True)
    return f
def sheet():
    w,h=710,585;cols=4;rows=(len(r['frames'])+3)//4
    if not rows:return
    out=Image.new('RGB',(48+w*cols,145+h*rows),'#101824');d=ImageDraw.Draw(out)
    font='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
    large=ImageFont.truetype(font,46);mid=ImageFont.truetype(font,24);small=ImageFont.truetype(font,22)
    d.text((25,12),'RIGIL I · 斜撞盆地及翼状射纹  /  ATLAS DRIFT',font=large,fill='#fff2d6')
    d.text((28,79),'八个独立原生近轨视角和观测通道 · 合成地貌，不是天文照片',font=mid,fill='#b5cad8')
    for i,f in enumerate(r['frames']):
        x,y=23+w*(i%cols),137+h*(i//cols)
        d.rounded_rectangle((x,y,x+691,y+561),14,fill='#060d17')
        with Image.open(f['file']) as pix:
            pix.thumbnail((674,514),Image.Resampling.LANCZOS);out.paste(pix,(x+(691-pix.width)//2,y+(518-pix.height)//2))
        d.text((x+15,y+523),f'{i+1:02}  '+f['caption'],font=small,fill='#f0d5ab')
    f=a.out/'rigil-i-native-sheet.jpg';out.save(f,quality=93,subsampling=0);r['sheet']={'file':str(f),'sha256':digest(f)}

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=str(a.chromium),args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],env={**os.environ,'LD_LIBRARY_PATH':str(a.chromium.parent)})
    q=b.new_page(viewport={'width':1140,'height':780},reduced_motion='reduce');q.set_default_timeout(40000);r['browser']=b.version
    q.on('pageerror',lambda e:r['errors'].append(str(e)))
    q.on('console',lambda m:r['webgl_errors'].append(m.text) if any(x in m.text for x in ('GL_INVALID','CONTEXT_LOST','Shader Error','VALIDATE_STATUS')) else None)
    q.route('https://**/*',lambda route:route.abort())
    cdp=q.context.new_cdp_session(q)
    target='acen-i';gate=q.locator('[data-candidate-orbit=acen-i]');info=gate.locator('[data-candidate-readout]')
    def setbutton(which,val):
        btn=gate.locator(f'[data-{which}="{val}"]')
        btn.focus();q.keyboard.press('Enter')
        if which!='rigil-basin':expect(btn).to_have_attribute('aria-pressed','true')
    def enter(id):
        q.keyboard.press('g');m=q.locator(f'[data-warp-mode=intra][data-warp-id="{id}"]')
        label=m.inner_text();m.click();q.wait_for_function("document.querySelector('#app.flight-mode') && document.querySelector('#atlas-warp-banner').hidden",timeout=105000)
        return label
    try:
        q.goto(atlas.as_uri()+'#galaxy',wait_until='load',timeout=105000)
        q.evaluate("document.querySelector('[data-quality=balanced]')?.click()")
        q.keyboard.press('g');q.locator('[data-warp-mode=interstellar][data-warp-id=alpha-centauri]').click()
        q.wait_for_function("document.querySelector('[data-view=solar][aria-pressed=true]') && document.querySelector('#atlas-warp-banner').hidden",timeout=100000)
        n['menu']=enter(target);assert 'Rigil I' in n['menu']
        gate.wait_for(state='visible');expect(q.locator('#location')).to_contain_text('Rigil I')
        n['entry']=True;n['disclosure']=gate.locator('[data-candidate-disclosure=acen-i]').inner_text()
        assert '虚构卫星' in n['disclosure'];expect(gate.locator('a')).to_have_count(2)
        q.keyboard.press('u');expect(q.locator('#app')).to_have_class(re.compile('hud-hidden'))
        natural=snap(q,cdp,'隐藏 HUD · 凹地、阶地和翼状射纹')
        q.keyboard.press('u');expect(q.locator('#app')).not_to_have_class(re.compile('hud-hidden'))
        if not a.hero_only:
            setbutton('rigil-mode','survey');expect(info).to_contain_text('青=暗坑底')
            photo=snap(q,cdp,'同机位地层伪彩 · 暗底和不对称喷出层')
            # Require a substantial scene-pixel change, not just UI text.
            with Image.open(natural) as x,Image.open(photo) as y:
                a0=x.convert('RGB').crop((360,160,855,490));b0=y.convert('RGB').crop((360,160,855,490))
                hist=ImageChops.difference(a0,b0).convert('L').histogram()
                n['survey_changed_scene_share']=sum(hist[16:])/(495*330)
            assert n['survey_changed_scene_share']>.08,n['survey_changed_scene_share']
            setbutton('rigil-basin','1');expect(info).to_contain_text('前景主坑')
            snap(q,cdp,'盆地斜视 · 地层伪彩勾勒坑缘')
            setbutton('rigil-mode','natural')
            snap(q,cdp,'盆地斜视 · 自然光的明暗层次')
            setbutton('candidate-turn','east');snap(q,cdp,'东侧弧面 · 辐射纹掠过弧面')
            setbutton('candidate-turn','west');snap(q,cdp,'西侧弧面 · 压低地平线读阶壁')
            setbutton('candidate-turn','north');snap(q,cdp,'北向斜视 · 另一翼射纹和旧坑')
            setbutton('candidate-turn','reverse');snap(q,cdp,'背面 · 老撞击地形，没有主盆地复制')
            n['visual']=True;n['observation']=True
            setbutton('candidate-turn','front')
            before=q.locator('#mission-meta').inner_text()
            q.keyboard.press('v');expect(q.locator('#mission-meta')).not_to_have_text(before)
            q.keyboard.press('v');expect(q.locator('#mission-meta')).to_have_text(before)
            n['preserved_v_camera_toggle']=True
            q.keyboard.press('x');expect(gate).to_have_count(0,timeout=30000)
            expect(q.locator('[data-moon=acen-i]')).to_have_attribute('aria-pressed','true')
            expect(q.locator('[data-system-planet=alpha-cen-ab]')).to_have_attribute('aria-pressed','true')
            expect(q.locator('#app')).to_have_class(re.compile('solar-mode'))
            n['return']=True;n['correct_moon_and_parent']=True
            enter('acen-i');expect(gate.locator('[data-rigil-mode=natural]')).to_have_attribute('aria-pressed','true')
            n['reentry_reset']=True
            q.keyboard.press('x');expect(gate).to_have_count(0,timeout=30000)
            n['negative_menu']=enter('proxima-d')
            expect(gate).to_have_count(0);n['negative_control']=True
    except BaseException as e:n['error']=str(e);raise
    finally:sheet();save();b.close()

if not a.hero_only:
    assert len(r['frames'])==len(set(f['sha256'] for f in r['frames']))==8
    assert not r['errors'] and not r['webgl_errors'],r
    assert all(n[k] is True for k in ['entry','visual','observation','return','negative_control','reentry_reset','preserved_v_camera_toggle'])
    data={'scope':'fixed-natural-v1','build':sha256(('atlas-drift.html '+r['atlas_sha256']+'\nexplore/atlas-explore.html '+r['explore_sha256']+'\n').encode()).hexdigest(),'targets':{'acen-i':{
       'progress':'candidate','science':{'basis':'fiction-with-analogue','source':'https://lroc.im-ldi.com/images/85','label':n['disclosure'],'checkedInEntry':True},
       'routes':{'atlas-orbit:acen-i':{'build':None,'origin':'production-browser','checks':dict.fromkeys(['entry','visual','observation','return'],'pass'),'artifact':str(a.out/'manifest.json'),'browser':r['browser'],'observed':'G→半人马座→G→Rigil I; 同机位自然/伪彩实际天体像素变化，V/X及返回和再进，非目标不启动。'}},
       'sheet':{'artifact':r['sheet']['file'],'frames':r['frames']}}}}
    data['targets']['acen-i']['routes']['atlas-orbit:acen-i']['build']=data['build']
    (a.out/'evidence.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    print(data['build'],flush=True)
