import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { upgradeSatellitePhenomena } from '../src/scene/ice-giants-and-moons.js';
import {
  MIRANDA_RADIUS_KM, INVERNESS_SPAN_KM, VERONA_SPAN_KM, INVERNESS, VERONA,
} from '../src/scene/miranda-natural-stage.js';

const uranus = SOLAR_BODIES.find(p => p.id === 'uranus');
const moon = uranus.moons.find(m => m.id === 'miranda');
const target = { body: moon, id: moon.id, parentId: uranus.id, isMoon: true, systemId: 'sol' };
const scene = AtlasScene.prototype;
const camera = new THREE.PerspectiveCamera(74, 1.6, .22, 28000);
const open = (raw, state = {}) => scene.createOrbitStage.call({ state: { seed: 'ATLAS-7', ...state }, camera }, raw, 0, 0);
const natural = stage => stage.primary.userData.naturalMirandaTerrain === true;
const stage = open(target);
const globe = stage.primary;
assert(natural(stage) && stage.group.getObjectByName('grand-orbit-parent:uranus'));
assert.equal(globe.children.length, 0, 'no floating arcs or generic atmosphere');
assert.equal(upgradeSatellitePhenomena(moon, globe, stage.scale.radius), null);
assert.equal(globe.children.length, 0, 're-attachment cannot restore an arc');
assert.equal(globe.geometry.index.count / 3, 10384);
assert.equal(globe.geometry.parameters.radius, stage.scale.radius);
assert(globe.material.depthWrite && !globe.material.transparent);
assert.deepEqual(Object.keys(globe.material.uniforms), ['uLight', 'uIceMode']);
assert(globe.material.uniforms.uLight.value.equals(stage.sunDir));
assert.deepEqual([MIRANDA_RADIUS_KM, INVERNESS_SPAN_KM, VERONA_SPAN_KM], [235.8, 234, 116]);

// Check the two independently sourced centres on the sphere and in the
// first-person frustum, rather than matching text inside the GLSL.
const axis = xyz => new THREE.Vector3(...xyz);
const rad = THREE.MathUtils.degToRad;
const expectedDot = Math.sin(rad(-66.9))*Math.sin(rad(-18.3))
  + Math.cos(rad(-66.9))*Math.cos(rad(-18.3))*Math.cos(rad(347.8-325.7));
assert(Math.abs(axis(INVERNESS).dot(axis(VERONA))-expectedDot) < 1e-6);
stage.group.updateMatrixWorld(true);
function project(xyz, pitch) {
  assert(Math.abs(axis(xyz).length()-1) < 1e-6);
  camera.rotation.x = pitch;
  camera.updateMatrixWorld();
  const world = globe.localToWorld(axis(xyz).multiplyScalar(stage.scale.radius));
  const normal = world.clone().sub(globe.position).normalize();
  assert(normal.dot(stage.sunDir) > 0 && normal.dot(world) < 0, 'sunlit and facing the ship');
  const ndc = world.project(camera).toArray();
  assert(ndc.every(v => Math.abs(v) <= 1));
  return ndc.slice(0, 2).map(v => +v.toFixed(3));
}
const entry = project(INVERNESS, -.06);
const lookDown = project(VERONA, -1.15);
const before = globe.rotation.y;
stage.update(10, .033, camera.position, true);
assert.notEqual(globe.rotation.y, before);
let releases = 0;
for (const item of [globe.geometry, globe.material]) item.addEventListener('dispose', () => releases++);
stage.dispose();
assert.equal(releases, 2);

const valid = [[moon], [{ ...target, body: { ...moon } }], [target, { systemSpec: { id: 'sol', planets: [uranus] } }]];
const invalid = [
  ...[{ id: 'ariel' }, { isMoon: false }, { isStar: true }, { systemId: 'other' }, { parentId: 'saturn' },
      { procedural: true }].map(patch => [{ ...target, ...patch }]),
  ...[{ parentId: 'neptune' }, { systemId: 'other' }, { procedural: true }, { color: 0 }, { phase: 0 },
      { isMoon: false }].map(patch => [{ ...target, body: { ...moon, ...patch } }]),
  [{ body: { ...moon }, isMoon: true }], [target, { scaleId: 7 }],
  [target, { systemSpec: { id: 'sol', planets: [{ ...uranus }] } }],
  [target, { systemSpec: { id: 'sol', procedural: true, planets: [uranus] } }],
];
for (const scenario of [...valid, ...invalid]) {
  const sample = open(...scenario);
  assert.equal(natural(sample), valid.includes(scenario), JSON.stringify(scenario));
  sample.dispose();
}
const parent = open({ body: uranus, id: uranus.id, systemId: 'sol' });
const companion = parent.group.getObjectByName('grand-orbit-companion-moon:miranda');
assert(companion && !companion.userData.naturalMirandaTerrain);
parent.dispose();
const approach = scene.createApproachGlobe.call({ state: { selectedPlanet: uranus.id, selectedMoon: moon.id } },
  { ...target, visualBody: moon });
assert(!approach.userData.naturalMirandaTerrain);
approach.traverse(part => { part.geometry?.dispose(); part.material?.dispose(); });

// Same wrapper and body: a stale prepared surface must not survive a
// transition to/from a procedural namesake. No real renderer in this test.
const preview = {
  state: { seed: 'ATLAS-7' }, view: 'solar', camera, envTargetCache: new Map(),
  createOrbitStage: scene.createOrbitStage,
  renderer: { extensions: { has: () => true }, getRenderTarget: () => null, setRenderTarget() {}, compile: () => [] },
  discardOrbitPreview() { this.orbitPreview?.stage.dispose(); this.orbitPreview = null; },
};
for (const procedural of [false, true]) {
  preview.state.procedural = procedural;
  scene.prepareOrbitPreview.call(preview, target);
  const warm = preview.orbitPreview.stage;
  assert.equal(natural(warm), !procedural);
  scene.prepareOrbitPreview.call(preview, { ...target });
  assert.equal(preview.orbitPreview.stage, warm, 'same catalog body reuses the prepared stage');
  scene.prepareOrbitPreview.call(preview, target);
  preview.state.procedural = !procedural;
  const fresh = scene.takeOrbitStage.call(preview, target, 0, 0);
  assert.notEqual(fresh, warm);
  assert.equal(natural(fresh), procedural);
  fresh.dispose();
}
console.log(JSON.stringify({ status: 'PASS', entry, lookDown, releases, rejected: invalid.length, primaryChildren: 0 }));
