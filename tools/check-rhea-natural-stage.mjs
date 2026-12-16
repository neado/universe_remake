import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { RHEA_RADIUS_KM, INKTOMI_DIAMETER_KM, INKTOMI_AXIS } from '../src/scene/rhea-natural-stage.js';

const api = AtlasScene.prototype;
const camera = new THREE.PerspectiveCamera(74, 1.6, .22, 28000);
const saturn = SOLAR_BODIES.find(p => p.id === 'saturn');
const moon = saturn.moons.find(m => m.id === 'rhea');
const target = { id: moon.id, body: moon, parentId: saturn.id, isMoon: true, systemId: 'sol' };
const open = (raw, state) => api.createOrbitStage.call({ camera, state: { seed: 'ATLAS-7', ...state } }, raw, 0, 0);
const isRhea = stage => stage.primary.userData.naturalRheaTerrain === true;
const stage = open(target);
const globe = stage.primary;
assert(isRhea(stage) && stage.group.getObjectByName('grand-orbit-parent:saturn'));
assert(globe.isMesh && globe.material.depthWrite && !globe.material.transparent);
assert.equal(globe.children.length, 0, 'no visible atmosphere or floating ray mesh');
assert.equal(globe.geometry.parameters.radius, stage.scale.radius);
assert.equal(globe.geometry.index.count / 3, 10384);
assert.deepEqual(Object.keys(globe.material.uniforms), ['uLight', 'uIceMode']);
assert(globe.material.uniforms.uLight.value.equals(stage.sunDir));

// Project the centre and the full rim using the actual first-person entry.
const flight = {
  camera, time: 0, angles: new THREE.Euler(),
  state: { player: { camera: 'first', pitch: -.06, yaw: 0 } },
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
assert.deepEqual([RHEA_RADIUS_KM, INKTOMI_DIAMETER_KM], [764, 47.2]);
const axis = new THREE.Vector3(...INKTOMI_AXIS);
assert(Math.abs(axis.length()-1) < 1e-6);
axis.normalize();
const tangent = new THREE.Vector3(1, 0, 0).cross(axis).normalize();
const extent = INKTOMI_DIAMETER_KM / (2 * RHEA_RADIUS_KM);
const center = axis.clone().multiplyScalar(stage.scale.radius);
for (const aspect of [1.6, 390/844]) {
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  for (let i = 0; i < 16; ++i) {
    const pole = tangent.clone().applyAxisAngle(axis, Math.PI * i / 8);
    const point = globe.localToWorld(center.clone().applyAxisAngle(pole, extent));
    const normal = point.clone().sub(globe.position).normalize();
    assert(normal.dot(stage.sunDir) > .35 && normal.dot(camera.position.clone().sub(point)) > 0);
    const ndc = point.project(camera);
    assert(Math.abs(ndc.x) < .9 && Math.abs(ndc.y) < .9 && Math.abs(ndc.z) < 1, 'visible sunlit rim');
  }
}
const initial = globe.localToWorld(center.clone());
stage.update(20, .033, camera.position, true);
assert(initial.distanceTo(globe.localToWorld(center.clone())) > 0, 'impact rotates with the body');
let disposed = 0;
for (const item of [globe.geometry, globe.material]) item.addEventListener('dispose', () => disposed++);
stage.dispose();
assert.equal(disposed, 2);

const accepted = [[moon], [{ ...target, body: { ...moon } }],
  [target, { systemSpec: { id: 'sol', planets: [saturn] } }],
  [{ ...moon, parentId: 'saturn', isMoon: true }, { selectedMoon: 'rhea' }]];
const rejected = [
  ...[{ id: 'dione' }, { parentId: 'uranus' }, { systemId: 'other' }, { isMoon: false },
      { isStar: true }, { procedural: true }].map(change => [{ ...target, ...change }]),
  ...[{ name: 'Other' }, { radius: .1 }, { color: 0 }, { phase: 1 }, { retrograde: true },
      { parentId: 'uranus' }, { procedural: true }].map(change => [{ ...target, body: { ...moon, ...change } }]),
  [{ body: { ...moon }, isMoon: true }], [target, { procedural: true }], [target, { scaleId: 7 }],
  [target, { systemSpec: { id: 'sol', planets: [{ ...saturn }] } }],
  [target, { systemSpec: { id: 'sol', planets: [saturn], procedural: true } }],
  [target, { systemSpec: { id: 'other', planets: [saturn] } }],
];
for (const [expected, cases] of [[true, accepted], [false, rejected]]) {
  for (const args of cases) {
    const candidate = open(...args);
    assert.equal(isRhea(candidate), expected, JSON.stringify(args));
    candidate.dispose();
  }
}
const dione = saturn.moons.find(m => m.id === 'dione');
const control = open({ ...target, body: dione, id: dione.id });
assert(!isRhea(control) && control.primary.userData.naturalDioneTerrain);
control.dispose();
const approach = api.createApproachGlobe.call({ state: { selectedPlanet: saturn.id, selectedMoon: moon.id } },
  { ...target, visualBody: moon });
assert(!approach.userData.naturalRheaTerrain && approach.material.uniforms.uKind.value === 4);
approach.geometry.dispose();
approach.material.dispose();

const rt = {
  state: { seed: 'ATLAS-7' }, camera, view: 'solar', envTargetCache: new Map([['orbit', { texture: null }]]),
  renderer: { extensions: { has: () => true }, getRenderTarget: () => null, setRenderTarget() {}, compile: () => [] },
  createOrbitStage: api.createOrbitStage,
  discardOrbitPreview() { this.orbitPreview?.stage.dispose(); this.orbitPreview = null; },
};
for (const procedural of [false, true]) {
  rt.state.procedural = procedural;
  api.prepareOrbitPreview.call(rt, target);
  const prepared = rt.orbitPreview.stage;
  assert.equal(api.takeOrbitStage.call(rt, target, 0, 0), prepared);
  assert.equal(isRhea(prepared), !procedural);
  prepared.dispose();
  api.prepareOrbitPreview.call(rt, target);
  const stale = rt.orbitPreview.stage;
  rt.state.procedural = !procedural;
  const fresh = api.takeOrbitStage.call(rt, target, 0, 0);
  assert.notEqual(fresh, stale);
  assert.equal(isRhea(fresh), procedural);
  fresh.dispose();
}
console.log(JSON.stringify({
  status: 'PASS', allowed: accepted.length + 1, denied: rejected.length, triangles: 10384,
  sunlitRimDesktopAndPortrait: true, dioneAndApproachPreserved: true, previewScope: true, disposed,
}));
