import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { buildIntraSystemWarpTargets } from '../src/scene/atlas-warp-drive.js';

const targets = buildIntraSystemWarpTargets(null, SOLAR_BODIES);
const find = id => targets.find(t => t.id === id);
const real = find('mimas');
const moon = real.body;
const seed = 'ATLAS-7';
const scene = AtlasScene.prototype;
const camera = new THREE.PerspectiveCamera(74, 1.6, .22, 28000);
const open = (target, state) => scene.createOrbitStage.call({ state: { seed, ...state }, camera }, target, 0, 0);
const stage = open(real);
const globe = stage.primary;
const pose = globe.rotation.toArray();
const herschel = new THREE.Vector3(.45, .12, .88).normalize();
const player = { x: 0, orbitY: 0, z: 0, yaw: 0, pitch: -.06 };
const flight = {
  camera, state: { player }, time: 0, angles: new THREE.Euler(0, 0, 0, 'YXZ'),
  data: { grandOrbit: stage, ship: new THREE.Object3D(), cabin: new THREE.Object3D(),
    stars: new THREE.Object3D(), originX: 0, originZ: 0 },
  direction: new THREE.Vector3(), offset: new THREE.Vector3(), goal: new THREE.Vector3(),
  target: new THREE.Vector3(), _orbitShipPos: new THREE.Vector3(),
  setFov(fov) { camera.fov = fov; camera.updateProjectionMatrix(); },
};
function frame(mode, aspect) {
  player.camera = mode;
  camera.aspect = aspect;
  scene.updateOrbit.call(flight, 0);
  camera.position.copy(flight.goal);
  camera.lookAt(flight.target);
  camera.updateMatrixWorld();
  stage.group.updateMatrixWorld(true);
  const point = globe.localToWorld(herschel.clone().multiplyScalar(stage.scale.radius));
  const normal = point.clone().sub(globe.position).normalize();
  const screen = point.clone().project(camera);
  assert(normal.dot(stage.sunDir) > 0, 'Herschel is on the day side');
  assert(normal.dot(camera.position.clone().sub(point)) > 0, 'Herschel is above the horizon');
  assert(screen.toArray().every(v => Math.abs(v) < 1), 'Herschel lies in the arrival frame');
  return screen.toArray().slice(0, 2).map(v => Number(v.toFixed(3)));
}
const entry = ['first', 'third'].flatMap(mode => [1.6, 390 / 844].map(aspect => frame(mode, aspect)));
assert.equal(globe.material.uniforms.uKind.value, 8);
assert(globe.material.uniforms.uLight.value.equals(stage.sunDir));
assert(stage.group.getObjectByName('grand-orbit-parent:saturn'));
assert.equal(globe.children.length, 0);

for (let i = 1; i <= 400; i++) stage.update(i / 20, .05, camera.position, false);
assert(Math.abs(globe.rotation.y - pose[1] - .0038 * 20) < 1e-8, 'do not pin the feature to the camera');
frame('first', 1.6);
frame('third', 1.6);

const parent = open(find('saturn'));
const companion = parent.group.getObjectByName('grand-orbit-companion-moon:mimas');
const approach = scene.createApproachGlobe.call({ state: { seed } }, { ...real, visualBody: moon });
const alias = open(real, { procedural: true });
for (const control of [companion, approach, alias.primary]) {
  assert.notDeepEqual(control.rotation.toArray(), pose);
  assert.equal(control.material.vertexShader, globe.material.vertexShader);
  assert.equal(control.material.fragmentShader, companion.material.fragmentShader);
  assert.equal(control.material.uniforms.uIceMode, undefined);
  assert.notEqual(control.material.fragmentShader, globe.material.fragmentShader);
}
assert.equal(globe.material.uniforms.uIceMode.value, 0);
assert.deepEqual(alias.primary.geometry.attributes.position.array, globe.geometry.attributes.position.array);
assert(alias.primary.position.equals(globe.position) && alias.sunDir.equals(stage.sunDir));
assert.match(globe.material.fragmentShader, /normalize\(vec3\(0\.45, 0\.12, 0\.88\)\)/);
parent.dispose();
approach.geometry.dispose();
approach.material.dispose();
alias.dispose();
stage.dispose();

const samples = [
  [true, { ...real, body: { ...moon } }],
  [true, { ...moon, isMoon: true, parentId: 'saturn' }, { selectedMoon: 'mimas' }],
  [false, { ...real, parentId: 'neptune' }], [false, { ...real, systemId: 'another' }],
  [false, { ...real, procedural: true }], [false, { ...real, body: { ...moon, radius: 1 } }],
  [false, { ...real, body: { ...moon, parentId: 'neptune' } }],
  [false, real, { scaleId: 7 }], [false, real, { systemSpec: { id: 'sol', planets: [{ ...find('saturn').body }] } }],
  ...['rhea', 'tethys', 'dione', 'iapetus', 'enceladus', 'titan'].map(id => [false, find(id)]),
  [true, real],
];
for (const [expected, target, state] of samples) {
  const candidate = open(target, state);
  const compare = expected ? assert.deepEqual : assert.notDeepEqual;
  compare(candidate.primary.rotation.toArray(), pose, target.id);
  candidate.dispose();
}
console.log(JSON.stringify({ status: 'PASS', entry, scopes: samples.length, spin: true, unchangedShaders: true }));
