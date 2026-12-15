import assert from 'node:assert/strict';
import { compileFunction } from 'node:vm';
import { MathUtils, PerspectiveCamera } from 'three';
import { AtlasScene } from '../src/scene.js';
import { buildIntraSystemWarpTargets } from '../src/scene/atlas-warp-drive.js';
import { SOLAR_BODIES } from '../src/world-data.js';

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

// Run the scalar portion of the emitted GLSL with known per-pixel footprints.
// This is a profile test; only the browser can check the actual derivatives.
const profile = shader.match(/float impact\([^{}]+\{[^{}]*?float d = [^;]+;([^{}]+)\}/)?.[1];
assert(profile?.includes('dFdx(cell)') && profile.includes('dFdy(cell)'));
const impact = compileFunction(profile.replace(/\bfloat\b/g, 'const'),
  ['max', 'abs', 'length', 'smoothstep', 'dFdx', 'dFdy', 'r', 'd', 'cell']).bind(
    null, Math.max, Math.abs, Math.abs, (a, b, x) => MathUtils.smoothstep(x, a, b), p => p.x, p => p.y);
for (const r of [.10, .19, .32]) {
  const sample = (d, x, y) => impact(r, d, { x: x*r, y: y*r }) / r;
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

const earth = open(find('earth'));
const companion = earth.group.getObjectByName('grand-orbit-companion-moon:moon');
const entry = api.createApproachGlobe.call({ state: { seed } }, { ...target, visualBody: moon });
const generic = companion.material.fragmentShader;
assert(!generic.includes(profile));
assert.equal(entry.material.fragmentShader, generic);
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
  assert.equal(s.primary.material.fragmentShader, accepted ? shader : generic);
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
