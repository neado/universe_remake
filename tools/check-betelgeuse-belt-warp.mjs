// node tools/check-betelgeuse-belt-warp.mjs
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { ExploreScene, STAR_SYSTEMS } from '../src/explore/explore-scene.js';
import { arrivalDistance } from '../src/explore/warp-framing.js';

const system = STAR_SYSTEMS.find(s => s.id === 'betelgeuse-supergiant');
const star = new Vector3(...system.starPos);
const wonders = system.wonders.map(spec => {
  const mesh = new Group();
  mesh.position.set(...spec.pos);
  if (spec.tilt) mesh.rotation.set(...spec.tilt);
  return { mesh, spec };
});
const belt = wonders.find(w => w.spec.id === 'bet-belt');
const { id, innerR, outerR, tilt } = belt.spec;
const width = outerR - innerR;
const scene = Object.assign(Object.create(ExploreScene.prototype), {
  currentSystemId: system.id, wonderMeshes: wonders, worldUp: new Vector3(0, 1, 0),
  shipPos: new Vector3(), discoveredIds: new Set(), undockState: {}, sysIntro: {},
  warpState: 'idle', setImpulse() {}, setCameraMode(mode) { this.cameraMode = mode; },
});

assert.ok(scene.getExplorationCatalog().some(t => t.id === id));
assert.ok(!scene.getIntraWarpTargets().some(t => t.id === id));
assert.equal(scene.warpToWonder(id, { passage: true }), false);

// Direct link and both extremes of the normal star arrival framing.
const starts = [['system', new Vector3(-4.8, -1.35, 25.5), -1]];
for (const [mode, aspectScale] of [['chase', 1], ['galaxy', 1.85]]) {
  const range = arrivalDistance(system) * aspectScale;
  const yaw = 0.58 * 0.18;
  const offset = new Vector3(Math.sin(yaw), -0.045, Math.cos(yaw)).multiplyScalar(range);
  starts.push([mode, star.clone().add(offset), -1]);
}
for (let phase = 0; phase < 12; phase++) {
  const yaw = tilt[1] + phase * Math.PI / 6;
  belt.mesh.rotation.y = yaw;
  const outside = [
    ['bridge', belt.mesh.localToWorld(new Vector3(2200, -135, 0)), -1],
    ['chase', belt.mesh.localToWorld(new Vector3(2200, 135, 0)), 1],
  ];
  for (const [mode, start, side] of [...starts, ...outside]) {
    belt.mesh.rotation.y = yaw;
    scene.cameraMode = mode;
    scene.shipPos.copy(start);
    for (let repeat = 0; repeat < 2; repeat++) {
      const initialYaw = belt.mesh.rotation.y;
      assert.ok(scene.warpToWonder(id));
      const jump = scene.intraWarp;
      assert.equal(jump.targetId, id);
      assert.equal(scene.lockedWonderId, id);
      assert.equal(scene.cameraMode, mode === 'bridge' ? 'bridge' : 'chase');
      assert.ok(!jump.anchor, 'do not follow the belt origin back into the star');
      assert.ok(scene.discoveredIds.has(id));
      for (let i = 0; i <= 96; i++) {
        const u = i / 96;
        const ease = u < 0.5 ? 4 * u ** 3 : 1 - 4 * (1 - u) ** 3;
        const point = jump.curve.getPointAt(ease);
        assert.ok(point.distanceTo(star) > system.starRadius + 4);
        belt.mesh.rotation.y = initialYaw + 0.014 * u * jump.dur;
        const p = belt.mesh.worldToLocal(point.clone());
        const r = Math.hypot(p.x, p.z);
        if (r >= innerR - 16 && r <= outerR + 16) {
          assert.ok(side * p.y > width * 0.08 + 16 + 4, 'route cuts through the rotating rock layer');
        }
        if (i === 96) {
          assert.ok(r > innerR && r < innerR + width * 0.1, 'arrive near the inner rim');
          assert.ok(Math.abs(p.y) < width * 0.24, 'arrival too far above the rocks');
          scene.shipPos.copy(point);
        }
      }
      scene.intraWarp = null;
    }
  }
}
const planet = wonders.find(w => w.spec.id === 'bet-carbon');
assert.ok(scene.warpToWonder(planet.spec.id));
assert.equal(scene.intraWarp.anchor, planet);
console.log('PASS: Betelgeuse guide belt, rotating approaches, repeated jumps and moving planet anchor');
