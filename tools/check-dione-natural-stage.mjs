import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { WISP_AXIS } from '../src/scene/dione-natural-stage.js';

const api = AtlasScene.prototype;
const saturn = SOLAR_BODIES.find(p => p.id === 'saturn');
const moon = saturn.moons.find(m => m.id === 'dione');
const target = { id: moon.id, body: moon, parentId: saturn.id, systemId: 'sol', isMoon: true };
const camera = new THREE.PerspectiveCamera(74, 1.6, .22, 28000);
const base = { seed: 'ATLAS-7' };
const open = (raw, state) => api.createOrbitStage.call({ camera, state: { ...base, ...state } }, raw, 0, 0);
const hasIce = stage => stage.primary.userData.naturalDioneTerrain === true;
const stage = open(target);
const globe = stage.primary;
assert(hasIce(stage));
assert(globe.isMesh && globe.material.depthWrite && !globe.material.transparent);
assert.equal(globe.children.length, 0, 'no generic Rayleigh shell or overlays');
assert.equal(globe.geometry.parameters.radius, stage.scale.radius);
assert.equal(globe.geometry.index.count / 3, 10384, 'retain the generic near-orbit triangle budget');
assert.deepEqual(Object.keys(globe.material.uniforms), ['uLight', 'uIceMode']);
assert(globe.material.uniforms.uLight.value.equals(stage.sunDir));
assert(stage.group.getObjectByName('grand-orbit-parent:saturn'));

// Use the actual first-person camera and the rotating terrain's local anchor.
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
const axis = new THREE.Vector3(...WISP_AXIS).normalize();
const point = globe.localToWorld(axis.multiplyScalar(stage.scale.radius));
const normal = point.clone().sub(globe.position).normalize();
assert(normal.dot(stage.sunDir) > .3 && normal.dot(camera.position.clone().sub(point)) > 0);
for (const aspect of [1.6, 390/844]) {
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  const ndc = point.clone().project(camera);
  assert(Math.abs(ndc.x) < .8 && Math.abs(ndc.y) < .8 && Math.abs(ndc.z) < 1, 'entry landmark in frame');
}
const spin = globe.rotation.y;
stage.update(20, .033, camera.position, true);
assert.notEqual(globe.rotation.y, spin);
let disposed = 0;
for (const item of [globe.geometry, globe.material]) item.addEventListener('dispose', () => disposed++);
stage.dispose();
assert.equal(disposed, 2);

const accepted = [
  [moon], [{ ...target, body: { ...moon } }], [target, { systemSpec: { id: 'sol', planets: [saturn] } }],
  [{ ...moon, parentId: 'saturn', isMoon: true }, { selectedMoon: 'dione' }],
];
const rejected = [
  ...[{ id: 'rhea' }, { parentId: 'jupiter' }, { systemId: 'other' }, { isMoon: false },
      { isStar: true }, { procedural: true }].map(change => [{ ...target, ...change }]),
  ...[{ name: 'Other' }, { radius: .6 }, { color: 0 }, { phase: 1 }, { retrograde: true },
      { parentId: 'uranus' }, { procedural: true }].map(change => [{ ...target, body: { ...moon, ...change } }]),
  [{ body: { ...moon }, isMoon: true }], [target, { procedural: true }], [target, { scaleId: 7 }],
  [target, { systemSpec: { id: 'sol', planets: [{ ...saturn }] } }],
  [target, { systemSpec: { id: 'sol', planets: [saturn], procedural: true } }],
  [target, { systemSpec: { id: 'other', planets: [saturn] } }],
];
for (const [expected, cases] of [[true, accepted], [false, rejected]]) {
  for (const args of cases) {
    const candidate = open(...args);
    assert.equal(hasIce(candidate), expected, JSON.stringify(args));
    candidate.dispose();
  }
}
// A raw record gets implicit moon status by identity, never merely by id.
// A chart copy without explicit Sol/Saturn (or the equivalent) remains generic.
const registered = ['Triton', 'Tethys', 'Miranda', 'Dione'];
for (const name of registered) {
  const native = SOLAR_BODIES.flatMap(p => p.moons ?? []).find(m => m.id === name.toLowerCase());
  const marker = 'natural' + name + 'Terrain';
  const raw = open(native);
  assert.equal(raw.primary.userData[marker], true, name + ' raw catalog record');
  raw.dispose();
  const orphan = open({ body: { ...native }, isMoon: true });
  assert(!orphan.primary.userData[marker], name + ' unproven copy');
  orphan.dispose();
}
const rhea = saturn.moons.find(m => m.id === 'rhea');
const neighbor = open({ ...target, body: rhea, id: rhea.id });
assert(!hasIce(neighbor) && neighbor.scale.tier === 'moon', 'Rhea remains independent');
neighbor.dispose();
const procedural = open({ ...target, body: rhea, id: rhea.id }, { procedural: true });
assert.equal(procedural.primary.material.uniforms.uKind.value, 4, 'generic satellite route preserved');
procedural.dispose();
const approach = api.createApproachGlobe.call({ state: { selectedPlanet: saturn.id, selectedMoon: moon.id } },
  { ...target, visualBody: moon });
assert(!approach.userData.naturalDioneTerrain && approach.material.uniforms.uKind.value === 4);
approach.geometry.dispose();
approach.material.dispose();

const rt = {
  state: { ...base }, camera, view: 'solar', envTargetCache: new Map([['orbit', { texture: null }]]),
  renderer: { extensions: { has: () => true }, getRenderTarget: () => null, setRenderTarget() {}, compile: () => [] },
  createOrbitStage: api.createOrbitStage,
  discardOrbitPreview() { this.orbitPreview?.stage.dispose(); this.orbitPreview = null; },
};
for (const procedural of [false, true]) {
  rt.state.procedural = procedural;
  api.prepareOrbitPreview.call(rt, target);
  const prepared = rt.orbitPreview.stage;
  assert.equal(api.takeOrbitStage.call(rt, target, 0, 0), prepared);
  prepared.dispose();
  api.prepareOrbitPreview.call(rt, target);
  const stale = rt.orbitPreview.stage;
  rt.state.procedural = !procedural;
  const fresh = api.takeOrbitStage.call(rt, target, 0, 0);
  assert.notEqual(fresh, stale);
  assert.equal(hasIce(fresh), procedural);
  fresh.dispose();
}
console.log(JSON.stringify({
  status: 'PASS', allowed: accepted.length + 1, denied: rejected.length, triangles: globe.geometry.index.count / 3,
  visibleAtEntry: true, registered, rheaAndApproachPreserved: true, previewScope: true, disposed,
}));
