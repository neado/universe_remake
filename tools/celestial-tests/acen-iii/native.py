"""Replay the real Atlas Drift game; no page injection, fixture or preview route."""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
from shutil import copyfile
import json
import re
from time import monotonic
from PIL import Image, ImageDraw, ImageFont, ImageChops, ImageStat
from playwright.sync_api import sync_playwright, expect

p = ArgumentParser()
p.add_argument('--freeze', type=Path, required=True, help='frozen dist directory')
p.add_argument('--commit', required=True, help='exact tested source commit, not its base')
p.add_argument('--out', type=Path, required=True, help='new private evidence directory')
p.add_argument('--chromium', type=Path, required=True)
p.add_argument('--font', default='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc')
args = p.parse_args()
if not re.fullmatch('[0-9a-f]{40}|[0-9a-f]{64}', args.commit):
    p.error('Expected the actual tested Git SHA')
if not __debug__:
    p.error('Assertions must be enabled')
W, H = 1152, 768
TARGET = 'acen-iii'
ROUTE = 'atlas-orbit:' + TARGET
out = args.out.resolve()
out.mkdir(parents=True, exist_ok=False)
start = monotonic()


def artifact(rel):
    return {'file': rel, 'sha256': sha256((out / rel).read_bytes()).hexdigest()}


def save(rel, data):
    (out / rel).write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf8')


products = {}
for key in ('atlas-drift.html', 'explore/atlas-explore.html'):
    path = out / key
    path.parent.mkdir(parents=True, exist_ok=True)
    copyfile(args.freeze / key, path)
    products[key] = artifact(key)
build = sha256(''.join(k+' '+v['sha256']+'\n' for k, v in products.items()).encode()).hexdigest()
frames, errors, trace = [], [], []
report = dict(id=TARGET, route=ROUTE, build=build, sourceCommit=args.commit, errors=errors,
              trace=trace, scope='flight-scene', viewport=[W, H],
              wiring=['src/main.js:updateOrbitWonderHUD', 'src/scene.js:createAcenIIIRockGlobe',
                      'src/celestial-observers/_coordinator73/sync.js:syncCoordinator73',
                      'src/celestial-observers/acen-iii/survey.mjs:syncTolimanIIIWeathering',
                      'src/celestial-observers/acen-iii/index.js:uTolimanBand'])


def record(event, **fields):
    item = dict(event=event, seconds=round(monotonic()-start, 3), **fields)
    trace.append(item)
    save('replay.json', report)
    print(json.dumps(item, ensure_ascii=False), flush=True)


