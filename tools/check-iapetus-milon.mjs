import { IAPETUS_OBSERVATION_GLSL, IAPETUS_OBSERVATION_BRANCH } from '../src/scene/iapetus-observation.js';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { MILON_AXIS, milonRelief } from '../src/scene/iapetus-milon.js';

const api = AtlasScene.prototype;
const saturn = SOLAR_BODIES.find(p => p.id === 'saturn');
const moon = saturn.moons.find(m => m.id === 'iapetus');
const target = { id: moon.id, body: moon, parentId: saturn.id, systemId: 'sol', isMoon: true };
const camera = new THREE.PerspectiveCamera(74, 1.6, .22, 28000);
const open = (raw, state) => api.createOrbitStage.call({
  camera, state: { seed: 'ATLAS-7', ...state },
}, raw, 0, 0);
const stage = open(target);
const { material, geometry } = stage.primary;
assert.equal(material.uniforms.uKind.value, 7);
assert(material.uniforms.uLight.value.equals(stage.sunDir));
assert.equal(geometry.index.count / 3, 10384);
assert.equal(stage.primary.children.length, 0);
assert(stage.group.getObjectByName('grand-orbit-parent:saturn'));
assert(material.fragmentShader.includes(milonRelief));

// Removing the height term should leave exactly the previous two-tone shader.
const generic = material.fragmentShader.replace(milonRelief, '').replace(IAPETUS_OBSERVATION_GLSL, '').replace(IAPETUS_OBSERVATION_BRANCH, '');
for (const [raw, state] of [
  [target, { procedural: true }], [target, { scaleId: 7 }], [{ ...target, parentId: 'jupiter' }],
  [{ ...target, systemId: 'other' }], [{ ...target, body: { ...moon, color: 0 } }],
  [{ body: { ...moon }, isMoon: true }], [target, { systemSpec: { id: 'sol', planets: [{ ...saturn }] } }],
]) {
  const other = open(raw, state);
  assert.equal(other.primary.material.fragmentShader, generic);
  other.dispose();
}
for (const [raw, state] of [
  [moon], [{ ...target, body: { ...moon } }], [target, { seed: 'sol' }],
  [{ ...moon, isMoon: true, parentId: 'saturn' }, { selectedMoon: moon.id }],
]) {
  const native = open(raw, state);
  assert.equal(native.primary.material.fragmentShader, material.fragmentShader);
  assert.equal(native.primary.children.length, 0);
  native.dispose();
}
const approach = api.createApproachGlobe.call({ state: { selectedPlanet: saturn.id } }, {
  ...target, visualBody: moon,
});
assert.equal(approach.material.fragmentShader, generic);
approach.geometry.dispose();
approach.material.dispose();
for (const body of saturn.moons.filter(m => m !== moon)) {
  const other = open({ ...target, id: body.id, body });
  assert(!other.primary.material.fragmentShader?.includes(milonRelief));
  other.dispose();
}

// Verify the complete rim in the actual first-person arrival camera.
const flight = {
  camera, time: 0, angles: new THREE.Euler(), state: { player: { camera: 'first', pitch: -.06 } },
  data: { grandOrbit: stage, originX: 0, originZ: 0, ship: new THREE.Object3D(), cabin: new THREE.Object3D(), stars: new THREE.Object3D() },
  direction: new THREE.Vector3(), offset: new THREE.Vector3(), goal: new THREE.Vector3(),
  target: new THREE.Vector3(), _orbitShipPos: new THREE.Vector3(),
  setFov(fov) { camera.fov = fov; camera.updateProjectionMatrix(); },
};
api.updateOrbit.call(flight, 0);
camera.position.copy(flight.goal);
camera.lookAt(flight.target);
camera.updateMatrixWorld();
stage.group.updateMatrixWorld(true);
const axis = new THREE.Vector3(...MILON_AXIS);
assert(Math.abs(axis.length() - 1) < 1e-8);
assert(Math.abs(THREE.MathUtils.radToDeg(Math.asin(axis.y)) - 67.9) < 1e-8);
const west = (THREE.MathUtils.radToDeg(Math.atan2(axis.x, -axis.z)) + 360) % 360;
assert(Math.abs(west - 270.2) < 1e-8, 'USGS longitude is west-positive');
const rim = 119 / (2 * 734.3);
const tangent = new THREE.Vector3(0, 1, 0).cross(axis).normalize();
for (let i = 0; i < 36; i++) {
  const along = tangent.clone().applyAxisAngle(axis, i * Math.PI / 18);
  const point = axis.clone().multiplyScalar(Math.cos(rim)).addScaledVector(along, Math.sin(rim));
  stage.primary.localToWorld(point.multiplyScalar(stage.scale.radius));
  const normal = point.clone().sub(stage.primary.position).normalize();
  assert(normal.dot(stage.sunDir) > .5 && normal.dot(camera.position.clone().sub(point)) > 0);
  const projected = point.project(camera);
  assert(Math.abs(projected.x) < .8 && Math.abs(projected.y) < .8 && Math.abs(projected.z) < 1);
}
// The preview cache must not reuse a prepared Milon for a generated namesake.
const cache = {
  state: { seed: 'ATLAS-7' }, camera, view: 'solar', envTargetCache: new Map([['orbit', { texture: null }]]),
  renderer: { extensions: { has: () => true }, getRenderTarget: () => null, setRenderTarget() {}, compile: () => [] },
  createOrbitStage: api.createOrbitStage,
  discardOrbitPreview() { this.orbitPreview?.stage.dispose(); this.orbitPreview = null; },
};
api.prepareOrbitPreview.call(cache, target);
const prepared = cache.orbitPreview.stage;
assert.equal(api.takeOrbitStage.call(cache, target, 0, 0), prepared);
prepared.dispose();
api.prepareOrbitPreview.call(cache, target);
cache.state.procedural = true;
const fresh = api.takeOrbitStage.call(cache, target, 0, 0);
assert.equal(fresh.primary.material.fragmentShader, generic);
fresh.dispose();
stage.dispose();
console.log('PASS: Milon in sunlight, two-tone shader preserved, aliases, controls and approach isolated.');
