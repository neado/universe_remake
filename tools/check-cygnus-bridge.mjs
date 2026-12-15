// node tools/check-cygnus-bridge.mjs — Explore's red donor → blue accretion disk.
import assert from 'node:assert/strict';
import { TubeGeometry, Vector3 } from 'three';
import { createCygnusBridgeCurve, STAR_SYSTEMS } from '../src/explore/explore-scene.js';

const system = STAR_SYSTEMS.find(s => s.id === 'cygnus-binary');
assert.ok(system.isBinaryAccretion);
const anchor = system.wonders.find(w => w.id === 'bin-stars' && w.isStarAnchor);
const { redPos, bluePos, impactPt, curve } = createCygnusBridgeCurve(new Vector3(...anchor.pos));
const points = curve.getSpacedPoints(72);
assert.ok(points[0].distanceTo(redPos) < 142, 'the stream must emerge from the donor');
assert.ok(points.at(-1).distanceTo(impactPt) < 1e-6, 'the stream must land at the hotspot');
const diskRadius = impactPt.distanceTo(bluePos);
assert.ok(diskRadius > 114 && diskRadius < 268, 'impact must stay in the disk annulus');
for (let i = 1; i < points.length; i++) {
  const prev = points[i - 1], next = points[i];
  assert.ok(next.distanceTo(redPos) > prev.distanceTo(redPos), 'stream turned back toward the donor');
  assert.ok(next.distanceTo(bluePos) < prev.distanceTo(bluePos), 'stream overshot the disk');
  assert.ok(next.distanceTo(impactPt) < prev.distanceTo(impactPt), 'stream doubled back at the hotspot');
}

// Check both rendered tube surfaces, not just the centerline.
for (const radius of [13.5, 28]) {
  const tube = new TubeGeometry(curve, 72, radius, 20, false);
  const verts = tube.getAttribute('position');
  const p = new Vector3();
  for (let i = 0; i < verts.count; i++) {
    assert.ok(p.fromBufferAttribute(verts, i).distanceTo(bluePos) > 96, 'tube intersects the blue star');
  }
  tube.dispose();
}
console.log('PASS: Cygnus donor to disk, no reversal or blue-star intersections');
