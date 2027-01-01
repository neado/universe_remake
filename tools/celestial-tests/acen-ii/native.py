"""Native orbit proof only. Uses no preview, API state overrides or synthetic app events.
Usage: python3 native.py --freeze /private/dist --commit <git HEAD> --out /private/new-proof
Requires Chromium, Playwright, Pillow, NumPy and a CJK font.
"""
from argparse import ArgumentParser
import base64
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
import shutil
from time import perf_counter

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright, expect

parser=ArgumentParser()
parser.add_argument('--freeze',type=Path,required=True)
parser.add_argument('--out',type=Path,required=True)
parser.add_argument('--commit',required=True)
parser.add_argument('--chromium',default='/usr/bin/chromium')
parser.add_argument('--font',default='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc')
args=parser.parse_args()
assert re.fullmatch(r'(?:[a-f0-9]{40}|[a-f0-9]{64})',args.commit)
root=args.out.resolve()
root.mkdir(exist_ok=False,parents=True,mode=0o700)
source=args.freeze.resolve()
assert 'alignTolimanIISite' in (source/'atlas-drift.html').read_text(), 'Missing native sightline integration'
target='acen-ii'
route='atlas-orbit:acen-ii'
width,height=1280,800
def digest(path): return sha256(path.read_bytes()).hexdigest()
def artifact(path): return {'file':str(path.relative_to(root)),'sha256':digest(path)}
def write(name,v):
    file=root/name
    file.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    return artifact(file)
products={}
for key in ['atlas-drift.html','explore/atlas-explore.html']:
    dest=root/key
    dest.parent.mkdir(exist_ok=True)
    shutil.copyfile(source/key,dest)
    assert digest(dest)==digest(source/key)
    products[key]=artifact(dest)
build=sha256(''.join(k+' '+v['sha256']+'\n' for k,v in products.items()).encode()).hexdigest()
frames=[]
report={'target':target,'route':route,'products':products,'build':build,'sourceCommit':args.commit,
    'scope':'flight-scene; fictional terrain, not observed features or actual spectra',
    'wiring':['src/scene.js:createTolimanIIGlobe (grand-orbit primary)',
      'src/celestial-observers/acen-ii/observer.mjs:sculptTolimanII, shadeTolimanII, sightline',
      'src/celestial-observers/_coordinator73/sync.js:syncInline and getTolimanIICanvasSampler',
      'src/main.js:activeObservationCanvasSampler and orbit pointerup'],
    'input':'Visible game controls via Playwright mouse/keyboard, browser viewport screenshots. CDP precise JS coverage observes native calls; no game state or event injection.',
    'errors':[],'events':[],'frames':frames}
start=perf_counter()
def note(action,**facts):
    report['events'].append({'action':action,'seconds':round(perf_counter()-start,3),**facts})
    print(action,json.dumps(facts,ensure_ascii=False)[:420],flush=True)
    write('trial.json',report)
def tick():
    page.evaluate('() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))')
def focus():
    return page.evaluate("""() => {
        const a=document.activeElement;
        return {tag:a?.tagName,id:a?.id,connected:a?.isConnected,
                inTarget:!!a?.closest('[data-candidate-orbit="acen-ii"]'),
                hidden:!!a?.closest('[inert],[hidden],dialog:not([open])')};
    }""")
def viewport():
    tick()
    assert page.viewport_size=={'width':width,'height':height}
    raw=cdp.send('Page.captureScreenshot',{'format':'png','fromSurface':True,
                  'captureBeyondViewport':False,'optimizeForSpeed':True})
    data=base64.b64decode(raw['data'])
    with Image.open(BytesIO(data)) as im:
        assert im.size==(width,height) and im.format=='PNG'
        im.verify()
    return data
def snap(caption):
    n=len(frames)+1
    assert gate.count()==1 and page.locator('#app.flight-mode').count()==1
    assert page.locator('#atlas-warp-banner').is_hidden()
    f=root/f'{n:02}.png'
    f.write_bytes(viewport())
    frame=dict(**artifact(f),caption=caption,route=route,build=build,origin='game-capture',
               captureScope='viewport',viewport=[width,height])
    assert not any(x['sha256']==frame['sha256'] for x in frames)
    frames.append(frame)
    note('capture '+f.name,caption=caption,readout=info.text_content())
    return f
