import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {MARTIAN_MOONS, MARS_SKY_SOL_SECONDS, martianStarlight, setMartianMoonTopocentric}
  from './martian-surface-sky.js';
import {createExpeditionSky, getExpeditionBiome} from './surface-expedition.js';

const degrees = x => x*180/Math.PI;
const p = new THREE.Vector4(), d = new THREE.Vector4();
const vec = [p,d];
const cycle = moon => MARS_SKY_SOL_SECONDS / ((24.6229 / moon.hours)-1);
const zenith = moon => -moon.phase / (2*Math.PI) * cycle(moon);
const diam = out => 2 * degrees(Math.asin(out.w));
const eastern = out => out.x*.48 - out.z*.87727;

test('apparent size follows topocentric distance; east/west rise depends on relative rotation', () => {
  MARTIAN_MOONS.forEach((moon,i) => {
    const a = zenith(moon), out = vec[i];
    setMartianMoonTopocentric(out,moon,a);
    const over = diam(out);
    assert.ok(i===0?(.19<over&&over<.23):(.030<over&&over<.041));
    setMartianMoonTopocentric(out,moon,a - Math.abs(cycle(moon))*.162);
    assert.ok(out.y > 0 && out.y < .5 && diam(out) < over);
    assert.ok(i===0 ? eastern(out)<0 : eastern(out)>0);
    setMartianMoonTopocentric(out,moon,a + Math.abs(cycle(moon))*.5);
    assert.ok(out.y<-.99);
    assert.ok(Math.abs(out.x*out.x+out.y*out.y+out.z*out.z-1)<2e-5);
  });
});

test('night starlight, high atmosphere and dust transitions do not change exposure', () => {
  assert.equal(martianStarlight(.72,0,0,0),0);
  assert.equal(martianStarlight(.02,0,0,0),0);
  assert.ok(martianStarlight(-.60,0,.04,0)>.59);
  assert.ok(martianStarlight(-.60,0,.97,.43)<.24);
  assert.ok(martianStarlight(.72,125,.04,0)>.69);
});

test('only genuine Mars opt-in removes decorative sky spheres; alternate sites use their own profile', () => {
  const biome = getExpeditionBiome('ATLAS-7:mars', true);
  const native = createExpeditionSky(biome,{observerId:'mars'});
  assert.equal(native.children.length,1);
  assert.equal(native.userData.updateObserver(5,0,.04,0),0);
  const uniforms = native.userData.skyUniforms;
  const before = uniforms.uPhobos.value.toArray();
  uniforms.uSunDirection.value.set(0,-1,0);
  assert.ok(native.userData.updateObserver(34,0,.04,0)>.59);
  assert.notDeepEqual(uniforms.uPhobos.value.toArray(),before);
  const rustFallback = createExpeditionSky(biome);
  assert.equal(rustFallback.userData.updateObserver,undefined);
  assert.equal(rustFallback.children.length,3);
  for (const id of ['earth','moon','procedural-rust-canyon']) {
    const control = createExpeditionSky(id.startsWith('procedural') ? biome : getExpeditionBiome('ATLAS-7:'+id),{observerId:id});
    if (id !== 'moon') assert.equal(control.userData.updateObserver,undefined);
    assert.equal(control.userData.skyUniforms.uPhobos,undefined);
  }
});

test('native Mars shader uses the existing thin atmosphere at 0/14/82/136; no stale 68→136 override', () => {
  const biome = getExpeditionBiome('ATLAS-7:mars', true);
  const shader = createExpeditionSky(biome,{observerId:'mars'}).children[0].material.fragmentShader;
  const source = shader.match(/if \(uMartian > 0\.5\) atmo = 1\.0 - smoothstep\((\d+\.\d+), (\d+\.\d+), uAltitude\);\s+#ifdef MARTIAN_OBSERVER\s*(?:\/\/[^\n]+\n\s*)?gl_FragColor = vec4\(renderMartianSky\(dir,sun,atmo,/);
  assert.ok(source, 'both paths must use the same Martian envelope before dispatch');
  const [lower,upper] = source.slice(1).map(Number);
  assert.deepEqual([0,14,82,136].map(h=>1-THREE.MathUtils.smoothstep(h,lower,upper)), [1,1,0,0]);
  assert.ok(!/renderMartianSky\([^\n]+float altitude/.test(shader), 'profile must not calculate a duplicate ascent envelope');
  const seam = readFileSync(new URL('../scene.js',import.meta.url),'utf8');
  assert.match(seam,/const isMars = !target\?\.procedural && !target\?\.isMoon[^;]+\) === 'sol';/);
});
