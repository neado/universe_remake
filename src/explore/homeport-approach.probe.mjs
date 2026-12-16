import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Euler, MathUtils, Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { generateBridgeSites, RING_BIOSPHERE_SPEC, sampleTerrainAt } from './ring-biosphere-layout.js';
import { ARRIVAL_SECONDS, HOMEPORT_BERTH, arrivalStage, createHomeportApproach } from './homeport-approach.js';

const route = createHomeportApproach();
const berth = new Vector3(...HOMEPORT_BERTH);
const reprojections = [];
// Pull the real imported mesh bounds from the repository GLBs. Accessor
// bounds are available without initializing Draco or a display. The exact
// hull is scaled 1.22× inside shipGroup (0.46×) by ExploreScene. The
// group attitude follows the ring-local flight direction in world space;
// bounds cover trim instead of testing only the ship's centre.
function glb(name) {
  const bytes = readFileSync(new URL('../../assets/combat/' + name + '.glb', import.meta.url));
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  return JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString('utf8'));
}
function corners(box) {
  const points = [];
  for (const x of [box.min.x, box.max.x]) {
    for (const y of [box.min.y, box.max.y]) {
      for (const z of [box.min.z, box.max.z]) points.push(new Vector3(x, y, z));
    }
  }
  return points;
}
const model = glb('starship-explorer');
const hull = new Box3().makeEmpty();
function include(nodeId, parent) {
  const n = model.nodes[nodeId];
  const node = n.matrix ? new Matrix4().fromArray(n.matrix) : new Matrix4().compose(
    new Vector3(...(n.translation ?? [0, 0, 0])),
    new Quaternion(...(n.rotation ?? [0, 0, 0, 1])),
    new Vector3(...(n.scale ?? [1, 1, 1])),
  );
  const world = parent.clone().multiply(node);
  if (n.mesh !== undefined) {
    for (const part of model.meshes[n.mesh].primitives) {
      const { min, max } = model.accessors[part.attributes.POSITION];
      for (const q of corners(new Box3(new Vector3(...min), new Vector3(...max)))) {
        hull.expandByPoint(q.applyMatrix4(world).multiplyScalar(1.22 * .46));
      }
    }
  }
  for (const child of n.children ?? []) include(child, world);
}
for (const i of model.scenes[model.scene ?? 0].nodes) include(i, new Matrix4());
const hullCorners = corners(hull);
// Native attachment axis and pointShip() attitude. Convert that world
// orientation back to the same ring-local frame as the camera sampling.
const ringFrame = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(.38, .16, -.91).normalize());
const inverseRing = ringFrame.clone().invert();
function hullPose(pose) {
  const direction = pose.fwd.clone().applyQuaternion(ringFrame);
  return inverseRing.clone().multiply(new Quaternion().setFromEuler(new Euler(
    Math.asin(MathUtils.clamp(direction.y, -.994, .994)), Math.atan2(-direction.x, -direction.z), 0, 'YXZ')));
}
const complex = glb('colony-complex');
const shell = complex.nodes.find(n => n.name === 'Ring_Pearl_OuterShell');
assert.ok(shell && !shell.rotation && !shell.matrix && !shell.translation && !shell.scale);
const rimBound = complex.accessors[complex.meshes[shell.mesh].primitives[0].attributes.POSITION];
const polar = (r, y, a) => new Vector3(r * Math.cos(a), y, r * Math.sin(a));
const rimMarks = [rimBound.min[1], rimBound.max[1]].flatMap(y =>
  Array.from({ length: 96 }, (_, i) => polar(rimBound.max[0], y, Math.PI * i / 48)));

const realBridge = generateBridgeSites().find(b => b.id === 'bridge-0');
assert.equal(realBridge.kind, 'bay-bridge');
assert.equal(realBridge.angleRad, 0, 'verify the native deck basis before projecting its two abutments');
const localSpan = MathUtils.clamp(realBridge.spanWorld / 5.2, 1.25, 4.2);
const deckRadius = RING_BIOSPHERE_SPEC.R_IN - .08 - .42 * (1.05 + Math.min(.65, localSpan * .16));
const bridgeEnds = [-2.8, 2.8].map(x => polar(deckRadius, realBridge.y + x * localSpan, realBridge.theta));
const inletSamples = [[-.018, -24], [-.011, -22], [-.004, -28], [.007, -27]].map(([a, y]) => {
  assert.ok(sampleTerrainAt(a, y).isWater, 'the tested point is water, not a lake billboard');
  return polar(RING_BIOSPHERE_SPEC.R_IN, y, a);
});
const inFrame = (p, margin) => p.z > -1 && p.z < 1 && Math.max(Math.abs(p.x), Math.abs(p.y)) < margin;
const rounded = n => Number(n.toFixed(2));

