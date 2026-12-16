"""Run isolated browser interactions; optionally record original, uncropped JPEGs."""
import argparse, functools, hashlib, json, os, pathlib, shutil, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[3]
EVIDENCE = ROOT / 'docs/celestial/sir3-ii/evidence'
FILES = ['src/celestial-observers/sir3-ii/index.mjs',
         'src/celestial-observers/sir3-ii/model.mjs',
         'src/celestial-observers/sir3-ii/shader.mjs',
         'tools/celestial-tests/sir3-ii/preview.html']
PRESETS = {
    'arrival': '环外进近与母星星环', 'disk': '正照全貌与断阶弧', 'grazing': '低太阳的断阶陡崖',
    'crosslight': '反向照明下的同一断阶', 'relief': '断阶的归一化高程伪色', 'pole': '高纬度的弧带尾端',
    'far': '背面古坑群与月缘', 'south': '南纬古坑低地高程伪色',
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
            page = browser.new_page(viewport={'width':960,'height':642}, device_scale_factor=1, reduced_motion='reduce')
            page.set_default_timeout(25000)
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.on('requestfailed', lambda r: errors.append(f'{r.url} {r.failure}'))
            response = page.goto(url, wait_until='load')
            assert response and response.ok and page.title() == 'Canis II | ATLAS 组件验收'
            enter = page.locator(f'#enter[data-route="{ROUTE}"]')
            section = page.locator('#observer > section')
            ready = "document.querySelector('#observer > section')?.dataset.render === 'ready'"
            enter.click()
            section.wait_for()
            print('Entered observer', flush=True)
            page.wait_for_function(ready + " || document.querySelector('#observer > section')?.dataset.render === 'failed'")
            assert section.get_attribute('data-render') == 'ready', (page.locator('#observer .alert').inner_text(), errors)
            print('Observer drew its first frame', flush=True)
            for i, (preset, description) in enumerate(PRESETS.items(), 1):
                draws = int(section.get_attribute('data-draws'))
                page.locator(f'#observer [data-view="{preset}"]').click()
                page.wait_for_function(f"Number(document.querySelector('#observer > section').dataset.draws) > {draws}")
                assert section.get_attribute('data-preset') == preset
                assert section.get_attribute('data-mode') == ('1' if preset in ('relief','south') else '0')
                page.mouse.move(1,1)
                page.wait_for_function("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))")
                if args.capture:
                    EVIDENCE.mkdir(parents=True,exist_ok=True)
                    path = EVIDENCE / f'{i:02d}-{preset}.jpg'
                    original = page.screenshot(path=path, animations='disabled', scale='css', type='jpeg', quality=89)
                    assert original.startswith(b'\xff\xd8\xff') and len(original)>9000
                    frames.append(dict(file=path.name, preset=preset, description=description,
                                       classification='component-render', viewport='960 × 642', sha256=sha(original)))
            mode = page.locator('#observer button[data-mode]')
            mode.click()
            assert mode.get_attribute('aria-pressed') == 'false'
            sun = page.locator('#observer [data-field=sun]')
            sun.focus()
            old = sun.input_value()
            page.keyboard.press('ArrowLeft')
            assert int(sun.input_value()) == int(old)-1
            page.keyboard.press('Escape')
            section.wait_for(state='detached')
            assert enter.evaluate('element=>document.activeElement===element')
            assert 'south' in page.locator('#result').inner_text()
            enter.click()
            page.wait_for_function(ready)
            assert section.get_attribute('data-preset') == 'arrival'
            page.locator('#observer [data-exit]').click()
            section.wait_for(state='detached')
            assert 'arrival' in page.locator('#result').inner_text()
            page.set_viewport_size({'width':390,'height':740})
            enter.click()
            page.wait_for_function(ready)
            assert page.evaluate('document.documentElement.scrollWidth === window.innerWidth')
            page.locator('#observer [data-view="disk"]').click()
            assert section.get_attribute('data-preset') == 'disk'
            page.locator('#observer [data-exit]').click()
            section.wait_for(state='detached')
            browser.close()
        assert not errors, errors
        assert not args.capture or len({f['sha256'] for f in frames}) == len(PRESETS)
        result = dict(result='PASS', classification='component-render', native_candidate_route='NOT WIRED',
                      route=ROUTE, build_sha256=digest, build_inputs=assets,
                      browser=f'Chromium {version}', backend='ANGLE SwiftShader requested',
                      tested=['enter via visible fixture route button','8 camera/illumination views',
                              'relative elevation false-color toggle','keyboard changes lighting slider',
                              'Escape exit + focus restoration','re-entry resets state','button exit',
                              '390px simulated viewport: no horizontal overflow, preset and exit reachable'],
                      unverified=['native game route with this component','physical mobile device'])
        if args.capture:
            (EVIDENCE/'results.json').write_text(json.dumps(dict(result,files=frames),ensure_ascii=False,indent=2)+'\n')
            header = '# Canis II：组件渲染原图\n\n同一构建，不同机位或观察模式，未裁剪、未合成图像。不是原生游戏实拍，未接线，不算原生验收通过。\n\n'
            header += f'- 构建 SHA-256（静态 ES 模块构建）：{digest}\n- [浏览器结果和文件哈希](results.json)\n'
            header += '- 构建标识为按仓库相对路径排序的 SHA-256 清单的 SHA-256（每行：SHA256、两个空格、文件路径、换行）。\n\n'
            table = '| 原图 | 观测内容 | 图片 SHA-256 |\n| --- | --- | --- |\n'
            table += ''.join(f"| [{f['file']}]({f['file']}) | {f['description']} | {f['sha256']} |\n" for f in frames)
            (EVIDENCE/'README.md').write_text(header+table)
        print(json.dumps(dict(result,frames=len(frames)),ensure_ascii=False))
    finally:
        server.shutdown()
        server.server_close()

if __name__ == '__main__':
    main()
