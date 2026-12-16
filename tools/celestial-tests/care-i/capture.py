"""Independent model state captures and actual G→G Atlas production-route proof."""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright
import json, os, re

p=ArgumentParser()
p.add_argument('--freeze',required=True,type=Path);p.add_argument('--chromium',required=True,type=Path)
p.add_argument('--output',required=True,type=Path);p.add_argument('--native-only',action='store_true')
a=p.parse_args()
a.output=a.output.resolve();a.freeze=a.freeze.resolve();a.chromium=a.chromium.absolute()
a.output.mkdir(parents=True,exist_ok=True)
s=a.freeze/'source/src/celestial-observers/care-i'
atlas=a.freeze/'atlas-drift.html'; explore=a.freeze/'explore/atlas-explore.html'
sha=lambda f:sha256(f.read_bytes()).hexdigest()
r={'id':'care-i','atlas_sha256':sha(atlas),'explore_sha256':sha(explore),
   'source_sha256':{f.name:sha(f) for f in sorted(s.glob('*.js'))},
   'shell_sha256':sha(s.parent/'_shared/shell.js'),'errors':[],'webgl_errors':[],'frames':[]}
report=a.output/'capture-report.json'
if a.native_only:
    prior=json.loads(report.read_text())
    for k in ['atlas_sha256','explore_sha256','source_sha256','shell_sha256']: assert r[k]==prior[k]
    r['frames']=[f for f in prior['frames'] if f['origin']=='component-capture']
    r['component']=prior['component'];r['browser']=prior['browser']

