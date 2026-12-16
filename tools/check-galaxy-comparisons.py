"""Render production telescope layers and test the optional comparison control."""
import argparse
from io import BytesIO
from pathlib import Path
from urllib.parse import urlsplit

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
TARGETS = ('obs-m87', 'obs-m33', 'obs-lmc')
PAGE = """<!doctype html><style>body{margin:0}canvas{display:block}</style>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js",
"three/examples/":"/node_modules/three/examples/"}}</script><body><script type="module">
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { addGalaxyObservation, resetGalaxyObservation } from '/src/explore/galaxy-observation.js';
import { makeSky } from './fixture-sky.js';
const sky = makeSky();
const renderer = new THREE.WebGLRenderer({antialias:true, preserveDrawingBuffer:true});
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000103);
scene.add(sky.deepUniverseGroup);
const lens = new THREE.PerspectiveCamera(40,1,0.35,55000);
const composer = new EffectComposer(renderer);
const bloom = new UnrealBloomPass(new THREE.Vector2(600,410),.24,.42,1.15);
composer.addPass(new RenderPass(scene,lens));
composer.addPass(bloom);
composer.addPass(new OutputPass());
const choices = document.createElement('div'), description = document.createElement('p');
window.targets = sky.deepSpaceObjects.map(o=>o.id);
window.expose = ([id, action, fov]) => {
  const target = sky.deepSpaceObjects.find(t=>t.id===id);
  // Test this plate, not nearby overlapping plates that may have independent updates.
  for (const view of sky.deepSpaceObjects) view.mesh.visible = view === target;
  resetGalaxyObservation(id);
  if (action==='open') {
    choices.replaceChildren();
    description.textContent = target.desc;
    addGalaxyObservation(target, choices, description);
  } else if (action==='toggle') choices.firstChild.click();
  else if (action==='exit') resetGalaxyObservation();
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
  return {description:description.textContent, programs:renderer.info.programs.length,
    pressed:choices.firstChild?.getAttribute('aria-pressed'),
    mode:target.mesh.material.uniforms.uObservationCompare?.value,
    radius:target.size*innerHeight/(4*22000*Math.tan(fov*Math.PI/360))};
};
</script>"""


def fixture(root):
    src = (root / 'src/explore/explore-scene.js').read_text(encoding='utf8')
    # Source extracts the actual material dispatch and same fixed directions.
    imports = '\n'.join(line for line in src.splitlines()
                        if line.startswith('import') and 'telescope.js' in line)
    start = src.index('  #setupDeepUniverse() {')
    end = src.index('\n  }', start) + len('\n  }')
    setup = src[start:end].replace('#setupDeepUniverse()', 'setup()')
    return ("import * as THREE from 'three';\n" + imports + "\nclass Sky {\n"
            + setup + """\n}
            export function makeSky(){
              const c = new Sky();
              c.deepUniverseGroup = new THREE.Group();
              c.deepSpaceObjects = [];
              c.setup();
              return c;
            }""")


def intercept(request, baseline):
    url = urlsplit(request.request.url)
    if url.hostname != 'atlas.test':
        return request.abort()
    path = url.path
    is_base = path.startswith('/baseline/')
    if is_base and not baseline:
        return request.abort()
    root = baseline if is_base else ROOT
    if is_base:
        path = path.removeprefix('/baseline')
    if path == '/src/explore/fixture.html':
        return request.fulfill(body=PAGE, content_type='text/html')
    if path == '/src/explore/fixture-sky.js':
        return request.fulfill(body=fixture(root), content_type='text/javascript')
    file = (root / path.lstrip('/')).resolve()
    if file.is_relative_to(root) and file.suffix == '.js' and file.is_file():
        return request.fulfill(body=file.read_bytes(), content_type='text/javascript')
    return request.abort()


def mean(image, mask):
    return float(image[mask].mean())


