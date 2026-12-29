import assert from 'node:assert/strict';
import { compileFunction } from 'node:vm';
import { MathUtils, PerspectiveCamera } from 'three';
import { AtlasScene } from '../src/scene.js';
import { buildIntraSystemWarpTargets } from '../src/scene/atlas-warp-drive.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { createEntryDome } from '../src/scene/entry-view.js';
import { flightProfile } from '../src/scene/earth-moon-flight.js';

const api = AtlasScene.prototype;
const targets = buildIntraSystemWarpTargets(null, SOLAR_BODIES);
const find = id => targets.find(t => t.id === id);
const target = find('moon'), moon = target.body;
const seed = 'ATLAS-7', camera = new PerspectiveCamera(74, 16 / 9, .22, 28000);
const open = (raw, state) => api.createOrbitStage.call({ state: { seed, ...state }, camera }, raw, 0, 0);
const stage = open(target);
const mesh = stage.primary, shader = mesh.material.fragmentShader;
assert(mesh.material.uniforms.uLunar.value && mesh.material.uniforms.uLight.value.equals(stage.sunDir));
assert.equal(mesh.children.length, 0);
assert.equal(mesh.geometry.index.count / 3, 10384);
assert(stage.group.getObjectByName('grand-orbit-parent:earth'));

// Guided flight renders the tangent dome, not satelliteMesh's former
// impact(cell) function. Exercise the scalar profile actually used there.
assert(mesh.userData.lunarOrbitGuide && mesh.material.uniforms.uMoonMap);
const dome = createEntryDome(flightProfile(stage.scale.flightWorld));
const horizon = dome.material.fragmentShader;
const profile = horizon.match(/float lgPitProfile\([^{}]+\{([^{}]+)\}/)?.[1];
assert(profile);
assert.match(horizon,/R\*max\(length\(dFdx\(site\)\),length\(dFdy\(site\)\)\)/);
assert.match(horizon,/lgPitProfile\(d,lod\/\(pitch\*radius\),rim\)/);
assert.match(shader,/moonBase\(p, max\(length\(dFdx\(p\)\),length\(dFdy\(p\)\)\)/);
const impact = compileFunction(profile.replace(/\bfloat\b/g, 'const'),
  ['abs', 'smoothstep', 'd', 'span', 'rim']).bind(
    null, Math.abs, (a, b, x) => MathUtils.smoothstep(x, a, b));
for (const r of [.10, .19, .32]) {
  const sample = (d, x, y) => impact(d, Math.max(Math.abs(x*r),Math.abs(y*r)) / r, .32);
  assert.equal(sample(0, .03, .03), -1);
  assert(Math.abs(sample(.9, .03, .03) - .32) < 1e-8);
  assert(sample(.9, .12, .03) < .20 && sample(0, .12, .03) < -.90);
  for (const d of [0, .5, .9, 1.04, .375 / r]) {
    assert.equal(Math.abs(sample(d, .4, .03)), 0);
    let last = Infinity;
    for (let i = 0; i <= 40; i++) {
      const value = sample(d, .01, i / 100);
      assert.equal(value, sample(d, i / 100, .01));
      assert(Math.abs(value) <= last + 1e-8);
      last = Math.abs(value);
    }
  }
}
dome.material.uniforms.rock.value.dispose();
dome.material.dispose();
dome.geometry.dispose();

const earth = open(find('earth'));
const companion = earth.group.getObjectByName('grand-orbit-companion-moon:moon');
const entry = api.createApproachGlobe.call({ state: { seed } }, { ...target, visualBody: moon });
const generic = companion.material.fragmentShader;
assert(!generic.includes(profile));
assert.equal(entry.material.fragmentShader, generic);
assert(!companion.material.uniforms.uIceMode && !entry.material.uniforms.uIceMode);
assert(!companion.material.uniforms.uMoonMap && !entry.material.uniforms.uMoonMap);
for (const [accepted, raw, state] of [
  [true, { ...target, body: { ...moon, parentId: 'earth' } }],
  [true, { ...moon, isMoon: true, parentId: 'earth' }, { selectedMoon: 'moon' }],
  [false, { ...target, systemId: 'other' }],
  [false, { ...target, parentId: 'saturn' }],
  [false, { ...target, body: { ...moon, radius: .4 } }],
  [false, { ...target, body: { ...moon, procedural: true } }],
  [false, target, { scaleId: 7 }],
  [false, target, { systemSpec: { id: 'sol', planets: [{ ...find('earth').body }] } }],
]) {
  const s = open(raw, state);
  // The chart's natural globe can also be the unlabelled fallback. Only
  // the canonical selection may claim direct-orbit observation controls.
  assert.equal(!!s.primary.userData.lunarOrbitGuide, accepted);
  assert.equal(!!s.primary.material.uniforms?.uIceMode, accepted);
  assert.equal(s.primary.material.fragmentShader === shader, accepted);
  s.dispose();
}
for (const id of ['ganymede', 'iapetus']) {
  const s = open(find(id));
  assert(!s.primary.material.fragmentShader.includes(profile), id);
  s.dispose();
}
earth.dispose();
entry.geometry.dispose();
entry.material.dispose();
stage.dispose();
console.log('PASS lunar near-orbit impact sampling, selection, approach and companion isolation.');