def sheet():
    font = lambda n: ImageFont.truetype(args.font, n, index=2 if args.font.endswith('.ttc') else 0)
    cols, tw, th = 3, 570, 380
    rows = (len(frames)+cols-1)//cols
    board = Image.new('RGB', (cols*(tw+24)+24, rows*(th+61)+140), '#0a1119')
    draw = ImageDraw.Draw(board)
    draw.text((24, 17), 'TOLIMAN  III    /    双坑与环崖    ·    飞行主景', font=font(39), fill='#fff1d4')
    draw.text((26, 81), '虚构地貌   /   ATLAS DRIFT   ·   '+ROUTE+'   /   '+build[:16]+'   /   原生全视口 1152 × 768',
              font=font(22), fill='#a3becf')
    for i, frame in enumerate(frames):
        x, y = 24+(i % cols)*(tw+24), 132+(i//cols)*(th+61)
        with Image.open(out / frame['file']) as raw:
            thumb = raw.convert('RGB').resize((tw,th), Image.Resampling.LANCZOS)
            board.paste(thumb, (x,y))
        draw.text((x, y+th+6), f'{i+1:02}   '+frame['caption'], font=font(21), fill='#dfc49e')
    board.save(out/'sheet.png')
    return artifact('sheet.png')


def compare(a,b,roi):
    # Compute only: original PNGs are full, unedited game viewports.
    with Image.open(a) as first, Image.open(b) as second:
        aa, bb = (im.convert('RGB').crop(roi) for im in (first, second))
        diff = ImageChops.difference(aa, bb)
        hist = diff.convert('L').histogram()
        return dict(roi=roi, before=sha256(aa.tobytes()).hexdigest(),
                    after=sha256(bb.tobytes()).hexdigest(),
                    changedLuma16=sum(hist[16:])/sum(hist),
                    beforeRGB=ImageStat.Stat(aa).mean, afterRGB=ImageStat.Stat(bb).mean,
                    absRGB=ImageStat.Stat(diff).mean)


def replay(page):
    app = page.locator('#app')
    scene = page.locator('#scene')
    lens = page.locator('[data-toliman-iii-geology]')
    surface = page.locator('[data-toliman-iii-surface]')
    launch = page.locator('[data-atlas-observation="acen-iii"]')
    dialog = page.locator('[data-atlas-observation-panel="acen-iii"]')
    mission = page.locator('#mission-meta')
    speed = lambda: int(re.search(r'速度\s*(-?\d+)', mission.text_content())[1])
    key = page.keyboard.press

    def tick():
        page.evaluate('()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))')

    def warp(id, inter=False):
        key('g')
        mode = 'interstellar' if inter else 'intra'
        button = page.locator(f'[data-warp-mode="{mode}"][data-warp-id="{id}"]')
        button.wait_for(state='visible')
        label = button.inner_text()
        record('G', target=id, button=label)
        button.click()
        page.wait_for_function(
            "selector=>document.querySelector(selector) && document.querySelector('#atlas-warp-banner').hidden",
            arg='[data-view=solar][aria-pressed=true]' if inter else '#app.flight-mode',
            timeout=160000)
        tick()
        if id == TARGET:
            expect(surface).to_be_visible()
            expect(launch).to_be_visible()
            expect(page.locator('#location')).to_contain_text('Toliman III')
            expect(surface.locator('button[aria-pressed=true]')).to_have_attribute('data-toliman-iii-band','natural')
            expect(lens).to_have_attribute('aria-pressed','false')
            assert speed() == 0, mission.text_content()
            record('wide / defaults', readout=surface.inner_text(), speed=speed())
        return label

    def leave(id):
        key('x')
        expect(app).to_have_class(re.compile('solar-mode'), timeout=30000)
        expect(page.locator(f'[data-moon="{id}"]')).to_have_attribute('aria-pressed','true')
        expect(page.locator('[data-system-planet="alpha-cen-ab"]')).to_have_attribute('aria-pressed','true')
        for el in (lens, surface, launch, dialog):
            expect(el).to_have_count(0)
        record('X', moon=id, selectedParent='alpha-cen-ab')

    def capture(caption, clean=True):
        expect(scene).to_be_visible()
        expect(surface).to_be_visible()
        expect(dialog).to_have_count(0)
        band = surface.locator('[aria-pressed=true]').get_attribute('data-toliman-iii-band')
        zoom = lens.get_attribute('aria-pressed')
        if clean:
            key('u')
            expect(surface).not_to_be_visible()
        tick()
        rel = f'{len(frames)+1:02}.png'
        path = out/rel
        page.screenshot(path=path, type='png', full_page=False, timeout=60000)
        with Image.open(path) as raw:
            assert raw.size == (W,H)
            extrema = raw.convert('L').getextrema()
            assert extrema[1]-extrema[0] > 55
        if clean:
            key('u')
            expect(surface).to_be_visible()
        frames.append(dict(**artifact(rel), caption=caption, route=ROUTE, build=build,
                           viewport=[W,H], origin='game-capture', captureScope='viewport'))
        record('frame', file=rel, band=band, zoom=zoom, hud=not clean,
               mission=mission.text_content(), sha256=frames[-1]['sha256'])
        return path

    def band(mode):
        b = surface.locator(f'[data-toliman-iii-band="{mode}"]')
        b.click()
        expect(b).to_have_attribute('aria-pressed','true')
        expect(surface.locator('[aria-pressed=true]')).to_have_count(1)
        record('material', control=b.inner_text(), readout=surface.locator('output').inner_text())

    def instrument():
        launch.click()
        expect(dialog).to_be_visible()
        close = dialog.locator('[data-atlas-observation-close="acen-iii"]')
        expect(close).to_be_focused()
        plate = dialog.locator('[data-acen-iii-plate]')
        expect(plate).to_have_attribute('data-acen-iii-current','approach')
        disclosure = dialog.locator('[data-candidate-disclosure]').inner_text()
        assert '虚构卫星' in disclosure
        source = dialog.locator('a').get_attribute('href')
        assert 'science.nasa.gov/resource/global-callisto-in-color' in source
        before = dialog.locator('output').inner_text()
        dialog.locator('[data-acen-iii-view="terminator"]').click()
        expect(plate).to_have_attribute('data-acen-iii-current','terminator')
        after = dialog.locator('output').inner_text()
        assert before != after
        key('Escape')
        expect(dialog).to_have_count(0)
        expect(launch).to_be_focused()
        key('Enter')
        expect(plate).to_have_attribute('data-acen-iii-current','approach')
        expect(close).to_be_focused()
        close.click()
        expect(launch).to_be_focused()
        expect(dialog).to_have_count(0)
        record('secondary instrument, no component frames submitted', default=before, selected=after,
               focus='close → Escape → launcher → Enter → close → launcher',
               disclosure=disclosure, analogue=source)

    page.goto((out/'atlas-drift.html').as_uri()+'#galaxy', wait_until='load', timeout=120000)
    expect(scene).to_be_visible()
    record('start', quality=page.locator('[data-quality][aria-pressed=true]').first.get_attribute('data-quality'))
    warp('alpha-centauri', inter=True)
    warp(TARGET)
    capture('近轨抵达 · 主星光与原生控件', False)
    a = capture('广角 · 主星光照亮多环盆地')
    band('rake')
    b = capture('同机位 · 反向掠光显出东侧内壁')
    result = compare(a,b,(470,238,735,409))
    report['mainRenderer'] = result
    record('scene RGB, HUD hidden on both frames', **result)
    assert result['changedLuma16'] > .16 and result['before'] != result['after']
    band('profile')
    capture('高程伪彩 · 青低、金高、白色喷出物', False)
    lens.click()
    expect(lens).to_have_attribute('aria-pressed','true')
    capture('近察 · 年轻双坑切入旧环崖')
    band('natural')
    capture('近察 · 暖色主星光下的双翼射纹')
    band('rake')
    capture('近察 · 反向照明与断续环崖')
    original = mission.text_content()
    key('v')
    expect(mission).not_to_have_text(original)
    record('V', before=original, after=mission.text_content())
    capture('V 切换镜头 · 掠光下的地平线')
    page.keyboard.down('a')
    try:
        tick()
    finally:
        page.keyboard.up('a')
    band('natural')
    capture('A 转向后 · 斜视亮侧断崖')
    prior = mission.text_content()
    page.keyboard.down('w')
    try:
        page.wait_for_function(r"()=>/速度\s*[1-9]/.test(document.querySelector('#mission-meta').textContent)",
                               timeout=30000)
    finally:
        page.keyboard.up('w')
    assert speed() > 0
    record('W', before=prior, after=mission.text_content(), speed=speed())
    band('profile')
    capture('W 接管飞行 · 速度与相对高程', False)
    instrument()
    leave(TARGET)
    warp(TARGET)
    instrument()
    leave(TARGET)
    for neighbor in ('acen-i','acen-ii'):
        warp(neighbor)
        expect(page.locator(f'[data-candidate-orbit="{neighbor}"]')).to_be_visible()
        for el in (surface, launch, lens, dialog):
            expect(el).to_have_count(0)
        record('neighbor isolation', neighbor=neighbor, location=page.locator('#location').text_content())
        leave(neighbor)
    assert not errors, errors
    return result


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=str(args.chromium), headless=True,
        args=['--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    report['browser'] = 'Chromium '+browser.version+' / SwiftShader'
    page = browser.new_page(viewport={'width':W,'height':H},device_scale_factor=1,reduced_motion='reduce')
    page.set_default_timeout(45000)
    expect.set_options(timeout=25000)
    page.route('**/*', lambda route: route.abort() if route.request.url.startswith(('http:', 'https:')) else route.continue_())
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda m: errors.append(m.text) if re.search(
        r'GL_INVALID|CONTEXT_LOST|Shader Error|VALIDATE_STATUS|WebGL: INVALID',m.text) else None)
    try:
        result = replay(page)
    except BaseException as exc:
        record('failure', reason=str(exc))
        if not page.is_closed():
            page.screenshot(path=out/'diagnostic-only.png', timeout=20000)
        raise
    finally:
        browser.close()

assert len(frames)==len(set(f['sha256'] for f in frames))==10
assert all(artifact(k)==v for k,v in products.items())
details = dict(kind='flight-scene', entry='#galaxy → G / Alpha Centauri → G / Toliman III',
               exit='X → alpha-cen-ab + acen-iii both selected; controls removed',
               reset='After nonzero W speed, profile and close lens: X → G → acen-iii restores 0, natural, wide',
               focus='Launch dialog → close focused; Escape to launcher; Enter restores approach; close to launcher',
               neighbor='G → acen-i and acen-ii: own panels present, Toliman III controls absent; X to same parent',
               report=artifact('replay.json'),
               change=dict(action='主星光 → 反向掠光; same camera ROI x470:735 y238:409 in 02–03; both HUD hidden',
                           channel='main-renderer', before=result['before'], after=result['after']))
save('native-proof.json', dict(schema='ATLAS-NATIVE-PROOF v1', id=TARGET, sourceCommit=args.commit,
     build=build, products=products, routes={ROUTE:details}, frames=frames, sheet=sheet()))
print(build)