def features(target, optical, comparison, x, y):
    old = optical @ [.21, .72, .07]
    new = comparison @ [.21, .72, .07]
    if target == 'obs-m87':
        a = .94/np.hypot(.94,.34)
        b = .34/np.hypot(.94,.34)
        along, cross = a*x+b*y, -b*x+a*y
        ridge = abs(cross) < .019
        near = ridge & (.077 < along) & (along < .110)
        far = ridge & (.330 < along) & (along < .421)
        bg = (.16 < np.hypot(x,y)) & (np.hypot(x,y) < .33) & (cross < -.08)
        ratio = lambda light: mean(light, near) / max(mean(light, far), .1)
        assert ratio(new) > 1.20 * ratio(old), 'Near jet knots not relatively enhanced'
        assert mean(new, bg) < .60 * mean(old, bg), 'Optical host dominates X-rays'
        return f'jet inner/outer {ratio(old):.2f} → {ratio(new):.2f}'
    if target == 'obs-m33':
        a, b = .57*x+.82164*y, (-.82164*x+.57*y)/np.cos(np.deg2rad(54))
        core = np.hypot(a,b) < .06
        region = np.hypot(a-.24,b+.43) < .064
        ratio = lambda light: mean(light, region) / max(mean(light, core), .1)
        assert ratio(new) > max(1.65 * ratio(old), 1.1)
        red, green, blue = comparison[region].T
        assert ((red > green+10) & (red > blue+10)).mean() > .15, 'NGC 604 not resolved'
        return f'NGC 604/core {ratio(old):.2f} → {ratio(new):.2f}'
    a, b = .93358*x-.35837*y, .35837*x+.93358*y
    bar = np.hypot((a+.004)*.7, (b+.075)*2.6) < .22
    dor = np.hypot(a-.42,b-.25) < .08
    ratio = lambda light: mean(light, dor) / max(mean(light, bar), .1)
    assert ratio(new) < .65 * ratio(old), 'Gas emission still outweighs the bar'
    assert mean(new,bar) > 25, 'Density bar is not visible'
    return f'30 Dor/bar {ratio(old):.2f} → {ratio(new):.2f}'


def check(page, old_page, out, w, h, fov):
    page.set_viewport_size(dict(width=w, height=h))
    if old_page:
        old_page.set_viewport_size(dict(width=w, height=h))

    def capture(which, target, action, suffix=None):
        result = which.evaluate('a=>window.expose(a)', [target, action, fov])
        png = which.screenshot()
        if out and suffix:
            (out / f'{target}-{w}-{h}-{fov}-{suffix}.png').write_bytes(png)
        with Image.open(BytesIO(png)) as image:
            return np.array(image.convert('RGB'), dtype=float), result

    for target in TARGETS:
        optical, first = capture(page, target, 'open', 'optical')
        comparison, alt = capture(page, target, 'toggle', 'compare')
        assert first['pressed'] == 'false' and alt['pressed'] == 'true'
        assert alt['mode'] is True and first['mode'] is False
        assert alt['description'] != first['description'] and first['programs'] == alt['programs']
        # Repeat the branch at fixed view and verify the ordinary render is unchanged.
        restored, back = capture(page, target, 'toggle')
        assert np.array_equal(optical, restored) and back['pressed'] == 'false'
        capture(page, target, 'toggle')
        exited, result = capture(page, target, 'exit')
        assert np.array_equal(optical, exited) and result['mode'] is False
        capture(page, target, 'open')
        capture(page, target, 'toggle')
        capture(page, 'obs-m1', 'view')
        left, result = capture(page, target, 'view')
        assert np.array_equal(optical, left) and result['mode'] is False
        if old_page:
            before, _ = capture(old_page, target, 'view')
            assert np.array_equal(optical, before), f'Default pixels changed: {target} at {w}×{h} {fov}°'
        yi, xi = np.ogrid[:h,:w]
        x = (xi+.5 - w/2)/first['radius']
        y = (h/2 - yi-.5)/first['radius']
        print(f'{target} {w}×{h} {fov}°: {features(target,optical,comparison,x,y)}', flush=True)

    if old_page and w == 1200 and fov == 15:
        # Other astronomers may concurrently update other targets; M1 is
        # the fixed benchmark and not part of this comparison change.
        before, _ = capture(old_page, 'obs-m1', 'view')
        after, _ = capture(page, 'obs-m1', 'view')
        assert np.array_equal(before, after), 'Control image changed: M1'
        print('Crab Nebula control pixel-identical', flush=True)


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--chromium', help='Chromium executable')
    p.add_argument('--baseline', type=Path, help='Optional pre-change checkout')
    p.add_argument('--output', type=Path, help='Optional A/B screenshot folder')
    args = p.parse_args()
    baseline = args.baseline.resolve() if args.baseline else None
    if args.output:
        args.output.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium,
                                     args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        errors = []

        def open_page(prefix):
            page = browser.new_page()
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('console', lambda m: errors.append(m.text) if m.type=='error' else None)
            page.route('**/*', lambda request: intercept(request, baseline))
            page.goto(f'http://atlas.test{prefix}/src/explore/fixture.html')
            page.wait_for_function('typeof window.expose==="function"')
            return page

        page = open_page('')
        old_page = open_page('/baseline') if baseline else None
        for config in [(1200,820,15), (1200,820,40), (390,844,15)]:
            check(page, old_page, args.output, *config)
            assert not errors, errors
        browser.close()
