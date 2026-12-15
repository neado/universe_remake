import assert from 'node:assert/strict';
import { compileFunction } from 'node:vm';
import { MathUtils } from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';

function orbitShader(planet, id) {
  const body = SOLAR_BODIES.find(p => p.id === planet).moons.find(m => m.id === id);
  const stage = AtlasScene.prototype.createOrbitStage.call(
    { state: { seed: 'ATLAS-7' }, camera: { aspect: 16 / 9 } },
    { body, id, parentId: planet, isMoon: true, systemId: 'sol' }, 0, 0);
  try {
    if (id === 'ganymede') assert.equal(stage.primary.material.uniforms.uKind.value, 2);
    return stage.primary.material.fragmentShader;
  } finally {
    stage.dispose();
  }
}

// Evaluate the emitted scalar crater profile with a prescribed cell footprint.
// This does not model GPU derivatives or replace the two in-flight screenshots.
const shader = orbitShader('jupiter', 'ganymede');
const profile = shader.match(/float impact\([^{}]+\{[^{}]*?float d = [^;]+;([^{}]+)\}/)?.[1];
assert(profile?.includes('rimWidth'), 'Ganymede uses a footprint-filtered rim');
for (const [parent, id] of [['earth', 'moon'], ['jupiter', 'europa'], ['jupiter', 'callisto']]) {
  assert(!orbitShader(parent, id).includes(profile), id + ' must not use the Ganymede filter');
}
const impact = compileFunction(profile.replace(/\bfloat\b/g, 'const'),
  ['min', 'abs', 'length', 'vec2', 'smoothstep', 'fwidth', 'r', 'd', 'cell']).bind(
    null, Math.min, Math.abs, v => Math.hypot(...v), (x, y) => [x, y],
    (low, high, x) => MathUtils.smoothstep(x, low, high), span => [span, 0, 0]);

for (const radius of [.10, .17, .24, .32]) {
  const sample = (distance, px) => impact(radius, distance, px * radius) / radius;
  assert.equal(sample(0, .02), -1, 'keep a resolved bowl');
  assert(sample(.90, .02) > .30, 'keep the raised rim at close range');
  assert(sample(.90, .18) < sample(.90, .02), 'soften the rim before the floor disappears');
  assert(sample(0, .18) < -.7, 'still see the bowl with a softened rim');
  let prev = Infinity;
  for (let i = 0; i <= 100; i++) {
    const px = i / 100;
    const rim = sample(.90, px);
    assert(rim >= 0 && rim <= prev + 1e-9, 'rim fades monotonically with distance');
    assert(Math.abs(sample(.375 / radius, px)) < 1e-8, 'no cut-off at the closest cell edge');
    prev = rim;
  }
  for (const d of [0, .5, .8, .9, 1.0]) {
    assert(Math.abs(sample(d, .5)) < 1e-8, 'no unresolved relief lighting spikes');
  }
}
console.log('PASS Ganymede: resolved craters, smooth rim attenuation, cell edges and neighbor isolation.');