const count = ARRIVAL_SECONDS * 60;
for (const [w, h] of [[1280, 800], [1920, 1080], [1080, 1920], [390, 844], [844, 390]]) {
  const camera = new PerspectiveCamera(53, w / h, .35, 55000);
  const lastFrame = new Quaternion();
  let lastGap = Infinity, crossed = false, maxAngularRate = 0, lastFov = 0, maxLensRate = 0, rimClipped = false;
  const act = { fullRimThrough: 0, closeHullWidthPct: 0, minBridgeSpanPct: Infinity,
    minInletPoints: Infinity, lastCoframe: 0 };
  const widescreen = camera.aspect >= 1.34;
  const verticalTake = w === 1080 && h === 1920, take = widescreen || verticalTake;
  const landmarkFrames = [];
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
    if (i) maxLensRate = Math.max(maxLensRate, Math.abs(pose.fov - lastFov) * 60);
    lastFov = pose.fov;
    const project = q => q.clone().project(camera);
    if (i === 0 || (take && t <= 8.2)) {
      const allRim = rimMarks.every(q => inFrame(project(q), .96));
      if (!allRim) rimClipped = true;
      else if (!rimClipped) act.fullRimThrough = t;
      if (i === 0 || t <= (verticalTake ? 4 : 7.0)) assert.ok(allRim, 'both rims of the original pearl shell fit throughout the reveal');
    }
    if (take && t <= 3.2) {
      const q = hullPose(pose);
      const projected = hullCorners.map(v => project(v.clone().applyQuaternion(q).add(pose.point)));
      assert.ok(projected.every(p => inFrame(p, .85)), 'do not crop the complete original hull on the flank shot');
      const width = (Math.max(...projected.map(p => p.x)) - Math.min(...projected.map(p => p.x))) * 50;
      if (i === 0) act.closeHullWidthPct = width;
      if (camera.aspect <= 1.85) assert.ok(width > 10, 'make the native ship visibly occupy the shot');
    }
    if (take && t >= 21.8 && t <= 25) {
      const sides = bridgeEnds.map(project);
      const water = inletSamples.map(project).filter(p => inFrame(p, .9)).length;
      assert.ok(sides.every(p => inFrame(p, .86)), 'both actual bridge abutments stay in frame');
      assert.ok(water >= 3 && inFrame(project(berth), .82), 'prefer real lake/bridge/berth in one inner shot');
      act.lastCoframe = t;
      act.minInletPoints = Math.min(act.minInletPoints, water);
      act.minBridgeSpanPct = Math.min(act.minBridgeSpanPct, 50 * Math.hypot(
        sides[0].x - sides[1].x, (sides[0].y - sides[1].y) / camera.aspect));
    }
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
    if (verticalTake && [1020, 1140, 1320, 1380, 1452, 1500].includes(i)) {
      const middleBridge = bridgeEnds[0].clone().lerp(bridgeEnds[1], .5);
      const screenPct = pos => {
        const p = project(pos);
        return [rounded(50 + 50 * p.x), rounded(50 - 50 * p.y)];
      };
      landmarkFrames.push({ t: rounded(t), ship: screenPct(pose.point),
        bridge: screenPct(middleBridge), water: screenPct(inletSamples[0]), berth: screenPct(berth) });
    }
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
  assert.ok(maxLensRate < 16, 'no abrupt zoom during phase changes');
  reprojections.push({ width: w, height: h, samples: count + 1,
    maxTurnDegreesPerSecond: rounded(MathUtils.radToDeg(maxAngularRate)), maxLensDegreesPerSecond: rounded(maxLensRate),
    ...(take ? { openingHullWidthPct: rounded(act.closeHullWidthPct), fullRimThroughSeconds: rounded(act.fullRimThrough),
      bridgeSpanMinimumPct: rounded(act.minBridgeSpanPct), visibleInletSamples: act.minInletPoints,
      coframeThroughSeconds: rounded(act.lastCoframe) } : {}),
    ...(verticalTake ? { landmarkFrames } : {}) });
}
// Validate continuity at start, end, and every interior join.
for (const t of [0, 4, 8, 12, 15, 18, 21.3, 24.2, 27.5, ARRIVAL_SECONDS]) {
  const a = route.sample(t - 1e-5, 1.6), va = a.velocity.clone(), fa = a.fwd.clone();
  const b = route.sample(t + 1e-5, 1.6);
  assert.ok(va.distanceTo(b.velocity) < .012, 'velocity continuity');
  assert.ok(fa.angleTo(b.fwd) < .005, 'direction continuity');
}
// Preserve the normal holding view used for the docking/readboarding
// boundary camera, not merely the identical berth coordinates.
const hold = route.sample(ARRIVAL_SECONDS, 1.6);
assert.ok(hold.eye.distanceTo(new Vector3(1382.2680001239762, -24.85, -11.932819268119186)) < 1e-8);
assert.ok(hold.aim.distanceTo(new Vector3(1380.2707543186825, -15.065473665996139, 67.44144642053095)) < 1e-8);
assert.equal(hold.fov, 53);
console.log(JSON.stringify({ status: 'PASS', seconds: ARRIVAL_SECONDS, reprojections }));
