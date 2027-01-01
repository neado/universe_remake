"""Freeze and replay the installed Notus instrument, never a component harness.

From a clean checkout after node build-html.mjs and node tools/build-explore.mjs:
  python tools/celestial-tests/proxima-c-ii/native.py /private/new/proof-directory
Requires Pillow, Playwright with Chromium and a CJK font. CHROMIUM_PATH and
CJK_FONT can override browser executable and Truetype/OpenType font paths.
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
ID = 'proxima-c-ii'
ROUTE = 'atlas-orbit:' + ID
OTHER = 'proxima-c-i'
PRODUCTS = ('atlas-drift.html', 'explore/atlas-explore.html')
WIDTH, HEIGHT = 1440, 960


def sha(data):
    return hashlib.sha256(data).hexdigest()


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def contact_sheet(out, frames, build):
    path = os.environ.get('CJK_FONT', '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc')
    head = ImageFont.truetype(path, size=26)
    body = ImageFont.truetype(path, size=18)
    tiny = ImageFont.truetype(path, size=14)
    sheet = Image.new('RGB', (1636, 103 + 398 * ((len(frames)+2)//3)), '#08131f')
    draw = ImageDraw.Draw(sheet)
    draw.text((20, 14), 'NOTUS  /  诺托斯  ·  原生观测仪    |    虚构冰卫星与环掩模拟', font=head, fill='#d7f6eb')
    draw.text((20, 60), ROUTE + '    /    ' + str(WIDTH) + ' × ' + str(HEIGHT) +
              '    /    BUILD  ' + build[:24] + '    /    NOT FLIGHT ACCEPTANCE',
              font=tiny, fill='#9dcbd3')
    for n, frame in enumerate(frames):
        x, y = 20 + n%3*538, 94 + n//3*398
        with Image.open(out / frame['file']) as im:
            sheet.paste(im.resize((522,348), Image.Resampling.LANCZOS), (x,y))
        draw.text((x, y+353), f'{n+1:02d}   '+frame['caption'],font=body,fill='#d7eee5')
    sheet.save(out / 'contact.png')


def trial(page, out, build):
    errors, traces, frames = [], [], []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.set_default_timeout(75000)
    launch = lambda key: page.locator(f'[data-atlas-observation="{key}"]')
    panel = lambda key: page.locator(f'dialog[open][data-atlas-observation-panel="{key}"]')
    station = panel(ID).locator('.atlas-notus-observer')
    canvas = station.locator('canvas')
    action = lambda key: station.locator(f'button[data-action="{key}"]')
    geom = station.locator('#notus-geometry')
    marker = station.locator('.meter output')
    t0 = time.monotonic()

    def note(event, **values):
        item = dict(event=event, seconds=round(time.monotonic()-t0, 2), **values)
        print(item, flush=True)
        traces.append(item)

    def settle():
        page.evaluate("() => new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))")

    def shot(name, caption):
        settle()
        file = f'{len(frames)+1:02d}-{name}.png'
        raw = page.screenshot(path=str(out/file), type='png', full_page=False)
        frames.append(dict(file=file, sha256=sha(raw), caption=caption, route=ROUTE,
                           build=build, origin='game-capture', captureScope='viewport', viewport=[WIDTH,HEIGHT]))
        note('frame', file=file, location=page.locator('#location').text_content())

    def warp(body, mode='intra'):
        page.keyboard.press('g')
        item = page.locator(f'[data-warp-mode="{mode}"][data-warp-id="{body}"]')
        item.wait_for()
        note('G', selected=item.inner_text(), body=body)
        item.click()
        if mode == 'interstellar':
            page.locator(f'[data-system-branch="{body}"][aria-pressed=true]').wait_for(state='attached')
        else:
            launch(body).wait_for()
        page.locator('#atlas-warp-banner').wait_for(state='hidden')
        page.locator('#app.warp-active').wait_for(state='detached')
        settle()

    def state():
        settle()
        return station.evaluate("""host => {
          const root=host.shadowRoot, el=s=>root.querySelector(s);
          return {view:el('.station').dataset.view, render:el('.stage').dataset.render,
            gain:el('#notus-gain').value, focus:root.activeElement?.dataset.action,
            guides:el('[data-action=guides]').ariaPressed, reference:el('[data-action=reference]').ariaPressed,
            path:el('#notus-geometry').value, reading:el('.meter output').value};
        }""")

    def instrument():
        launch(ID).click()
        station.locator('.stage[data-render=ready]').wait_for()
        info = state()
        note('open Notus', **info)
        assert info['view'] == 'approach' and info['focus'] == 'exit'
        assert info['gain'] == '1' and info['reference'] == 'false' and info['guides'] == 'true'
        return info

    def leave(body, how):
        if how == 'Escape':
            page.keyboard.press(how)
        else:
            action('exit').click()
        panel(body).wait_for(state='detached')
        settle()
        focus = page.evaluate('() => document.activeElement.dataset.atlasObservation')
        assert focus == body, focus
        note('closed', control=how, focus=focus, location=page.locator('#location').text_content())

    def signal():
        settle()
        info = state()
        # Read back unchanged WebGL pixels directly from the presented instrument.
        # q maps via (2*pixel - size)/height. This ROI stays within the gold aperture.
        pixels = canvas.evaluate("""async canvas => {
          const gl=canvas.getContext('webgl'), w=canvas.width, h=canvas.height;
          const r=Math.max(1,Math.floor(h*.009));
          const x=Math.round((w+.06025*h)/2)-r, y=Math.round((1-.24975)*h/2)-r;
          const data=new Uint8Array(4*(2*r)**2);
          gl.readPixels(x,y,2*r,2*r,gl.RGBA,gl.UNSIGNED_BYTE,data);
          const hash=await crypto.subtle.digest('SHA-256',data);
          const sha256=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
          let sum=0;
          for(let i=0;i<data.length;i+=4)sum+=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];
          return {size:[w,h],roiBottomLeft:[x,y,2*r,2*r],sha256,meanLuma:+(4*sum/data.length).toFixed(3)};
        }""")
        note('measured', ui=info, gl=pixels)
        return {**pixels, 'reading':info['reading'], 'path':info['path']}

    page.goto((out/PRODUCTS[0]).as_uri(),wait_until='domcontentloaded',timeout=120000)
    page.locator('[data-lc=map]').click()
    page.locator('#boot-splash').wait_for(state='hidden')
    note('star chart', location=page.locator('#location').text_content())
    warp('alpha-centauri', 'interstellar')
    warp(ID)
    assert not launch(OTHER).count()
    shot('orbit','诺托斯近轨 · 观测入口')
    start = instrument()
    shot('approach','全貌 · 折脊与母星环')
    action('plane').click()
    geom.press('End')
    assert geom.input_value() == '18'
    shot('north','环面上方 +18°')
    geom.press('Home')
    assert geom.input_value() == '-18'
    shot('south','环面下方 −18° · 近侧翻转')
    action('scarp').click()
    canvas.press('ArrowRight')
    canvas.press('ArrowUp')
    shot('scarps','折脊与冰崖 · 方向键近察')
    action('basin').click()
    action('guides').click()
    station.locator('#notus-gain').press('ArrowRight')
    assert state()['gain'] == '1.1'
    shot('basin','撞击盆地 · 增益 1.1 倍')
    action('eclipse').click()
    action('reset').click()
    baseline = signal()
    assert baseline['path'] == '58'
    shot('screen','路径 58% · 密环遮挡')
    action('reference').click()
    control = signal()
    assert control['reading'] == '100.0%' and baseline['reading'] != control['reading']
    assert baseline['size'] == control['size'] and baseline['roiBottomLeft'] == control['roiBottomLeft']
    assert baseline['sha256'] != control['sha256'] and baseline['meanLuma'] < control['meanLuma']
    shot('reference','同机位无环对照 · 月面复现')
    action('reference').click()
    assert signal() == baseline
    geom.press('Home')
    assert signal()['reading'] == '100.0%'
    shot('start','路径起点 · 取样区在环带前')
    geom.press('End')
    end = signal()
    assert end['path'] == '100' and end['reading'] != baseline['reading']
    shot('end','路径终点 · 取样区接近环缘')

    # Leave non-default settings in place, then exercise both return paths.
    action('reference').click()
    action('guides').click()
    station.locator('#notus-gain').press('End')
    altered = state()
    assert altered['gain']=='2.4' and altered['reference']=='true' and altered['guides']=='false'
    note('before exit', **altered)
    leave(ID, 'Escape')
    assert instrument() == start
    action('plane').click()
    assert geom.input_value() == '1.2'
    action('eclipse').click()
    assert signal() == baseline
    leave(ID, '返回近轨')
    warp(OTHER)
    assert not launch(ID).count() and not panel(ID).count()
    launch(OTHER).click()
    panel(OTHER).wait_for()
    assert not page.locator('.atlas-notus-observer').count()
    note('sibling', heading=panel(OTHER).locator('header h2').first.inner_text(), notusHosts=0)
    leave(OTHER, 'Escape')
    warp(ID)
    assert not launch(OTHER).count() and instrument() == start
    action('eclipse').click()
    assert signal() == baseline
    leave(ID, '返回近轨')
    assert not errors, errors
    return frames, {'route':ROUTE, 'events':traces, 'errors':errors, 'ring':baseline, 'reference':control,
                    'browser':page.context.browser.version, 'reducedMotion':'reduce', 'deviceScaleFactor':1}

def main():
    out = Path(sys.argv[1]).resolve()
    out.mkdir(parents=True,exist_ok=False)
    source = subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()
    subprocess.run(['git','diff','--exit-code','HEAD','--','src','tools','assets','index.html','explore.html'],
                   check=True,cwd=ROOT)
    assert ID in [t['id'] for t in json.loads((ROOT/'coordination/targets.json').read_text())['targets']
                  if t['routes']==[ROUTE]]

    def artifact(file):
        return {'file':file,'sha256':sha((out/file).read_bytes())}

    (out/'explore').mkdir()
    for p in PRODUCTS:
        shutil.copyfile(ROOT/'dist'/p, out/p)
    products = {p:artifact(p) for p in PRODUCTS}
    build = sha(''.join(p+' '+products[p]['sha256']+'\n' for p in PRODUCTS).encode('ascii'))
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,
            args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
        try:
            page=browser.new_page(viewport={'width':WIDTH,'height':HEIGHT},
                                  device_scale_factor=1, reduced_motion='reduce', locale='zh-CN')
            page.context.set_offline(True)
            frames, report=trial(page,out,build)
        except Exception:
            print('Last visible text:', page.locator('body').inner_text(timeout=4000)[:600],flush=True)
            page.screenshot(path=str(out/'failure.png'),timeout=10000)
            raise
        finally:
            browser.close()

    report.update(sourceCommit=source,build=build, scope='native-instrument only; fiction; Chromium SwiftShader',
                  wiring=['src/main.js','src/celestial-observers/_coordinator73/sync.js',
                          'src/celestial-observers/proxima-c-ii/observer.atlas.mjs'])
    write_json(out/'report.json', report)
    contact_sheet(out,frames,build)
    route = dict(kind='native-instrument',entry='追光 → 星图 → G → 半人马座 α → G → proxima-c-ii → 诺托斯近轨观测',
                 exit='Esc 与返回近轨分别关闭，原观测按钮恢复焦点。',
                 reset='从增益 2.4、对照、隐藏标线退出；重开为接近、增益 1.0、标线开、对照关、环面 1.2°、路径 58%。G 往返后再次复测。',
                 neighbor='G → proxima-c-i → 北风观测；无 Notus 入口与实例。G → proxima-c-ii 后无北风入口。',
                 focus='打开时位于返回近轨；两种退出均回到触发按钮。', report=artifact('report.json'),
                 change=dict(channel='instrument-renderer', action='05 掩光，路径 58% → 无环对照；同一月面孔内 WebGL RGBA SHA-256',
                             before=report['ring']['sha256'], after=report['reference']['sha256']))
    manifest = dict(schema='ATLAS-NATIVE-PROOF v1', id=ID, sourceCommit=source,build=build,
                    products=products,routes={ROUTE:route},frames=frames,sheet=artifact('contact.png'))
    proof = out/'native-proof.json'
    write_json(proof,manifest)
    subprocess.run(['node', 'tools/celestial-native-proof.mjs',str(proof)],cwd=ROOT,check=True)


if __name__=='__main__':
    main()
