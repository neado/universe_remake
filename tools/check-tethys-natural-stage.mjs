import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import {
  TETHYS_RADIUS_KM, ODYSSEUS_DIAMETER_KM, CROWN_DIAMETER_KM, ODYSSEUS_AXIS,
} from '../src/scene/tethys-natural-stage.js';

const saturn = SOLAR_BODIES.find(p => p.id === 'saturn');
const moon = saturn.moons.find(m => m.id === 'tethys');
const target = { id: moon.id, body: moon, isMoon: true, parentId: saturn.id, systemId: 'sol' };
const base = { seed: 'ATLAS-7' };
const camera = new THREE.PerspectiveCamera(74, 1.6, .22, 28000);
const scene = AtlasScene.prototype;
const open = (body, state = {}) => scene.createOrbitStage.call({ state: { ...base, ...state }, camera }, body, 0, 0);
const hasTerrain = stage => stage.primary.userData.naturalTethysTerrain === true;
const stage = open(target);
const globe = stage.primary;
assert(hasTerrain(stage));
assert(globe.isMesh && !globe.material.transparent && globe.material.depthWrite);
assert.equal(globe.children.length, 0, 'no jets, atmosphere pass, or decal mesh');
assert.equal(globe.geometry.parameters.radius, stage.scale.radius);
assert.equal(globe.geometry.index.count / 3, 10384, 'unchanged near-orbit mesh budget');
assert.deepEqual(Object.keys(globe.material.uniforms), ['uLight','uIceMode'], 'one local mode selector, no clock, new textures or moving overlay');
assert.equal(globe.material.uniforms.uIceMode.value, 0);
assert(globe.material.uniforms.uLight.value.equals(stage.sunDir));
assert(stage.group.getObjectByName('grand-orbit-parent:saturn'));
assert.deepEqual([TETHYS_RADIUS_KM, ODYSSEUS_DIAMETER_KM, CROWN_DIAMETER_KM], [531, 450, 140]);
const axis = new THREE.Vector3(...ODYSSEUS_AXIS);
assert(Math.abs(axis.length() - 1) < 1e-6);

const flight = {
  state: { player: { camera: 'first', x: 0, z: 0, orbitY: 0, pitch: -.06, yaw: 0 } },
  camera, time: 0, angles: new THREE.Euler(),
  data: { grandOrbit: stage, ship: new THREE.Object3D(), cabin: new THREE.Object3D(),
    stars: new THREE.Object3D(), originX: 0, originZ: 0 },
  direction: new THREE.Vector3(), offset: new THREE.Vector3(), goal: new THREE.Vector3(),
  target: new THREE.Vector3(), _orbitShipPos: new THREE.Vector3(),
  setFov(fov) { camera.fov = fov; camera.updateProjectionMatrix(); },
};
scene.updateOrbit.call(flight, 0);
camera.position.copy(flight.goal);
camera.lookAt(flight.target);
camera.updateMatrixWorld();
stage.group.updateMatrixWorld(true);
const point = globe.localToWorld(axis.clone().multiplyScalar(stage.scale.radius));
const screen = point.clone().project(camera);
assert(Math.abs(screen.x) < 1 && Math.abs(screen.y) < 1 && Math.abs(screen.z) < 1, 'basin visible on desktop entry');
const outward = point.clone().sub(globe.position).normalize();
assert(outward.dot(stage.sunDir) > 0 && outward.dot(camera.position.clone().sub(point)) > 0,
  'landmark is sunlit, not on the rear hemisphere');
const spin = globe.rotation.y;
stage.update(20, .033, camera.position, true);
assert.notEqual(globe.rotation.y, spin, 'landmark rides the original spin');
let disposed = 0;
for (const resource of [globe.geometry, globe.material]) resource.addEventListener('dispose', () => disposed++);
stage.dispose();
assert.equal(disposed, 2, 'release both resources on exit');

