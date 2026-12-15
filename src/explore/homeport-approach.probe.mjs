import assert from 'node:assert/strict';
import { MathUtils, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { ARRIVAL_SECONDS, HOMEPORT_BERTH, arrivalStage, createHomeportApproach } from './homeport-approach.js';

const route = createHomeportApproach();
const berth = new Vector3(...HOMEPORT_BERTH);
const reprojections = [];
const count = ARRIVAL_SECONDS * 60;
for (const [w, h] of [[1280, 800], [390, 844], [844, 390]]) {
  const camera = new PerspectiveCamera(53, w / h, .35, 55000);
  const lastFrame = new Quaternion();
  let lastGap = Infinity, crossed = false, maxAngularRate = 0;
  const stages = new Set(), tiers = new Set();
  for (let i = 0; i <= count; i++) {
    const t = i / 60;
    const pose = route.sample(t, w / h);
    const { x, y, z } = pose.point;
    const radial = Math.hypot(x, z);
    const gap = pose.point.distanceTo(berth);
    assert.ok(gap <= lastGap + 1e-7, 'the berth is never further away');
    lastGap = gap;
    if (y >= -140) {
      if (!crossed) {
        assert.ok(t >= 14.9 && t < 15.1 && radial < 1200, 'enter the face, not the wall');
        crossed = true;
      }
      assert.ok(radial < 1385, 'approach outside the contact wall');
    }
    const camClearance = Math.hypot(Math.max(0, Math.abs(pose.eye.y) - 140),
      Math.abs(Math.hypot(pose.eye.x, pose.eye.z) - 1390));
    tiers.add(camClearance > 780 ? 'macro' : camClearance > 210 ? 'meso' : 'micro');

    camera.position.copy(pose.eye);
    camera.up.copy(pose.up);
    camera.lookAt(pose.aim);
    camera.fov = pose.fov;
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    if (i === 0) {
      // The whole rim is visible before it grows beyond the image as we fly.
      for (let j = 0; j < 64; j++) {
        const a = j * Math.PI / 32;
        const v = new Vector3(Math.cos(a) * 1390, -140, Math.sin(a) * 1390).project(camera);
        assert.ok(Math.max(Math.abs(v.x), Math.abs(v.y)) < .94, 'opening silhouette fits');
      }
    }
    if (i) maxAngularRate = Math.max(maxAngularRate, lastFrame.angleTo(camera.quaternion) * 60);
    lastFrame.copy(camera.quaternion);
    const ship = pose.point.clone().project(camera);
    assert.ok(Math.max(Math.abs(ship.x), Math.abs(ship.y)) < .63 && ship.z > -1 && ship.z < 1, 'keep the ship centred');
    if (t >= 24.2) {
      const dock = berth.clone().project(camera);
      assert.ok(Math.max(Math.abs(dock.x), Math.abs(dock.y)) < .45, 'terminal visible on final');
    }
    if (i === count) {
      assert.ok(pose.point.distanceTo(berth) < 1e-9 && pose.velocity.lengthSq() === 0);
    }
    stages.add(arrivalStage(t));
  }
  assert.deepEqual([...stages], [0, 1, 2, 3, 4]);
  assert.deepEqual([...tiers], ['macro', 'meso', 'micro']);
  assert.ok(crossed && MathUtils.radToDeg(maxAngularRate) < 55, 'no roll jump');
  reprojections.push({ width: w, height: h, samples: count + 1, maxTurnDegreesPerSecond: MathUtils.radToDeg(maxAngularRate).toFixed(2) });
}
// Validate continuity at start, end, and every interior join.
for (const t of [0, 4, 8, 12, 15, 18, 21.3, 24.2, 27.5, ARRIVAL_SECONDS]) {
  const a = route.sample(t - 1e-5, 1.6), va = a.velocity.clone(), fa = a.fwd.clone();
  const b = route.sample(t + 1e-5, 1.6);
  assert.ok(va.distanceTo(b.velocity) < .012, 'velocity continuity');
  assert.ok(fa.angleTo(b.fwd) < .005, 'direction continuity');
}
console.log(JSON.stringify({ status: 'PASS', seconds: ARRIVAL_SECONDS, reprojections }));
