// node tools/check-imperial-belt-warp.mjs
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { ExploreScene, STAR_SYSTEMS } from '../src/explore/explore-scene.js';

const system = STAR_SYSTEMS.find(s => s.id === 'imperial-core');
const star = new Vector3(...system.starPos);
const wonders = ['imp-star', 'imp-belt', 'imp-comet'].map(id => {
  const spec = system.wonders.find(w => w.id === id);
  const mesh = new Group();
  mesh.position.set(...spec.pos);
  if (spec.tilt) mesh.rotation.set(...spec.tilt);
  return { spec, mesh };
});
const [, belt, comet] = wonders;
const { innerR, outerR } = belt.spec;
const layerHeight = (outerR - innerR) * 0.16; // Full vertical spread of the wide belt's rock centers.

// Exercise the same explicit target as the guide's quick-warp button.
// The cycle menu omits belts, but the guide passes the ID directly.
const scene = Object.assign(Object.create(ExploreScene.prototype), {
  currentSystemId: system.id, wonderMeshes: wonders, cameraMode: 'chase',
  shipPos: new Vector3(72.6, 28.7, 51.2), worldUp: new Vector3(0, 1, 0),
  discoveredIds: new Set(), undockState: {}, sysIntro: {}, setImpulse() {},
});
assert.ok(!scene.getIntraWarpTargets().some(t => t.id === belt.spec.id));
for (const yaw of [0, 1.8, 3.6, 5.4]) {
  belt.mesh.rotation.y = yaw;
  if (yaw === 3.6) scene.shipPos.copy(comet.mesh.position);
  assert.ok(scene.warpToWonder(belt.spec.id));
  const jump = scene.intraWarp;
  assert.equal(jump.targetId, belt.spec.id);
  assert.equal(scene.lockedWonderId, belt.spec.id);
  for (const point of jump.curve.getSpacedPoints(64)) {
    assert.ok(point.distanceTo(star) > system.starRadius, 'route enters primary star');
  }
  const arrival = jump.curve.getPointAt(1);
  // Apply the end-of-jump drift correction used for moving planets.
  if (jump.anchor) arrival.add(jump.anchor.mesh.position.clone().sub(jump.targetPos));
  belt.mesh.rotation.y += .014 * jump.dur;
  const local = belt.mesh.worldToLocal(arrival.clone());
  const r = Math.hypot(local.x, local.z);
  assert.ok(r > innerR && r < outerR, 'arrival misses the inclined ring');
  // Allow for the largest rock radius plus the plane's small rotation during the jump.
  assert.ok(Math.abs(local.y) > layerHeight / 2 + 15, 'arrival not clear of the rock layer');
  assert.ok(Math.abs(local.y) < layerHeight * 1.5, 'arrival too far above the belt');
  scene.shipPos.copy(arrival);
  scene.intraWarp = null;
}
assert.ok(scene.warpToWonder(comet.spec.id));
assert.equal(scene.intraWarp.anchor, comet, 'moving comet must still track its live anchor');
console.log('PASS: Imperial guide belt arrivals, repeat jumps and moving comet anchor');
