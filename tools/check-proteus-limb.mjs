import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';

const neptune = SOLAR_BODIES.find(p => p.id === 'neptune');
const target = id => ({
  id, body: neptune.moons.find(m => m.id === id), isMoon: true, parentId: 'neptune', systemId: 'sol',
});
const proteus = target('proteus');
const open = (raw, state = {}) => AtlasScene.prototype.createOrbitStage.call({
  state: { seed: 'ATLAS-7', ...state }, camera: { aspect: 1.6 },
}, raw, 0, 0);
const dimensions = globe => {
  globe.geometry.computeBoundingBox();
  return globe.geometry.boundingBox.getSize(new Vector3()).divideScalar(2 * globe.geometry.parameters.radius);
};
const sphere = globe => assert(dimensions(globe).distanceTo(new Vector3(1, 1, 1)) < 1e-5);
const expected = new Vector3(1, 201 / 218, 208 / 218);
const generated = open({...proteus,procedural:true});
const genericShader = generated.primary.material.fragmentShader;
generated.dispose();
const stage = open(proteus);
const globe = stage.primary;
const { geometry, material } = globe;
assert(dimensions(globe).distanceTo(expected) < 1e-5);
assert.equal(globe.children.length, 0, 'no old spherical halo outside the reshaped limb');
assert.equal(geometry.index.count / 3, 10384);
assert.equal(material.uniforms.uTint.value.getHex(), proteus.body.color);
assert.equal(material.uniforms.uLight.value.distanceTo(stage.sunDir), 0);
assert(stage.group.getObjectByName('grand-orbit-parent:neptune'));
assert(geometry.boundingSphere.radius > stage.scale.radius, 'rounded shoulders beyond a plain ellipsoid');
assert(geometry.boundingSphere.radius < 1.05 * stage.scale.radius, 'retain flight clearance');
const { position, normal } = geometry.attributes;
const { widthSegments, heightSegments } = geometry.parameters;
const p = new Vector3(), n = new Vector3();
for (let i = 0; i < position.count; i++) {
  p.fromBufferAttribute(position, i);
  n.fromBufferAttribute(normal, i);
  assert(Math.abs(n.length() - 1) < 1e-6 && p.dot(n) > 0, 'finite, outward unit normal');
}
for (let y = 0; y <= heightSegments; y++) {
  const a = y * (widthSegments + 1), b = a + widthSegments;
  for (const attr of [position, normal]) {
    assert(p.fromBufferAttribute(attr, a).distanceTo(n.fromBufferAttribute(attr, b)) < 1e-5);
  }
}
stage.dispose();

for (const [raw, state] of [
  [proteus.body, { seed: 'sol' }],
  [{ ...proteus.body, parentId: 'neptune', isMoon: true }, { selectedMoon: 'proteus' }],
  [{ ...proteus, body: { ...proteus.body } }, { seed: 'ATLAS-9' }],
]) {
  const orbit = open(raw, state);
  assert(dimensions(orbit.primary).distanceTo(expected) < 1e-5);
  assert.equal(orbit.primary.children.length, 0);
  orbit.dispose();
}
for (const [raw, state] of [
  [{ ...target('nereid'), procedural: true }], [target('triton')], [proteus, { scaleId: 7 }],
  [{ ...proteus, parentId: 'saturn' }], [{ ...proteus, systemId: 'other' }],
  [{ ...proteus, body: { ...proteus.body, color: 0x112233 } }],
  [{ ...proteus, procedural: true }], [proteus, { systemSpec: { id: 'sol', planets: [{ ...neptune }] } }],
]) {
  const orbit = open(raw, state);
  sphere(orbit.primary);
  if (raw.id === 'triton') assert(orbit.primary.userData.naturalTritonTerrain);
  if (raw.id === 'nereid') assert.equal(orbit.primary.material.fragmentShader, genericShader);
  assert(!orbit.primary.userData.proteusVoyagerObservation);
  orbit.dispose();
}
// Direct Nereid is no longer the generic sphere: preserve the old shader
// assertion above on the procedural namesake, and distinguish both real limbs.
const nereid = open(target('nereid'));
assert(nereid.primary.userData.naturalNereidTerrain);
assert.notEqual(nereid.primary.material.fragmentShader, material.fragmentShader);
assert(dimensions(nereid.primary).distanceTo(expected) > .06);
nereid.dispose();
const distant = open({ body: neptune, isMoon: false, systemId: 'sol' });
sphere(distant.group.getObjectByName('grand-orbit-companion-moon:proteus'));
distant.dispose();
const approach = AtlasScene.prototype.createApproachGlobe.call(
  { state: { selectedPlanet: 'neptune' } }, { ...proteus, visualBody: proteus.body });
sphere(approach);
approach.geometry.dispose();
approach.material.dispose();
console.log('PASS Proteus: scoped limb, halo, topology, normals, controls, companion and approach');