def save(): report.write_text(json.dumps(r,ensure_ascii=False,indent=2)+'\n')
def sheet():
    cols=4;cw,ch=715,575
    out=Image.new('RGB',(38+cols*cw,122+((len(r['frames'])+cols-1)//cols)*ch),'#102131')
    d=ImageDraw.Draw(out)
    family='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
    large=ImageFont.truetype(family,40);small=ImageFont.truetype(family,22)
    d.text((23,12),'龙骨冰 · 水冰波段测绘  /  ATLAS DRIFT',font=large,fill='#daf7f9')
    d.text((25,68),'虚构卫星教学扫描 · 木卫二实测单独标注 · 原生近轨及组件实截',font=small,fill='#a5d8e8')
    for i,item in enumerate(r['frames']):
        x,y=19+i%cols*cw,113+i//cols*ch
        d.rounded_rectangle((x,y,x+699,y+558),radius=9,fill='#060f1a')
        with Image.open(item['file']) as im:
            im.thumbnail((680,504),Image.Resampling.LANCZOS)
            out.paste(im,(x+(699-im.width)//2,y+(507-im.height)//2))
        d.text((x+10,y+513),f"{i+1:02}  {item['caption']}",font=small,fill='#d6f2ee')
    f=a.output/'care-i-sheet.jpg';out.save(f,quality=93,subsampling=0)
    r['sheet']={'file':str(f),'sha256':sha(f)}

def conf(page):
    page.set_default_timeout(52000)
    page.on('pageerror',lambda e:r['errors'].append(str(e)))
    page.on('console',lambda m:r['webgl_errors'].append(m.text) if any(x in m.text for x in ['Shader Error','CONTEXT_LOST','GL_INVALID','VALIDATE_STATUS']) else None)
    page.route('https://**/*',lambda req:req.abort());page.route('http://**/*',lambda req:req.abort())
    return page.locator('dialog[data-atlas-observation-panel=care-i]')

def snap(page,d,text,origin):
    f=a.output/f"{len(r['frames'])+1:02}.png"
    d.screenshot(path=f,timeout=29000,animations='disabled')
    r['frames'].append({'file':str(f),'caption':text,'sha256':sha(f),'origin':origin,'viewport':page.viewport_size})
    save()
def percent(d,attr):return float(d.locator('[data-care-'+attr+']').inner_text().strip('%').replace('−','-'))
def press(d,cat,val,touch=False):
    c=d.locator(f'[data-care-{cat}={val}]')
    (c.tap if touch else c.click)()
    assert c.get_attribute('aria-pressed')=='true'
def reference(page,d):
    page.wait_for_function("document.querySelector('[data-care-view=ref] img')?.naturalWidth===1279")
    text=d.locator('[data-care-view=ref]').inner_text()
    assert all(x in text for x in ['真实观测','NASA/JPL','PIA00834','不是用连续谱归一化后的带深图'])
    return text

def component(pw,flags,env):
    b=pw.chromium.launch(executable_path=str(a.chromium),args=flags+['--disable-gpu'],env=env)
    r['browser']=b.version
    q=b.new_page(viewport={'width':1070,'height':850},has_touch=True,device_scale_factor=1)
    d=conf(q)
    js=(s.parent/'_shared/shell.js').read_text()+'\n'
    js+='\n'.join(re.sub(r'^import [^\n]+\n','',(s/name).read_text(),flags=re.M) for name in ['model.js','europa-reference.js','index.js'])
    q.set_content('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><main id="app"></main><script type="module">'+js+
    '\nsyncKeelIceObservation(document.getElementById("app"),"carina","care-i",()=>{});</script></html>')
    launch=q.locator('[data-atlas-observation=care-i]')
    launch.click();d.wait_for(state='visible')
    assert '虚构卫星' in d.inner_text()
    def take(t): snap(q,d,t,'component-capture')
    take('默认扫描 · 1.50 µm · A 霜原')
    press(d,'channel','continuum');assert percent(d,'depth')==0
    take('1.30 µm 连续谱 · 区分表面亮暗')
    press(d,'channel','ice20');press(d,'site','ridge')
    take('2.00 µm 水冰强吸收 · B 冰脊')
    press(d,'channel','depth');press(d,'site','linea')
    take('2.00 µm 连续谱归一化 · C 暗纹')
    g=d.locator('[data-care-grain]');c=d.locator('[data-care-cover]')
    c.fill('0');g.fill('3')
    low=percent(d,'depth')
    take('细冰粒 · 干净端元、弱带深')
    g.fill('97')
    high=percent(d,'depth');assert high>low
    take('粗冰粒 · 吸收加强')
    old_cont=percent(d,'cont');c.fill('100')
    assert percent(d,'depth')<high and percent(d,'cont')<old_cont
    take('同一粗粒加暗杂质 · 变暗却变浅')
    press(d,'tab','ref');reference(q,d)
    take('真实木卫二 · Voyager 与 Galileo/NIMS')
    q.keyboard.press('Escape'); d.wait_for(state='detached')
    assert launch.evaluate('e=>e===document.activeElement')
    q.set_viewport_size({'width':390,'height':844})
    launch.tap();press(d,'site','ridge',touch=True)
    press(d,'channel','depth',touch=True)
    g.focus();q.keyboard.press('End');assert g.input_value()=='100'
    assert d.evaluate('e=>e.scrollWidth===e.clientWidth')
    d.evaluate('e=>e.scrollTop=0')
    take('390×844 触屏模拟 · 同一测绘仪')
    d.locator('[data-atlas-observation-close=care-i]').tap();d.wait_for(state='detached')
    r['component']={'same_source':True,'narrow_390x844_horizontal_overflow':False,'touch':True}
    assert len({f['sha256'] for f in r['frames']})==9
    sheet();save();b.close()
    print('Keel Ice: 9 source-confirmed component captures',flush=True)

def native(pw,flags,env):
    b=pw.chromium.launch(executable_path=str(a.chromium),args=flags+['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-sandbox'],env=env)
    q=b.new_page(viewport={'width':870,'height':670},reduced_motion='reduce',device_scale_factor=1)
    d=conf(q);n={'reduced_motion':True,'quality':'low'};r['native']=n
    q.add_init_script("""(() => {
     const req=window.requestAnimationFrame.bind(window), waiting=[];let paused=false;
     window.requestAnimationFrame=f=>req(ts=>paused?waiting.push(f):f(ts));
     window.__careFreeze=value=>{paused=Boolean(value);if(!paused)for(const f of waiting.splice(0))req(f);};
    })()""")
    try:
        q.goto(atlas.as_uri()+'#galaxy',wait_until='load',timeout=110000);q.wait_for_timeout(600)
        q.evaluate('document.querySelector("[data-quality=low]")?.click()')
        q.keyboard.press('g');q.locator('[data-warp-mode=interstellar][data-warp-id=carina]').click()
        q.wait_for_function("""document.querySelector('[data-view=solar][aria-pressed=true]') &&
          document.querySelector('#location').textContent.includes('船底座') &&
          document.querySelector('#atlas-warp-banner').hidden""",timeout=115000)
        print('Keel Ice: Carina native system reached',flush=True)
        q.keyboard.press('g')
        m=q.locator('[data-warp-mode=intra][data-warp-id=care-i]')
        n['native_menu']=m.inner_text();assert 'Keel Ice' in n['native_menu']
        m.click()
        launch=q.locator('[data-atlas-observation=care-i]')
        launch.wait_for(state='visible',timeout=110000);assert launch.count()==1
        n['entry']=True;save();print('Keel Ice: exact native orbit reached',flush=True)
        launch.focus();q.keyboard.press('Enter');d.wait_for(state='visible')
        n['opened']=True;save();print('Keel Ice: native panel opened',flush=True)
        assert '虚构卫星' in d.inner_text();press(d,'site','linea');press(d,'channel','depth')
        g=d.locator('[data-care-grain]');c=d.locator('[data-care-cover]')
        c.fill('0');g.focus();q.keyboard.press('Home');first=percent(d,'depth')
        q.keyboard.press('End');second=percent(d,'depth')
        c.fill('100');third=percent(d,'depth')
        n['depth_indicated_pct']={'fine':first,'coarse':second,'coarse_plus_dark':third}
        assert second>first and third<second and len({first,second,third})==3
        save();print('Keel Ice: actual native readout changed',n['depth_indicated_pct'],flush=True)
        q.evaluate('window.__careFreeze(true)')
        try:
            q.wait_for_timeout(350);snap(q,d,'原生近轨 · C 暗纹 2.00 µm 带深','game-capture')
            print('Keel Ice: actual native screenshot recorded',flush=True)
        finally:q.evaluate('window.__careFreeze(false)')
        n['visual']=True
        n['capture_method']='actual near-orbit dialog from exact standalone product; only RAF paused during screenshot'
        press(d,'tab','ref');n['provenance_label']=reference(q,d);n['observation']=True
        q.keyboard.press('Escape');d.wait_for(state='detached')
        assert launch.evaluate('e=>e===document.activeElement');n['focus_restored']=True
        launch.focus();q.keyboard.press('Enter');d.wait_for(state='visible')
        assert d.locator('[data-care-grain]').input_value()=='48'
        assert d.locator('[data-care-site=frost]').get_attribute('aria-pressed')=='true'
        n['reset_verified']=True
        d.locator('[data-atlas-observation-close=care-i]').click(force=True);d.wait_for(state='detached')
        q.keyboard.press('x');launch.wait_for(state='detached',timeout=45000)
        n['return']=True
    except Exception as e:n['failure']=str(e);raise
    finally:
        sheet();save();b.close()
    print('Keel Ice: exact native entry, observation, screenshot, Esc/focus/reopen/X PASS',flush=True)

with sync_playwright() as pw:
    flags=['--no-sandbox','--no-zygote','--disable-dev-shm-usage']
    env={**os.environ,'LD_LIBRARY_PATH':str(a.chromium.parent)}
    if not a.native_only: component(pw,flags,env)
    native(pw,flags,env)
assert len(r['frames'])==len({f['sha256'] for f in r['frames']})==10
assert not r['errors'] and not r['webgl_errors'],r
