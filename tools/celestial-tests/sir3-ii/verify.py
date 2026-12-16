"""Canis II: visible controls, measured section, teardown and uncropped evidence."""
import argparse, functools, hashlib, json, os, pathlib, shutil, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[3]
EVIDENCE = ROOT / 'docs/celestial/sir3-ii/evidence'
FILES = ['src/celestial-observers/sir3-ii/' + p + '.mjs'
         for p in ('index','model','shader','terrain')] + ['tools/celestial-tests/sir3-ii/preview.html']
PRESETS = {
    'arrival': '断阶冰峡：崖顶起伏遮住星空，后方为宽环母星。净景。',
    'disk': '全盘：两组交错的断阶、坑缘及观测控件。',
    'grazing': '斜光 A：左上入射；陡崖在沟底投下长影。净景。',
    'crosslight': '斜光 B：机位和地形锁定，右下入射。净景。',
    'relief': '高程伪色与虚线剖面：暗谷、断阶、坑缘的相对高度，不是实测地形。',
    'pole': '北望：高纬坑群与低仰角环面。净景。',
    'far': '背面：老盆地和低地弧沟，主断阶不可见。净景。',
    'south': '南纬：喷出纹与叠压旧坑、中央突起。净景。'
}
ROUTE = 'atlas-orbit:sir3-ii'
def sha(value):
    return hashlib.sha256(value).hexdigest()

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--capture', action='store_true')
    args = parser.parse_args()
    server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/tools/celestial-tests/sir3-ii/preview.html'
    errors, frames = [], []
    assets = {path: sha((ROOT / path).read_bytes()) for path in FILES}
    digest = sha(''.join(f'{assets[path]}  {path}\n' for path in sorted(assets)).encode())
    try:
        with sync_playwright() as p:
            executable = os.environ.get('CHROMIUM_BIN') or shutil.which('chromium') or shutil.which('chromium-browser')
            launch = dict(headless=True, args=['--no-sandbox','--disable-dev-shm-usage',
                    '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
            if executable:
                launch['executable_path'] = executable
            browser = p.chromium.launch(**launch)
            version = browser.version
            print('Chromium ' + version, flush=True)
            page = browser.new_page(viewport={'width':1600,'height':900}, device_scale_factor=1, reduced_motion='reduce')
            page.set_default_timeout(45000)
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.on('requestfailed', lambda r: errors.append(f'{r.url} {r.failure}'))
            response = page.goto(url, wait_until='load')
            assert response and response.ok and page.title() == 'Canis II | ATLAS 组件验收'
            enter = page.locator(f'#enter[data-route="{ROUTE}"]')
            section = page.locator('#observer > section')
            result = page.locator('#result')
            canvas = page.locator('canvas')
            hud = page.locator('.hud')
            def arrive():
                enter.click()
                section.wait_for()
                page.wait_for_function("['ready','failed'].includes(document.querySelector('#observer > section')?.dataset.render)")
                assert section.get_attribute('data-render') == 'ready', (page.locator('.alert').inner_text(), errors)
                assert section.get_attribute('data-preset') == 'arrival'
                assert canvas.bounding_box()['width']==page.viewport_size['width']
                assert canvas.bounding_box()['height']==page.viewport_size['height']
                assert not page.locator('.alert').is_visible()
                assert hud.is_visible()
                assert page.locator('h1').inner_text()=='Canis II'
                assert page.locator('h2').first.inner_text()=='断阶冰峡'
            def check_return(preset,n):
                section.wait_for(state='detached')
                assert enter.evaluate('el=>document.activeElement===el')
                assert result.get_attribute('data-route') == ROUTE
                assert result.get_attribute('data-id') == 'sir3-ii'
                assert result.get_attribute('data-exits') == str(n)
                assert preset in result.inner_text()
                assert page.locator('canvas').count()==0
            def change(action):
                old=int(section.get_attribute('data-draws'))
                action()
                page.wait_for_function(f"Number(document.querySelector('#observer > section').dataset.draws) > {old}")
                assert section.get_attribute('data-render')=='ready' and not errors, errors
            def record(key, text):
                if not args.capture:
                    return
                page.mouse.move(1,1)
                page.wait_for_function("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))")
                EVIDENCE.mkdir(parents=True,exist_ok=True)
                path=EVIDENCE/f'{len(frames)+1:02d}-{key}.jpg'
                raw=page.screenshot(path=path, animations='disabled', scale='css', type='jpeg', quality=90)
                assert raw.startswith(b'\xff\xd8\xff') and len(raw)>15000
                dims=page.viewport_size
                frames.append(dict(file=path.name, preset=section.get_attribute('data-preset'),
                          description=text, classification='component-render', hud=hud.is_visible(),
                          viewport=f"{dims['width']} × {dims['height']}",sha256=sha(raw)))
                print(path.name,len(raw),flush=True)

            arrive()
            renderer=canvas.evaluate("""canvas=>{
                const gl=canvas.getContext('webgl2');
                const ext=gl.getExtension('WEBGL_debug_renderer_info');
                return gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
            }""")
            mode=page.locator('button[data-mode]')
            scan=page.locator('[data-scan]')
            for preset,description in PRESETS.items():
                if preset!='arrival':
                    change(page.locator(f'[data-view="{preset}"]').click)
                assert section.get_attribute('data-preset')==preset
                assert section.get_attribute('data-mode')==str(int(preset=='relief'))
                if preset=='relief':
                    scan.click()
                    assert '% R' in page.locator('#stats').inner_text()
                    assert page.locator('.scan path').get_attribute('d').startswith('M')
                    before=page.locator('.scan path').get_attribute('d')
                    page.locator('[data-scan-y]').press('ArrowRight')
                    assert page.locator('.scan path').get_attribute('d')!=before
                    assert page.locator('#line-out').inner_text()=='51%'
                clean=preset not in ('disk','relief')
                if clean:
                    page.locator('[data-clean]').click()
                    assert not hud.is_visible()
                record(preset,description)
                if clean:
                    page.keyboard.press('h')
                    assert hud.is_visible()
                if preset=='relief':
                    scan.click()
                    assert not page.locator('.transect').is_visible()
            change(mode.click)
            assert mode.get_attribute('aria-pressed')=='true'
            change(mode.click)
            assert mode.get_attribute('aria-pressed')=='false'
            page.locator('[data-tune]').click()
            sun=page.locator('[data-field=sun]')
            old=int(sun.input_value())
            change(lambda:sun.press('ArrowLeft'))
            assert int(sun.input_value())==old-1
            page.locator('#tune [data-close]').click()
            lon=page.locator('[data-field=lon]')
            zoom=page.locator('[data-field=range]')
            old=lon.input_value(),zoom.input_value()
            page.mouse.move(800,420)
            page.mouse.down()
            change(lambda:page.mouse.move(905,387))
            page.mouse.up()
            assert lon.input_value()!=old[0] and hud.is_visible()
            change(lambda:page.mouse.wheel(0,-120))
            assert float(zoom.input_value())>float(old[1])
            change(page.locator('[data-reset]').click)
            assert (lon.input_value(),zoom.input_value())==old
            page.locator('[data-info]').click()
            assert all(s in page.locator('#info').inner_text() for s in ['观测','推演','虚构','天狼星','卡西尼'])
            page.locator('#info [data-close]').click()
            canvas.click()
            assert not hud.is_visible()
            page.keyboard.press('Escape')
            check_return('south',1)
            arrive()
            page.locator('[data-exit]').click()
            check_return('arrival',2)
            page.set_viewport_size({'width':390,'height':844})
            arrive()
            assert page.evaluate('document.documentElement.scrollWidth === window.innerWidth')
            assert all(b.bounding_box()['x']+b.bounding_box()['width']<=391 for b in page.locator('nav button').all())
            change(lambda:page.keyboard.press('2'))
            assert section.get_attribute('data-preset')=='disk'
            change(lambda:page.keyboard.press('6'))
            scan.click()
            page.locator('[data-scan-y]').press('ArrowDown')
            assert page.locator('#line-out').inner_text()=='49%'
            change(mode.click)
            record('meridian','窄屏 390 × 844 模拟：北纬等高线及横切剖面。不是手机真机。')
            page.locator('[data-exit]').click()
            check_return('pole',3)
            browser.close()
        assert not errors, errors
        assert not args.capture or len({f['sha256'] for f in frames})==9
        result=dict(result='PASS',classification='component-render',native_candidate_route='NOT WIRED',
                    route=ROUTE,build_sha256=digest,build_inputs=assets,browser=f'Chromium {version}',
                    backend=renderer,device_scale_factor=1,
                    tested=['visible fixture route button','8 presets, including fixed-camera opposite illumination',
                        'sliding terrain transect, false color, science panel','manual light, drag, zoom and reset',
                        'clean view button and keyboard','Escape and button exits, exact callback and focus restoration',
                        'reset on re-entry','390 x 844 simulated viewport, keyboard selection and exit'],
                    unverified=['native game route with this component','physical mobile device'])
        if args.capture:
            (EVIDENCE/'results.json').write_text(json.dumps(dict(result,files=frames),ensure_ascii=False,indent=2)+'\n')
            header='# Canis II · 断阶冰峡 / 组件渲染原图\n\n同一冻结构建的九张独立浏览器原图。无剪裁、拼贴或后期绘图；不是原生游戏实拍，不计原生验收。03、04 为同一机位的反向照明实验，不是同一图像调色。\n\n'
            header+=f'- 构建 SHA-256：`{digest}`。\n- [构建输入、浏览器与逐图 SHA-256](results.json)。\n'
            header+='- 固定排序以仓库相对路径为准，对各行「SHA256、两个空格、相对路径、LF」拼成的 UTF-8 清单再求 SHA-256。\n\n'
            table='| 原图 | 观测内容 | 图片 SHA-256 |\n| --- | --- | --- |\n'
            table+=''.join(f"| [{f['file']}]({f['file']}) | {f['description']} | `{f['sha256']}` |\n" for f in frames)
            (EVIDENCE/'README.md').write_text(header+table)
        print(json.dumps(dict(result,frames=len(frames)),ensure_ascii=False))
    finally:
        server.shutdown()
        server.server_close()

if __name__ == '__main__':
    main()
