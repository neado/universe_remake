// node tools/check-betelgeuse-corona.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import * as dives from '../src/explore/cinematic-dives.js';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';

const system = STAR_SYSTEMS.find(s => s.id === 'betelgeuse-supergiant');
const star = new THREE.Vector3(...system.starPos);
const hot = system.wonders.find(w => w.id === 'bet-hotjup');
const mode = dives.getSystemDefaultDive(system.id);
assert.equal(mode, 'supergiant-corona-skim');
const position = new THREE.Vector3();
const ctx = { THREE, wonders: [...system.wonders.filter(w => w !== hot), { ...hot, mesh: { position } }] };
const rel = new THREE.Vector3(...hot.pos).sub(star);
const e = .048, a = rel.length() / (1 - e / 4), node = Math.atan2(rel.z, rel.x);
const inc = Math.atan2(rel.y, Math.hypot(rel.x, rel.z));
const omega = 1080 / a ** 1.5;
const up = new THREE.Vector3(0, 1, 0);
const view = new THREE.PerspectiveCamera(56, 1.6, .35, 55000);
const last = new THREE.Quaternion();
const frame = new THREE.Frustum();
const vp = new THREE.Matrix4();
function movePlanet(M) {
  let E = M + e * Math.sin(M);
  for (let k = 0; k < 2; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), z = a * Math.sqrt(1 - e * e) * Math.sin(E);
  position.set(x, z * Math.sin(inc), z * Math.cos(inc)).applyAxisAngle(up, -node).add(star);
}
let ship = Infinity, camera = Infinity, planet = Infinity, turn = 0;
for (let phase = 0; phase < 72; phase++) {
  const initial = phase * Math.PI / 36;
  movePlanet(initial);
  const launch = dives.captureWonderDiveLaunch?.(mode, ctx) ?? ctx; // unpinned baseline uses live meshes
  const sample = u => dives.sampleWonderDive(system.id, mode, u, launch);
  const start = sample(0);
  assert.equal(start.dur, 17.5);
  const offset = new THREE.Vector3(-120, 95, 165);
  const radial = position.clone().sub(star);
  offset.applyAxisAngle(up, node - Math.atan2(radial.z, radial.x));
  assert.ok(start.shipWorld.distanceTo(offset.add(position)) < 1e-6, 'launch offset must turn with the planet');
  for (let i = 0; i <= 360; i++) {
    const u = i / 360;
    const pose = sample(u);
    assert.equal(pose.fov, 54 + 18 * Math.exp(-(((u - .5) / .24) ** 2)));
    ship = Math.min(ship, pose.shipWorld.distanceTo(star));
    camera = Math.min(camera, pose.camWorld.distanceTo(star));
    for (const speed of [0, 1, 10, 50]) {
      movePlanet(initial + speed * start.dur * u * omega);
      planet = Math.min(planet, pose.shipWorld.distanceTo(position) - hot.radius,
        pose.camWorld.distanceTo(position) - hot.radius);
    }
    last.copy(view.quaternion);
    view.position.copy(pose.camWorld);
    view.up.copy(pose.camUpWorld);
    view.lookAt(pose.lookWorld);
    view.fov = pose.fov;
    view.updateProjectionMatrix();
    view.updateMatrixWorld();
    frame.setFromProjectionMatrix(vp.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse));
    assert.ok(frame.containsPoint(star), 'star must stay in the landscape shot');
    if (i) turn = Math.max(turn, last.angleTo(view.quaternion));
  }
  assert.deepEqual(sample(0), start, 'the orbit must not drag a launched dive along at 50x');
}
assert.ok(ship > 560 && camera > 560, 'ship and camera must clear the corona');
assert.ok(planet > 4, 'clear the moving planet');
assert.ok(turn < THREE.MathUtils.degToRad(5), 'no near-180° flip on approach');
console.log('PASS: Betelgeuse corona, 72 launch phases, 0/1/10/50x', { ship, camera, planet, turn });
