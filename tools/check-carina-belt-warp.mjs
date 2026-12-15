// node tools/check-carina-belt-warp.mjs
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { ExploreScene, STAR_SYSTEMS } from '../src/explore/explore-scene.js';
import { members, sectorSystem } from '../src/explore/session-catalog.js';

const system = STAR_SYSTEMS.find(s => s.id === 'carina-pillars');
const star = new Vector3(...system.starPos);
const wonders = system.wonders.map(spec => {
  const mesh = new Group();
  mesh.position.set(...spec.pos);
  if (spec.tilt) mesh.rotation.set(...spec.tilt);
  return { spec, mesh };
});
const belt = wonders.find(w => w.spec.id === 'car-belt');
const gas = wonders.find(w => w.spec.id === 'car-gas');
const { id, innerR, outerR } = belt.spec;
const spread = (outerR - innerR) * 0.16; // Full vertical spread of the rock centers.
const scene = Object.assign(Object.create(ExploreScene.prototype), {
  currentSystemId: system.id, wonderMeshes: wonders, shipPos: new Vector3(),
  worldUp: new Vector3(0, 1, 0), discoveredIds: new Set(), undockState: {}, sysIntro: {},
  setImpulse() {}, setCameraMode(mode) { this.cameraMode = mode; },
});

// This is a guide-only flight destination, not a cycle target or surface.
assert.ok(scene.getExplorationCatalog().some(t => t.id === id));
assert.ok(!scene.getIntraWarpTargets().some(t => t.id === id));
assert.ok(!members(sectorSystem(system)).some(t => t.body.id === id));
for (const [mode, phase, side] of [['system', 0, 0], ['bridge', 1.5, -1], ['chase', 5 * Math.PI / 6, -1], ['galaxy', 5, 1]]) {
  scene.cameraMode = mode;
  belt.mesh.rotation.y = belt.spec.tilt[1] + phase;
  if (mode === 'system') scene.shipPos.set(-6.2, -3.4, 24); // Direct Carina link, just outside the primary.
  else if (mode === 'chase') scene.shipPos.set(1717.13, 7.16, -1303.31); // Portrait arrival near car-gas.
  else scene.shipPos.copy(belt.mesh.localToWorld(new Vector3(2100, side * 120, -490)));
  for (const target of [id, gas.spec.id, id, id]) {
    const from = belt.mesh.worldToLocal(scene.shipPos.clone());
    assert.ok(scene.warpToWonder(target));
    const jump = scene.intraWarp;
    assert.equal(jump.targetId, target);
    assert.equal(scene.lockedWonderId, target);
    assert.ok(scene.discoveredIds.has(target));
    assert.equal(scene.cameraMode, mode === 'bridge' ? 'bridge' : 'chase');
    const arrival = jump.curve.getPointAt(1);
    if (jump.anchor) arrival.add(jump.anchor.mesh.position.clone().sub(jump.targetPos));
    const yaw = belt.mesh.rotation.y;
    belt.mesh.rotation.y += 0.014 * jump.dur;
    if (target === id) {
      const local = belt.mesh.worldToLocal(arrival.clone());
      const r = Math.hypot(local.x, local.z);
      assert.ok(r > innerR && r < outerR, 'guide warp missed the inclined belt');
      // The ship must stay on the approach side while crossing the moving annulus.
      for (let i = 0; i <= 64; i++) {
        const u = i / 64;
        const ease = u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2;
        const point = jump.curve.getPointAt(ease);
        assert.ok(point.distanceTo(star) > system.starRadius);
        belt.mesh.rotation.y = yaw + 0.014 * jump.dur * u;
        const p = belt.mesh.worldToLocal(point);
        const radius = Math.hypot(p.x, p.z);
        if (radius >= innerR && radius <= outerR) {
          assert.ok(p.y * Math.sign(from.y) > spread / 2 + 16, 'warp crosses the rock layer');
        }
      }
      assert.equal(Math.sign(local.y), Math.sign(from.y));
      // Clear the half spread of the rock centers plus the largest boulder.
      assert.ok(Math.abs(local.y) > spread / 2 + 16 && Math.abs(local.y) < spread * 1.5);
      assert.equal(jump.anchor, null, 'must not drift back to the belt origin');
    } else {
      assert.equal(jump.anchor, gas, 'the moving gas giant must keep its anchor');
    }
    scene.shipPos.copy(arrival);
    scene.intraWarp = null;
  }
}
console.log('PASS: Carina guide belt, both approach sides, gas giant round trips and repeat jumps');
