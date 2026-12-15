import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import layout from './harbour.json' with { type: 'json' };
import { harbourPoint, harbourHalfWidth, harbourScale, pierAngles } from './harbour.js';
import { buildSpaceportTraffic } from './spaceport-traffic.js';

const file = readFileSync(new URL('../../assets/combat/atlas-station.glb', import.meta.url));
assert.equal(file.toString('ascii', 0, 4), 'glTF');
const glb = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
assert.deepEqual(glb.nodes.map(n => n.name).sort(), ['Lower_Arc', 'Upper_Arc']);
for (const node of glb.nodes) {
  const side = node.name === 'Upper_Arc' ? -1 : 1;
  const positions = glb.meshes[node.mesh].primitives.map(p => glb.accessors[p.attributes.POSITION]);
  const extent = Math.max(...positions.map(p => side > 0 ? p.max[0] : -p.min[0]));
  assert.ok(Math.abs(extent - layout.radius - harbourHalfWidth(0)) < .02);
  assert.ok(positions.every(p => side < 0 ? p.min[1] > 1.4 : p.max[1] < -1.4));
  assert.ok(positions.every(p => side < 0 ? p.max[0] < -5 : p.min[0] > 5));
}

const orientation = new THREE.Quaternion().setFromEuler(new THREE.Euler(.46, .39, 0, 'YXZ'));
const stationPos = [-12, 5, -152];
const traffic = buildSpaceportTraffic(THREE, { stationPos, orientation });
const markers = traffic.group.getObjectByName('SpaceportBerthBeacons');
assert.equal(markers.count, 12);
let index = 0;
for (const side of [-1, 1]) {
  for (const pier of pierAngles) {
    for (const offset of [-8, 8]) {
      const m = new THREE.Matrix4();
      markers.getMatrixAt(index++, m);
      const actual = new THREE.Vector3().setFromMatrixPosition(m);
      const expected = harbourPoint(side, pier + offset, 3).multiplyScalar(harbourScale)
        .applyQuaternion(orientation).add(new THREE.Vector3(...stationPos));
      assert.ok(actual.distanceTo(expected) < 1e-4);
    }
  }
}
for (let i = 1; i <= 900; i++) traffic.update(.1, i / 10);
for (const child of traffic.group.children) {
  if (child.isInstancedMesh) assert.ok(child.instanceMatrix.array.every(Number.isFinite));
}
console.log(JSON.stringify(traffic.stats));
