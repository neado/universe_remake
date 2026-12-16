"""Render native sky layers in memory; no server, requests or scene assets needed.

Requires project npm dependencies, Python Playwright, NumPy and Pillow.
This isolates the optical plates, not an end-to-end UI or device test.
"""
import argparse
from io import BytesIO
from pathlib import Path
from urllib.parse import urlsplit

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def fixture():
    src = (ROOT / 'src/explore/explore-scene.js').read_text(encoding='utf8')
    imports = '\n'.join(line for line in src.splitlines()
                        if line.startswith('import') and 'telescope.js' in line)
    # Reuse the actual cameras' targets, plane transforms and material selection.
    start = src.index('  #setupDeepUniverse() {')
    end = src.index('\n  }', start) + len('\n  }')
    setup = src[start:end].replace('#setupDeepUniverse()', 'setup()')
    return """<!doctype html>
        <style>body{margin:0}canvas{display:block}</style>
        <script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js",
        "three/examples/":"/node_modules/three/examples/"}}</script>
        <body><script type="module">
        import * as THREE from 'three';
        import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
        import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
        import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
        import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
        import { addCartwheelObservation, resetCartwheelObservation } from './cartwheel-observation.js';
        """ + imports + "\nclass Sky {\n" + setup + """\n}
        const sky = new Sky();
        sky.deepUniverseGroup = new THREE.Group();
        sky.deepSpaceObjects = [];
        sky.setup();
        const renderer = new THREE.WebGLRenderer({antialias:true, preserveDrawingBuffer:true});
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1;
        document.body.appendChild(renderer.domElement);
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x000103);
        scene.add(sky.deepUniverseGroup);
        const lens = new THREE.PerspectiveCamera(40,1,0.35,55000);
        const composer = new EffectComposer(renderer);
        const bloom = new UnrealBloomPass(new THREE.Vector2(600,410),0.24,0.42,1.15);
        composer.addPass(new RenderPass(scene,lens));
        composer.addPass(bloom);
        composer.addPass(new OutputPass());
        const choices = document.createElement('div'), info = document.createElement('p');
        window.expose = ([id, action, fov]) => {
          const target = sky.deepSpaceObjects.find(t=>t.id===id);
          if (action==='open') {
            choices.replaceChildren();
            info.textContent = target.desc;
            addCartwheelObservation(target, choices, info);
          } else if (action==='toggle') choices.firstChild.click();
          else if (action==='exit') resetCartwheelObservation();
          renderer.setSize(innerWidth,innerHeight);
          composer.setSize(innerWidth,innerHeight);
          bloom.setSize(innerWidth/2,innerHeight/2);
          lens.lookAt(target.dir);
          lens.aspect = innerWidth/innerHeight;
          lens.fov = fov;
          lens.updateProjectionMatrix();
          if (innerWidth > 720) composer.render();
          else renderer.render(scene,lens);
          if (renderer.getContext().getError()) throw Error('WebGL error');
          return {info:info.textContent, programs:renderer.info.programs.length,
            radius:target.size*innerHeight/(4*22000*Math.tan(fov*Math.PI/360))};
        };
        </script>"""


def route(request):
    path = urlsplit(request.request.url)
    if path.hostname != 'atlas.test':
        return request.abort()
    if path.path == '/src/explore/test.html':
        return request.fulfill(body=fixture(), content_type='text/html')
    file = (ROOT / path.path.lstrip('/')).resolve()
    if file.is_relative_to(ROOT) and file.suffix == '.js' and file.is_file():
        return request.fulfill(body=file.read_bytes(), content_type='text/javascript')
    return request.abort()


def check(page, w, h, fov):
    page.set_viewport_size(dict(width=w, height=h))

    def render(action, target='obs-cartwheel'):
        result = page.evaluate('a=>window.expose(a)', [target, action, fov])
        with Image.open(BytesIO(page.screenshot())) as image:
            return np.array(image.convert('RGB'), dtype=float), result

    def coordinates(radius):
        y, x = np.ogrid[:h, :w]
        return (x + .5 - w/2)/radius, (h/2 - y - .5)/radius

    rgb, base = render('open')
    infrared, dust = render('toggle')
    assert '中红外' in dust['info'] and dust['info'] != base['info']
    assert base['programs'] == dust['programs'], 'Mode change compiled a new shader'
    restored, restored_info = render('toggle')
    assert restored_info['info'] == base['info'] and np.array_equal(rgb, restored)
    render('toggle')
    assert np.array_equal(render('exit')[0], rgb), 'Dust setting leaked into the sky'

    x, y = coordinates(base['radius'])
    a, b = (.80*x - .60*y)*1.08, (.60*x + .80*y)*1.42
    r = np.hypot(a,b)
    rim = abs(np.hypot(a+.027,b-.078) - .685) < .045
    core, web = r < .06, abs(r - .38) < .05
    light = rgb @ [.21,.72,.07]
    miri = infrared @ [.21,.72,.07]
    assert miri[core].mean() < .70*light[core].mean(), 'Core is not suppressed'
    assert miri[web].std() > 1.30*light[web].std(), 'Spokes lost contrast'
    assert miri[rim & (a>.28)].mean() > 1.45*miri[rim & (a<-.28)].mean(), 'Outer ring lost asymmetry'

    rgb, m51 = render('view', 'obs-m51')
    x, y = coordinates(m51['radius'])
    x, y = x + .083, y + .080
    a, b = .65*x + .76*y, (-.76*x + .65*y)*1.084
    r = np.hypot(a,b)
    arms = (.12 < r) & (r < .51)
    companion = np.hypot(a - .677,b - .033) < .035
    red, green, blue = rgb[arms].T
    assert rgb[companion].mean() > 135 and rgb[r<.05].mean() > 135, 'Missing nucleus'
    assert ((red > green+45) & (red > blue+10) & (blue > green+12)).mean() > .001
    assert ((blue > red+24) & (green > red+8)).mean() > .05
    print(f'{w}×{h} {fov}° | core {light[core].mean():.1f} → {miri[core].mean():.1f}; '
          f'spoke contrast {light[web].std():.1f} → {miri[web].std():.1f}; M51 OK')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium', help='Optional Chromium executable')
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium,
                                     args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        page = browser.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('console', lambda m: errors.append(m.text) if m.type=='error' else None)
        page.route('**/*', route)
        page.goto('http://atlas.test/src/explore/test.html')
        assert not errors, errors
        page.wait_for_function('typeof window.expose==="function"')
        for config in [(1200,820,15), (1200,820,40), (390,844,15)]:
            check(page, *config)
            assert not errors, errors
        browser.close()
