// Exercise the overview-to-cruise pose in the same CPU fixture as Cygnus.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { STAR_SYSTEMS } from './explore-scene.js';
import { ORBITAL_STATES } from './orbital-mechanics.js';

const source = readFileSync(new URL('./explore-scene.js', import.meta.url), 'utf8');
function block(start, end = '\n    }') {
  const i = source.indexOf(start);
  const j = source.indexOf(end, i + start.length);
  assert.ok(i >= 0 && j > i, start);
  return source.slice(i, j);
}
const methods = ['focusWonder', 'setImpulse', 'setTimeScale', '#getNextCruiseRig', '#getSystemViewPreset', '#syncSystemScaleVisuals']
  .map(name => block('  ' + name + '(', '\n  }') + '\n  }');
const Scene = new Function('THREE', 'ORBITAL_STATES', [
  'return class {', ...methods,
  'setCameraMode(mode) { this.cameraMode = mode; }',
  'seed(spec, starPos) {',
  block('    this.orbitGuideGroup = new THREE.Group();', '    const meteorGeo = '),
  '}',
  'frame(rawDt) {',
  'const dt = Math.min(rawDt, .05), isMacroView = false;',
  'let desiredCamPos, desiredLook, snapDive;',
  block('    if (this.systemGroup.visible && this.orbitBodies.length > 0'), '}',
  block("if (this.diveState?.active && this.warpState === 'idle') {"), '}',
  'if (snapDive) { this.camera.position.copy(desiredCamPos); this._camLookTarget.copy(desiredLook); }',
  '}}',
].join('\n'))(THREE, ORBITAL_STATES);

const system = STAR_SYSTEMS.find(s => s.id === 'trappist-seven');
const star = new THREE.Vector3(...system.starPos);
const ids = ['tr1-d', 'tr1-b', 'tr1-g'];
function setup(age, rig, view) {
  const scene = Object.assign(new Scene(), {
    currentSystemId: system.id, warpState: 'idle', cameraMode: 'system', cruiseRigIndex: rig,
    sysIntro: {}, undockState: {}, systemGroup: new THREE.Group(), baseFov: 40,
    orbitalController: { state: ORBITAL_STATES.FREE }, sysOrbitCenter: star.clone(),
    camera: new THREE.PerspectiveCamera(46, 1.6, .35, 55000), _camLookTarget: star.clone(),
    shipPos: new THREE.Vector3(), shipGroup: new THREE.Group(),
    wonderMeshes: system.wonders.map(spec => {
      const mesh = new THREE.Group();
      mesh.position.set(...spec.pos);
      return { spec, mesh };
    }),
  });
  scene.seed(system, star);
  const [yaw, pitch, distance] = view ?? [-.44, .52, 4100];
  scene.camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
    .multiplyScalar(distance).add(star);
  for (const ob of scene.orbitBodies) ob.M = ob.omega * age % (2 * Math.PI);
  scene.setTimeScale(1);
  scene.frame(0);
  return scene;
}

function approach(id, age, fps, rate, rig, view) {
  const sc = setup(age, rig, view);
  const center = sc.wonderMeshes.find(w => w.spec.id === id).mesh.position;
  const eye = sc.camera.position.clone();
  sc.setTimeScale(rate);
  assert(sc.focusWonder(id));
  const dv = sc.diveState;
  const start = sc.shipPos.clone();
  const offsets = [dv.endShipPos, dv.endCamPos, dv.endLook].map(v => v.clone().sub(center));
  assert(eye.equals(sc.camera.position) && eye.equals(dv.startCamPos));
  if (!view) assert(!dv.followBody?.eyeLift);
  const previous = sc.wonderMeshes.map(({ mesh }) => [start, eye].map(p => p.clone().sub(mesh.position)));
  const origin = new THREE.Vector3();
  for (let i = 0; sc.diveState; i++) {
    assert(i < 250);
    if (fps === 30) sc.setTimeScale(i >= 8 && i < 20 ? 0 : rate);
    const hz = Array.isArray(fps) ? fps[i % fps.length] : fps;
    sc.frame(1 / hz);
    if (!i) {
      const first = 4 * (Math.min(.18, 1 / hz) / dv.dur) ** 3 * Math.hypot(145, 34);
      assert(Math.abs(sc.shipPos.distanceTo(start) - first) < 1e-7, id + ' first step');
    }
    sc.wonderMeshes.forEach(({ mesh, spec }, j) => {
      [sc.shipPos, sc.camera.position].forEach((p, k) => {
        const next = p.clone().sub(mesh.position);
        const edge = new THREE.Line3(previous[j][k], next);
        const gap = edge.closestPointToPoint(origin, true, new THREE.Vector3()).length();
        assert(gap > spec.radius, id + ' crossed ' + spec.id);
        previous[j][k].copy(next);
      });
    });
  }
  assert(dv.startShipPos.equals(start) && dv.startCamPos.equals(eye));
  assert.equal(sc.cameraMode, 'cruise');
  assert.equal(sc.lockedWonderId, id);
  [sc.shipPos, sc.camera.position, sc._camLookTarget].forEach((p, i) =>
    assert(p.clone().sub(center).distanceTo(offsets[i]) < 1e-7, id + ' lost framing'));
}

for (const id of ids) for (const sample of [[0, 60, 1, 0], [11, 5, 50, 1], [12, 30, 10, 2], [43, 144, 0, 3]])
  approach(id, ...sample);
// A shallow overview over the far limb sends a straight eye path through the star.
approach('tr1-b', .8643537, 10, 10, 1, [-.44 + Math.PI / 2, .12, 750]);
// A stalled frame can span most of the near pass. Test changing frame lengths.
for (const id of ids) approach(id, 36774.95, [24, 144, 5, 60, 120, 90, 60], 8, 2, [-.09, .12, 6077]);
for (const { id } of system.wonders) {
  const scene = setup(0, 0);
  assert(scene.focusWonder(id));
  assert.equal(!!scene.diveState.followBody, ids.includes(id), id);
}
const parked = setup(0, 0);
parked.orbitalController.state = ORBITAL_STATES.PARKING_ORBIT;
assert(parked.focusWonder('tr1-d') && !parked.diveState.followBody);
console.log('PASS: TRAPPIST b/d/g live framing, initial step, low approach and scope');
