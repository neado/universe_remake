import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WarpFraming } from '../src/explore/warp-framing.js';
import { createWarpScaleCinema, planScaleShots } from '../src/explore/warp-scale-cinema.js';

const plan = planScaleShots(900);
assert.ok(Math.abs(plan[0].seconds + plan[1].seconds - 4.5) < 1e-6);
for (const phase of ['system-overview', 'breakaway', 'galaxy-overview', 'local-group', 'supercluster', 'cosmic-web', 'universal-overview', 'target-lock']) {
  assert.ok(plan.some(shot => shot.phase === phase), phase);
}
assert.ok(plan.some(shot => shot.reverse));
assert.ok(!planScaleShots(50).some(shot => shot.phase === 'local-group'));

function fixture() {
  const node = (id, distanceLy, x, z) => {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    return { id, spec: { name: id, distanceLy }, group };
  };
  const camera = new THREE.PerspectiveCamera(56, 16 / 9, .1, 100000);
  camera.position.set(0, 4, 19);
  camera.lookAt(0, 0, 0);
  const frame = new WarpFraming();
  const shipPos = new THREE.Vector3();
  frame.begin(camera, shipPos);
  const scene = {
    scene: new THREE.Scene(),
    galaxyNodes: [node('imperial-core', 0, 0, 0), node('far', 842, 4, -7)],
    sysOrbitCenter: new THREE.Vector3(0, 0, -240), qualityMode: 'cinema',
    renderer: { getPixelRatio: () => 1 }, warpFrame: frame, camera, shipPos, shipYaw: 0,
    shipGroup: new THREE.Group(), systemGroup: new THREE.Group(),
    starshipRingPivot: new THREE.Group(), warpCosmos: { group: new THREE.Group(), update() {} },
    warpBolts: new THREE.Group(), warpRimLight: { intensity: 0 }, galaxyRoutes: new THREE.Group(),
    galaxyGroup: new THREE.Group(), orbitGuideGroup: new THREE.Group(), warpState: 'streaking', cameraMode: 'cruise',
  };
  const director = createWarpScaleCinema(scene, () => ({ field: new THREE.Group(), deepUpdater() {} }));
  return { scene, director };
}

for (const aspect of [16 / 9, 9 / 16]) {
  const { scene, director } = fixture();
  scene.camera.aspect = aspect;
  director.start('imperial-core', 'far');
  scene.warpState = 'charging';
  assert.equal(director.beforeRender(), undefined, 'charge view remains untouched');
  scene.warpState = 'streaking';
  const initial = scene.shipPos.clone();
  const visited = new Set();
  for (let i = 0; i < 1800 && director.active; i++) {
    visited.add(director.phase);
    director.advance(1 / 60);
    const view = director.beforeRender();
    if (director.phase === 'system-overview') {
      const camera = scene.camera;
      camera.position.copy(scene.warpFrame.eye);
      camera.lookAt(scene.warpFrame.look);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const projected = scene.shipGroup.position.clone().project(camera);
      assert.ok(Math.abs(projected.x) < 1 && Math.abs(projected.y) < 1, 'ship stays in frame during pullback');
    }
    view?.restore();
    assert.equal(scene.systemGroup.visible, true, 'render visibility restored');
    assert.equal(scene.shipGroup.visible, true, 'ship visibility restored');
  }
  assert.equal(director.active, false);
  assert.ok(visited.has('universal-overview') && visited.has('target-lock'));
  assert.ok(scene.shipPos.equals(initial), 'flight position remains unchanged');
  director.stop();
}

{
  const { scene, director } = fixture();
  director.start('imperial-core', 'far');
  director.advance(3);
  const view = director.beforeRender();
  view?.restore();
  director.skip();
  director.advance(1 / 60);
  assert.equal(director.active, false);
  director.stop();
  assert.equal(scene.systemGroup.visible, true);
  assert.equal(director.getStatus(), null);
}

console.log(JSON.stringify({ ok: true, pullbackSeconds: 4.5, aspects: ['landscape', 'portrait'], skip: true, restored: true }));