def sheet():
    cols=3;cw,ch=544,394
    size=(32+cols*cw,132+ch*((len(frames)+cols-1)//cols))
    out=Image.new('RGB',size,'#071019')
    d=ImageDraw.Draw(out)
    def label(x,y,s,size=19,tint='#c9e4f1'):
        f=ImageFont.truetype(args.font,size)
        d.text((x,y),s,fill=tint,font=f)
    label(26,8,'TOLIMAN II    /    错移冰脊 · 原生近轨飞行',38,'#f6e1b1')
    label(28,66,'ALPHA CENTAURI   ·   Atlas Drift    /    虚构冰卫星与模拟地貌    /    原始全视口 1280 × 800     /    BUILD   '+build[:16])
    for i,frame in enumerate(frames):
        x=22+cw*(i%cols);y=120+ch*(i//cols)
        with Image.open(root/frame['file']) as im:
            out.paste(im.convert('RGB').resize((528,330),Image.Resampling.LANCZOS),(x,y))
        label(x,y+337,f'{i+1:02}   '+frame['caption'])
    path=root/'toliman-ii.png'
    out.save(path)
    return artifact(path)
def counters():
    # takePreciseCoverage resets after every observation; these are interval counts.
    calls={'triggerShotVFX':0,'getOrbitRay':0,}
    for script in cdp.send('Profiler.takePreciseCoverage')['result']:
        if 'atlas-drift.html' not in script['url']: continue
        for fn in script['functions']:
            name=fn['functionName']
            if name in calls: calls[name]+=fn['ranges'][0]['count']
    return calls
def check_aimed_input(action,xy,drag=False):
    x,y=xy
    assert page.evaluate('([x,y])=>document.elementFromPoint(x,y)?.id==="scene"',[x,y]),xy
    counters()
    page.mouse.move(x,y)
    page.mouse.down()
    if drag:
        page.mouse.move(x+28,y+8,steps=3)
        page.mouse.move(x,y,steps=3)
    page.mouse.up()
    tick()
    count=counters()
    note(action,xy=[x,y],observed=count,readout=info.inner_text(),focus=focus())
    assert not any(count.values()),count
def enter(body):
    page.keyboard.press('g')
    button=page.locator('[data-warp-mode=intra][data-warp-id="'+body+'"]')
    text=button.inner_text()
    button.click()
    page.wait_for_function("document.querySelector('#app.flight-mode') && document.querySelector('#atlas-warp-banner').hidden")
    tick()
    note('G → '+body,menu=text,location=page.locator('#location').inner_text(),focus=focus())
    return text
def leave(body):
    page.keyboard.press('x')
    expect(page.locator('#app')).to_have_class(re.compile('solar-mode'))
    expect(gate).to_have_count(0)
    moon=page.locator('[data-moon="'+body+'"]')
    parent=page.locator('[data-system-planet="alpha-cen-ab"]')
    expect(moon).to_have_attribute('aria-pressed','true')
    expect(parent).to_have_attribute('aria-pressed','true')
    f=focus()
    assert f['connected'] and not f['inTarget'] and not f['hidden'],f
    note('X → '+body,moon=moon.inner_text(),parent=parent.inner_text(),focus=f)
    return f
def hide():
    page.keyboard.press('u');expect(gate).to_be_hidden()
def show():
    page.keyboard.press('u');expect(gate).to_be_visible()
def mode(channel):
    b=gate.locator('[data-acen-ii-mode="'+channel+'"]')
    b.click()
    expect(b).to_have_attribute('aria-pressed','true')
    expect(b).to_be_focused()
    note('mode '+channel,readout=info.inner_text(),focus=focus())
def align(region):
    b=gate.locator('[data-acen-ii-region="'+region+'"]')
    b.click()
    expect(info).to_contain_text('点取')
    expect(b).to_be_focused()
    note('aim '+region,readout=info.inner_text(),focus=focus())
    match=re.search(r'左起 (\d+)%，上起 (\d+)%',info.inner_text())
    assert match,info.inner_text()
    rect=page.locator('#scene').bounding_box()
    return tuple(round(rect[k]+rect[span]*int(n)/100)
                for k,span,n in [('x','width',match[1]),('y','height',match[2])])
def check_record(total,word):
    expect(info).to_contain_text('本次记录 '+str(total))
    expect(info).to_contain_text('记录 '+word)
    expect(info).to_contain_text('对照 '+str(total)+'/4')
def default_state():
    expect(gate).to_be_visible()
    expect(gate.locator('[data-acen-ii-mode=natural]')).to_have_attribute('aria-pressed','true')
    expect(info).to_contain_text('入场朝向 · 自然色 · 本次记录 0 · 对照 0/4')
    f=focus()
    assert f['connected'] and not f['hidden']
    return info.inner_text()
def region_of_interest(a,b,anchor):
    x,y=anchor
    r=64
    bounds=(x-r,y-r,x+r,y+r)
    assert 0<=x-r<x+r<width and 0<=y-r<y+r<height
    def compute(p):
        with Image.open(p) as im: rgb=np.asarray(im.convert('RGB').crop(bounds))
        return rgb,{'frame':p.name,'rgbSha256':sha256(rgb.tobytes()).hexdigest(),
            'meanRGB':[round(n,3) for n in rgb.mean(axis=(0,1)).tolist()]}
    aa,left=compute(a);bb,right=compute(b)
    delta=np.abs(aa.astype('int16')-bb.astype('int16'))
    diff=float((delta.max(axis=2)>=16).mean())
    assert diff>.12,(left,right,diff)
    report['comparison']={'action':'自然色 → 斜照；同一停船位置、镜头、双脊和显示尺寸，均 U 隐藏 HUD，星体保持原生慢自转',
       'boundsXYXYExclusive':bounds,'before':left,'after':right,
       'fractionMaxChannelDiffAtLeast16':diff,'meanAbsoluteRGBDiff':float(delta.mean())}
    note('main-renderer delta',comparison=report['comparison'])
    return {'action':report['comparison']['action'],'channel':'main-renderer',
            'before':left['rgbSha256'],'after':right['rgbSha256']}
def open_galaxy():
    page.goto((root/'atlas-drift.html').as_uri()+'#galaxy',wait_until='load')
    page.keyboard.press('g')
    star=page.locator('[data-warp-mode=interstellar][data-warp-id=alpha-centauri]')
    label=star.inner_text()
    star.click()
    page.wait_for_function("document.querySelector('[data-view=solar][aria-pressed=true]') && document.querySelector('#atlas-warp-banner').hidden")
    note('G → Alpha Centauri',menu=label)

def record_fire(action,dispatch):
    attempts=[]
    # The first physical input can load the orbit model asynchronously.
    # A positive control must enter the actual game VFX function.
    for _ in range(3):
        counters()
        dispatch()
        tick()
        attempts.append(counters())
        if attempts[-1]['triggerShotVFX']:break
    note(action,attempts=attempts,focus=focus())
    assert sum(c['triggerShotVFX'] for c in attempts)==1 and sum(c['getOrbitRay'] for c in attempts)>=1
    return attempts

def start_page():
    global page,cdp,gate,info
    page=browser.new_page(viewport={'width':width,'height':height},device_scale_factor=1,reduced_motion='reduce')
    page.set_default_timeout(115000)
    page.on('pageerror',lambda e: report['errors'].append(str(e)))
    page.on('console',lambda m: report['errors'].append(m.text)
       if any(key in m.text for key in ['GL_INVALID','CONTEXT_LOST','Shader Error','VALIDATE_STATUS','Shader validation failed']) else None)
    page.route(re.compile('^https?://'),lambda r:r.abort())
    cdp=page.context.new_cdp_session(page)
    cdp.send('Profiler.enable')
    cdp.send('Profiler.startPreciseCoverage',{'callCount':True,'detailed':False})
    gate=page.locator('[data-candidate-orbit=acen-ii]')
    info=gate.locator('[data-candidate-readout]')
    open_galaxy()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=args.chromium,args=[
        '--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    report['browser']={'engine':browser.version,'backendRequested':'ANGLE SwiftShader',
        'viewport':[width,height],'dpr':1,'prefersReducedMotion':True}
    try:
        start_page()
        menu=enter(target)
        assert 'Toliman II' in menu
        expect(page.locator('#location')).to_contain_text('Toliman II')
        initial=default_state()
        disclosure=gate.locator('[data-candidate-disclosure=acen-ii]').inner_text()
        assert '虚构卫星' in disclosure and '不是实测' in disclosure
        report['science']={'statement':disclosure,'analogyOnly':gate.locator('a').first.get_attribute('href')}
        snap('正式 G 入口 · 初始近轨，记录为零')
        # Keep the same camera for both mode measurements. Do not crop the originals.
        check_aimed_input('sky miss',(round(width*.58),round(height*.29)))
        expect(info).to_contain_text('未命中登记地貌')
        expect(info).to_contain_text('本次记录 0')
        anchor=align('shear')
        check_aimed_input('drag beyond threshold and back',anchor,True)
        expect(info).to_contain_text('本次记录 0')
        expect(info).to_contain_text('点取')
        check_aimed_input('natural shear sample',anchor)
        check_record(1,'错移双脊')
        check_aimed_input('duplicate shear sample',anchor)
        check_record(1,'错移双脊')
        hide();natural=snap('错移双脊 · 自然色下的旧裂带');show()
        mode('relief')
        hide();relief=snap('同机位斜照 · 脊壁阴影与分叉');show()
        delta=region_of_interest(natural,relief,anchor)
        check_aimed_input('relief shear sample',anchor)
        check_record(2,'错移双脊')
        mode('natural')
        basin=align('basin')
        check_aimed_input('natural basin sample',basin)
        check_record(3,'暗色凹地')
        hide();snap('暗色凹地 · 坑缘与中央隆起');show()
        mode('survey')
        hide();snap('地貌伪色 · 暖色裂带切过盆地');show()
        plains=align('plains')
        check_aimed_input('survey northern plains sample',plains)
        check_record(4,'北侧冰原')
        snap('北侧冰原 · 四项地貌取样已齐')
        mode('natural')
        hide();snap('冰原本色 · 裂带延展至视界');show()
        gate.locator('[data-candidate-turn=reverse]').click()
        expect(info).to_contain_text('背面')
        hide();snap('背面半球 · 低角度光照与脊线');show()
        gate.locator('[data-candidate-turn=west]').click()
        expect(info).to_contain_text('西侧')
        # A physical flight look down to follow the terrain; do not inject a camera.
        look=(int(width*.59),int(height*.30))
        assert page.evaluate('([x,y])=>document.elementFromPoint(x,y)?.id==="scene"',look)
        counters()
        page.mouse.move(*look);page.mouse.down()
        page.mouse.move(look[0]-18,look[1]+192,steps=5);page.mouse.up()
        tick()
        dragged=counters()
        note('pilot look down',fromXY=look,toXY=[look[0]-18,look[1]+192],counts=dragged,readout=info.inner_text())
        assert not any(dragged.values())
        expect(info).to_contain_text('本次记录 4')
        hide();snap('西侧俯瞰 · 玩家拖动镜头');show()
        assert not focus()['inTarget']
        attempts=record_fire('real Space',lambda: page.keyboard.press('Space'))
        expect(info).to_contain_text('本次记录 4')
        meta=page.locator('#mission-meta')
        before=meta.inner_text()
        page.keyboard.press('v')
        expect(meta).not_to_have_text(before)
        third=meta.inner_text()
        hide();snap('V 追尾视角 · 星舰与冰壳同框');show()
        page.keyboard.press('v')
        expect(meta).not_to_have_text(third)
        note('player V and revert',first=before,chase=third,restored=meta.inner_text())
        page.keyboard.down('w')
        try:
            expect(meta).to_have_text(re.compile(r'速度 [1-9]\d*'),timeout=30000)
        finally:
            page.keyboard.up('w')
        note('W thrust',before=before,after=meta.inner_text())
        after_x=leave(target)
        enter(target)
        reset=default_state()
        assert initial==reset
        note('reopen reset',first=initial,second=reset,focus=focus())
        # Check keyboard ownership after keyboard-real Space on an actual focused button.
        mode('relief')
        counters()
        page.keyboard.press('Space')
        tick()
        keyboard=counters()
        assert not any(keyboard.values()) and focus()['inTarget']
        note('focused control Space',coverage=keyboard,focus=focus())
        leave(target)
        sibling=enter('acen-i')
        expect(gate).to_have_count(0)
        expect(page.locator('[data-acen-ii-mode]')).to_have_count(0)
        expect(page.locator('[data-candidate-orbit=acen-i]')).to_be_visible()
        note('same-session sibling isolation',menu=sibling,focus=focus())
        leave('acen-i')
        # Fresh game launch for an independent positive pointer control. A previous
        # Space can keep the peaceful orbit's encounter cooldown latched.
        page.context.close()
        start_page()
        enter('acen-i')
        expect(gate).to_have_count(0)
        assert page.evaluate('([x,y])=>document.elementFromPoint(x,y)?.id==="scene"',anchor)
        sibling_shot=record_fire('fresh Rigil I physical tap at same canvas point',lambda:page.mouse.click(*anchor))
        leave('acen-i')
        assert not report['errors'],report['errors']
        assert 8<=len(frames)<=16
        for path,record in products.items():
            assert digest(root/path)==record['sha256']==digest(source/path)
        sheet_ref=sheet()
        trial=write('trial.json',report)
        event={'kind':'flight-scene','entry':'G → Alpha Centauri → G → '+menu,
               'exit':'X → solar-mode; moon acen-ii and parent alpha-cen-ab selected (aria-pressed=true)',
               'reset':'G → '+reset,'neighbor':'G → '+sibling+'; acen-ii controls absent; identical tap yielded a native shot in separate fresh session',
               'focus':'mode buttons receive focus; Space activates focused button, not fire. X from panel → '+str(after_x),
               'report':trial,'change':delta}
        proof=write('native-proof.json',{'schema':'ATLAS-NATIVE-PROOF v1','id':target,
              'build':build,'products':products,'routes':{route:event},'frames':frames,
              'sourceCommit':args.commit,'sheet':sheet_ref})
        print('Files ready for verification and independent replay:',proof,flush=True)
    except BaseException as exc:
        report['failure']=str(exc)
        write('trial.json',report)
        raise
    finally:
        browser.close()
