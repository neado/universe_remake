import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createMeadowLandscape } from '../src/scene/meadow-landscape.js';

const anchor = { x: 8.2, z: -29.7 };
const entry = { x: anchor.x, z: anchor.z + 7.25 };
const ground = (x, z) => .013 * x - .008 * z + .0002 * (x * x + z * z);
const keepout = (px, pz) => {
  if (Math.hypot(px, pz) < 7.2 || Math.hypot(px + 17, pz + 4.4) < 8.2) return true;
  if (Math.abs(px - anchor.x) < 4.7 && pz > anchor.z + 3 && pz < anchor.z + 13) return true;
  const vx = entry.x, vz = entry.z, t = Math.max(0, Math.min(1, (px * vx + pz * vz) / (vx * vx + vz * vz)));
  if (Math.hypot(px - vx * t, pz - vz * t) < 3.6) return true;
  return Math.abs(px - anchor.x) < 17.5 && pz < anchor.z + 11 && pz > anchor.z - 40;
};
const meadow = createMeadowLandscape({ ground, ...anchor, entry });
assert(meadow.isGroup);
assert.equal(typeof meadow.userData.update, 'function');
assert.equal(typeof meadow.userData.dispose, 'function');
const counts = meadow.userData.counts;
assert(counts.grass > 1200 && counts.grass <= 5200);
assert(counts.flowers > 180 && counts.flowers <= 1100);
assert(counts.stones > 20 && counts.stones <= 260);
assert(counts.instancedBatches === 4 && counts.patchMeshes === 4);
assert(counts.windUpdatedInstances > 0 && counts.windUpdatedInstances <= 260);
assert(counts.grass > 3000, 'meadow should read as a connected field around its protected paths');
for (const patch of meadow.children.find(o => o.name === 'Meadow tonal ground patches').children) {
  assert(patch.geometry.attributes.position.count >= 300, 'tonal patch should form a continuous mesh');
  assert(patch.geometry.index.count >= 450, 'tonal patch should cover a broad ground area');
  const pos = patch.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) assert(!keepout(pos.getX(i), pos.getZ(i)), 'tonal patch should preserve landing and path clearances');
}
assert(meadow.children.some(o => o.name === 'Meadow grass clumps · 5200 instances'));
const dummy = new THREE.Object3D();
for (const mesh of meadow.children.filter(o => o.isInstancedMesh)) {
  assert(mesh.count > 0);
  assert(mesh.instanceMatrix.array.every(Number.isFinite), `${mesh.name} matrices must be finite`);
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, dummy.matrix);
    dummy.matrix.decompose(dummy.position, dummy.quaternion, dummy.scale);
    assert(Number.isFinite(dummy.position.x + dummy.position.y + dummy.position.z));
    if (mesh !== meadow.getObjectByName('Meadow plant contact shade · 180 instances'))
      assert(!keepout(dummy.position.x, dummy.position.z), `${mesh.name} intrudes into a protected route`);
  }
}
meadow.traverse(o => {
  if (!o.isMesh || !o.geometry) return;
  for (const attr of Object.values(o.geometry.attributes)) assert(attr.array.every(Number.isFinite), `${o.name} has invalid geometry`);
  if (o.geometry.index) assert(o.geometry.index.array.every(i => i < o.geometry.attributes.position.count));
});
meadow.userData.update({ altitude: 0, inside: false, quality: 1, reduced: false, night: 0, player: new THREE.Group() });
assert(meadow.visible);
meadow.userData.update({ altitude: 70, inside: false, quality: 1 });
assert(!meadow.visible);
meadow.userData.update({ altitude: 0, inside: true });
assert(!meadow.visible);
const bladeMesh = meadow.getObjectByName('Meadow grass clumps · 5200 instances');
const matrixVersion = bladeMesh.instanceMatrix.version;
meadow.userData.update({ altitude: 0, inside: false, quality: 1, time: 1.25, wind: .7 });
assert(bladeMesh.instanceMatrix.version > matrixVersion, 'wind should update a bounded subset of blade transforms');
meadow.userData.update({ altitude: 0, inside: false, quality: 1, reduced: true });
assert(!meadow.getObjectByName('Meadow grass clumps · 5200 instances').visible);
meadow.userData.dispose();
assert.equal(meadow.parent, null);
console.log(JSON.stringify({ status: 'PASS', counts, protectedZones: 3, updateModes: 4, dispose: 'PASS' }));