const accepted = [
  [moon], [{ body: moon, isMoon: true }], [{ ...target, body: { ...moon } }],
  [{ ...moon, parentId: 'saturn', isMoon: true }, { selectedMoon: moon.id }],
  [target, { systemSpec: { id: 'sol', planets: [saturn] } }],
];
const rejected = [
  ...[{ id: 'other' }, { parentId: 'uranus' }, { systemId: 'other' }, { isMoon: false },
    { isStar: true }, { procedural: true }].map(change => [{ ...target, ...change }]),
  ...[{ radius: moon.radius + 1 }, { isMoon: false }, { isStar: true }, { parentId: 'neptune' },
    { systemId: 'other' }, { procedural: true }].map(change => [{ ...target, body: { ...moon, ...change } }]),
  [{ body: { ...moon }, isMoon: true }],
  [target, { scaleId: 7 }], [target, { procedural: true }],
  [target, { systemSpec: { id: 'sol', planets: [{ ...saturn }] } }],
  [target, { systemSpec: { id: 'sol', planets: [saturn], procedural: true } }],
  [target, { systemSpec: { id: 'other', planets: [saturn] } }],
];
for (const [expect, cases] of [[true, accepted], [false, rejected]]) {
  for (const args of cases) {
    const candidate = open(...args);
    assert.equal(hasTerrain(candidate), expect, JSON.stringify(args));
    candidate.dispose();
  }
}
const parent = open({ id: saturn.id, body: saturn, isMoon: false, systemId: 'sol' });
const distant = parent.group.getObjectByName('grand-orbit-companion-moon:tethys');
assert(distant && !distant.userData.naturalTethysTerrain);
parent.dispose();
const approach = scene.createApproachGlobe.call({ state: { selectedPlanet: saturn.id, selectedMoon: moon.id } },
  { ...target, visualBody: moon });
assert(!approach.userData.naturalTethysTerrain);
approach.geometry.dispose();
approach.material.dispose();

// Keep the wrapper and catalog record identical while switching scope.
const rt = {
  state: { ...base }, camera, view: 'solar', envTargetCache: new Map([['orbit', { texture: null }]]),
  renderer: { extensions: { has: () => true }, getRenderTarget: () => null, setRenderTarget() {}, compile: () => [] },
  createOrbitStage: scene.createOrbitStage,
  discardOrbitPreview() { this.orbitPreview?.stage.dispose(); this.orbitPreview = null; },
};
const warm = () => scene.prepareOrbitPreview.call(rt, target);
const take = () => scene.takeOrbitStage.call(rt, target, 0, 0);
for (const procedural of [false, true]) {
  rt.state.procedural = procedural;
  warm();
  const prepared = rt.orbitPreview.stage;
  warm();
  assert.equal(take(), prepared, 'matching preflight transfers once');
  prepared.dispose();
  warm();
  const stale = rt.orbitPreview.stage;
  rt.state.procedural = !procedural;
  const fresh = take();
  assert.notEqual(fresh, stale);
  assert.equal(hasTerrain(fresh), procedural);
  fresh.dispose();
}
rt.state.procedural = false;
warm();
const prepared = rt.orbitPreview.stage;
rt.state.procedural = true;
warm();
assert.notEqual(rt.orbitPreview.stage, prepared, 'warm-up must not reuse the wrong surface');
rt.discardOrbitPreview();

let builds = 0;
const view = {
  camera, sceneRevision: 0, renderer: { renderLists: { dispose() {} } },
  deferSystemEntry: () => false, takeSystemPreview: () => null, applyQualityUniforms() {},
  buildOrbit() { builds++; this.stage?.dispose(); this.stage = open(this.state.orbitBody, this.state); },
};
for (const [procedural, count] of [[false, 1], [false, 1], [true, 2], [false, 3]]) {
  scene.setState.call(view, { ...base, view: 'orbit', scaleId: 9, procedural, orbitBody: target });
  assert.equal(hasTerrain(view.stage), !procedural);
  assert.equal(builds, count);
}
view.stage.dispose();
console.log(JSON.stringify({
  status: 'PASS', allowed: accepted.length + 1, denied: rejected.length, primaryDraws: 1,
  triangles: globe.geometry.index.count / 3, screenNdc: screen.toArray().map(x => +x.toFixed(3)),
  preservedSaturnCompanion: true, preservedApproach: true, previewAndViewScope: true, disposed,
}));
