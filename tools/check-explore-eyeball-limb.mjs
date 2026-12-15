// node tools/check-explore-eyeball-limb.mjs [--gpu]
// --gpu additionally requires Playwright on the Node search path and a local Edge.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';
import { createAtmosphereLimbShell } from '../src/explore/planetary-atmosphere.js';

const system = STAR_SYSTEMS.find(s => s.id === 'trappist-seven');
const iceSea = system.wonders.find(w => w.id === 'tr1-f');
assert.equal(iceSea.planetType, 'eyeball');
for (const w of system.wonders.filter(w => w.planetType)) {
  const { mesh, material, update } = createAtmosphereLimbShell(THREE, w);
  const ground = material.uniforms.uIceSeaGround.value;
  if (w === iceSea) {
    assert.ok(ground > 0 && ground < 1);
    assert.ok(Math.abs(mesh.geometry.parameters.radius * ground - w.radius) < 1e-6);
    assert.equal(material.side, THREE.BackSide);
    assert.equal(material.blending, THREE.AdditiveBlending);
    assert.equal(material.premultipliedAlpha, false);
    assert.equal(material.depthWrite, false);
    update(1, [-2, 0, 0]);
    assert.deepEqual(material.uniforms.uSunDir.value.toArray(), [-1, 0, 0]);
  } else {
    assert.equal(ground, 0, w.id + ' should retain its original limb');
  }
  mesh.geometry.dispose();
  material.dispose();
}
console.log('PASS: TRAPPIST-1 f shell radius, blend mode, sun updates and climate isolation');

if (process.argv.includes('--gpu')) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const { buildSync } = await import('esbuild');
  const { outputFiles } = buildSync({
    stdin: {
      contents: "export * as THREE from 'three'; export {createAtmosphereLimbShell} from './src/explore/planetary-atmosphere.js';",
      resolveDir: fileURLToPath(new URL('../', import.meta.url)),
    },
    bundle: true, globalName: 'limbProbe', write: false,
  });
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage({ offline: true });
    await page.addScriptTag({ content: outputFiles[0].text });
    const profiles = await page.evaluate(planetType => {
      const { THREE, createAtmosphereLimbShell } = window.limbProbe;
      const size = 1024;
      const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 12);
      camera.position.z = 4;
      const renderer = new THREE.WebGLRenderer();
      const target = new THREE.WebGLRenderTarget(size, size);
      renderer.setRenderTarget(target);
      const scene = new THREE.Scene();
      scene.add(new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.MeshBasicMaterial({ color: 0 })));
      const shell = createAtmosphereLimbShell(THREE, { radius: 1, planetType });
      scene.add(shell.mesh);
      // Sample the right-hand annulus from the opaque horizon outward, in linear RGB.
      const focal = size / 2 * camera.projectionMatrix.elements[5];
      const limb = Math.ceil(size / 2 + focal / Math.sqrt(camera.position.z ** 2 - 1));
      const row = new Uint8Array(22 * 4);
      const results = [1, -1].map(sign => {
        shell.update(0, [sign, 0, 0]);
        renderer.render(scene, camera);
        renderer.readRenderTargetPixels(target, limb, size / 2, 22, 1, row);
        return Array.from(row.filter((_, i) => i % 4 === 2));
      });
      target.dispose();
      renderer.dispose();
      return results;
    }, iceSea.planetType);
    const [day, night] = profiles;
    console.log({ day, night });
    assert.ok(day[0] > 30 && day.at(-1) === 0, 'daylight should taper to space');
    assert.ok(day.every((v, i) => i === 0 || v <= day[i - 1] + 1), 'detached outer ring');
    assert.ok(Math.max(...night) <= 1, 'lit ring leaked onto the night side');
    console.log('PASS: GPU limb profile and night-side suppression');
  } finally {
    await browser.close();
  }
}
