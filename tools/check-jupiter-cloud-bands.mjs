import assert from 'node:assert/strict';
import { compileFunction } from 'node:vm';
import { MathUtils } from 'three';
import { createJupiterAtmosphereMaterial } from '../src/scene/celestial-showcase.js';
import { createGrandOrbitStage } from '../src/scene/grand-orbit.js';

// Exercise the emitted scalar GLSL, not a second set of reference coefficients.
// This is a profile check; the rendered views still need a WebGL comparison.
const preview = createJupiterAtmosphereMaterial({ quality: 'low' });
const shader = preview.material.fragmentShader;
preview.dispose();
const body = shader.match(/float jupiterBandProfile\(float latitude\)\s*\{([^{}]+)\}/)?.[1];
assert(body, 'Jupiter must have a latitude profile');
const profile = compileFunction(body.replace(/\bfloat\b/g, 'const'),
  ['abs', 'cos', 'mix', 'smoothstep', 'latitude']).bind(null,
    Math.abs, Math.cos, MathUtils.lerp, (lo, hi, x) => MathUtils.smoothstep(x, lo, hi));
const at = degrees => profile(MathUtils.degToRad(degrees));

for (const direction of [-1, 1]) {
  const temperate = at(direction * 33) - at(direction * 28);
  assert(temperate > 0.25 && temperate < at(0) - at(direction * 11),
    'narrow temperate bands remain distinct but weaker than equatorial belts');
  // Preserve the order through modest local displacements from the flow field.
  for (const offset of [-2, 0, 2]) {
    const zone = at(offset);
    const belt = at(direction * 11 + offset);
    const tropical = at(direction * 22 + offset);
    assert(zone > 0 && belt < 0 && tropical > 0, 'light zone / dark belt / light tropics');
    assert(zone - belt > 1 && tropical - belt > 0.8, 'belts retain contrast under shear');
  }
}
assert(at(-17) < at(17), 'the two belt edges should not be mirror copies');
let prev = at(-90);
for (let i = -899; i <= 900; i++) {
  const value = at(i / 10);
  assert(Number.isFinite(value) && Math.abs(value) <= 1, 'bounded belt profile');
  assert(Math.abs(value - prev) < 0.10, 'smooth transitions between bands');
  prev = value;
}

const planet = { id: 'jupiter' };
assert.match(shader, /bandWavePrimary\s*=\s*jupiterBandProfile\(warpedLat\)/);
const orbit = createGrandOrbitStage({ body: planet });
const moon = createGrandOrbitStage({ body: { id: 'europa' }, parentBody: planet, isMoon: true });
try {
  const parent = moon.group.getObjectByName('grand-orbit-parent:jupiter');
  assert.equal(orbit.primary.material.fragmentShader, shader);
  assert.equal(parent.material.fragmentShader, shader);
  orbit.primary.material.uniforms.uJovianBand.value = 2;
  assert.equal(parent.material.uniforms.uJovianBand.value, 0, 'parent stays in visible light');
} finally {
  orbit.dispose();
  moon.dispose();
}
console.log('PASS Jupiter: equatorial and temperate profiles, orbit, parent and independent channels.');
