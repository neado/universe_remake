import assert from 'node:assert/strict';
import { Vector3, Raycaster, FrontSide } from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { buildIntraSystemWarpTargets } from '../src/scene/atlas-warp-drive.js';

const neptune = SOLAR_BODIES.find(p => p.id === 'neptune');
const targets = buildIntraSystemWarpTargets(null, SOLAR_BODIES);
const target = targets.find(t => t.id === 'nereid');
const moon = target.body;
const open = (raw, state = {}) => AtlasScene.prototype.createOrbitStage.call({
  state: { seed: 'ATLAS-7', ...state }, camera: { aspect: 1.6 },
}, raw, 0, 0);
const special = mesh => mesh?.userData?.naturalNereidTerrain === true;
const stage = open(target), globe = stage.primary;
assert(special(globe));
const { geometry, material } = globe;
assert.equal(globe.children.length, 0, 'no generic atmospheric shell or overlays');
assert.equal(material.side, FrontSide);
assert(!material.transparent && material.depthWrite && !material.uniforms.uTime);
assert(material.uniforms.uLight.value.equals(stage.sunDir));
assert.equal(material.uniforms.uIceMode.value, 0);
assert.match(material.fragmentShader, /iceObservation\(gl_FragColor\.rgb, albedo, N, surface, view\)/);
assert(stage.group.getObjectByName('grand-orbit-parent:neptune'));
assert.equal(geometry.index.count / 3, 10384);
const R = stage.scale.radius;
geometry.computeBoundingBox();
const axes = geometry.boundingBox.getSize(new Vector3()).divideScalar(2 * R);
assert(axes.x > axes.z && axes.z > axes.y && axes.x / axes.y > 1.15 && axes.x / axes.y < 1.30);
const { position, normal } = geometry.attributes;
const { widthSegments, heightSegments } = geometry.parameters;
const p = new Vector3(), n = new Vector3();
for (let i = 0; i < position.count; ++i) {
  p.fromBufferAttribute(position, i);
  n.fromBufferAttribute(normal, i);
  assert(p.length() <= R && p.length() > .74 * R, 'within the existing flight envelope');
  assert(Math.abs(n.length() - 1) < 1e-6 && n.dot(p.normalize()) > .90);
}
for (let y = 0; y <= heightSegments; ++y) {
  const a = y * (widthSegments + 1), b = a + widthSegments;
  for (const attr of [position, normal]) {
    assert(p.fromBufferAttribute(attr, a).distanceTo(n.fromBufferAttribute(attr, b)) < 1e-5);
  }
}
stage.group.updateMatrixWorld(true);
const aim = globe.position.clone().normalize();
for (const travel of [0, 201]) {
  const eye = aim.clone().multiplyScalar(travel);
  const hit = new Raycaster(eye, aim).intersectObject(globe, false)[0];
  assert(hit?.distance > 50, 'first-person camera in front of terrain');
}
const spin = globe.rotation.y;
stage.update(11, .033, new Vector3(), true);
assert.notEqual(globe.rotation.y, spin);
let releases = 0;
for (const resource of [geometry, material]) resource.addEventListener('dispose', () => releases++);
stage.dispose();
assert.equal(releases, 2);
for (const [raw, state] of [
  [moon], [{ ...moon, isMoon: true, parentId: 'neptune' }, { selectedMoon: 'nereid' }],
  [{ ...target, body: { ...moon } }, { seed: 'ATLAS-9' }],
]) {
  const alt = open(raw, state);
  assert(special(alt.primary));
  assert.deepEqual(alt.primary.geometry.attributes.position.array, position.array);
  assert.equal(alt.primary.children.length, 0);
  alt.dispose();
}
for (const [raw, state] of [
  [{ ...target, systemId: 'elsewhere' }], [{ ...target, parentId: 'uranus' }],
  [{ ...target, procedural: true }], [{ ...target, body: { ...moon, phase: 1 } }],
  [target, { scaleId: 7 }], [target, { systemSpec: { id: 'sol', planets: [{ ...neptune }] } }],
  [targets.find(t => t.id === 'proteus')], [targets.find(t => t.id === 'triton')],
]) {
  const alt = open(raw, state);
  assert(!special(alt.primary));
  alt.dispose();
}
const distant = open(targets.find(t => t.id === 'neptune'));
const companion = distant.group.getObjectByName('grand-orbit-companion-moon:nereid');
assert(companion && !special(companion));
distant.dispose();
const approach = AtlasScene.prototype.createApproachGlobe.call(
  { state: { selectedPlanet: 'neptune', selectedMoon: 'nereid' } }, { ...target, visualBody: moon });
assert(!special(approach));
approach.geometry.dispose();
approach.material.dispose();
console.log('PASS Nereid: scoped orbit, inferred limb, seams, clearance, disposal and adjacent routes');
