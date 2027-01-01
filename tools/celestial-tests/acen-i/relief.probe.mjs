// Uses the game's real Three data structures. No render or screenshots here.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { BASIN, createRigilOrbitGlobe, resolveRigilI, target } from '../../../src/celestial-observers/acen-i/rigil-i.mjs';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const mounted = createRigilOrbitGlobe(THREE, 580);
const other = createRigilOrbitGlobe(THREE, 290);
const {mesh} = mounted;
const {position, normal} = mesh.geometry.attributes;
const count = position.count;
assert.equal(count, 257 * 129);
assert.equal(mesh.geometry.index.count / 3, 65024);
const p = new THREE.Vector3();
const n = new THREE.Vector3();
const basin = new THREE.Vector3(...BASIN).normalize();
let low = Infinity, high = -Infinity, nearest = Infinity, floor;
for (let i = 0; i < count; i++) {
  p.fromBufferAttribute(position, i);
  n.fromBufferAttribute(normal, i);
  const ratio = p.length() / 580;
  assert.ok(p.distanceTo(mesh.geometry.boundingSphere.center) <= mesh.geometry.boundingSphere.radius + 1e-6);
  assert.ok(n.dot(p.normalize()) > .99999);
  const d = n.distanceTo(basin);
  if (d < nearest) { nearest = d; floor = ratio; }
  low = Math.min(low, ratio);
  high = Math.max(high, ratio);
}
assert.ok(.952 < low && low < .986 && floor < .996 && 1.01 < high && high < 1.026);
for (let y = 0; y <= 128; y++) {
  const a = p.fromBufferAttribute(position, y * 257);
  const b = n.fromBufferAttribute(position, y * 257 + 256);
  assert.ok(a.distanceTo(b) < 1e-6);
}
const topology = digest(position.array);
const natural = mesh.material.map;
assert.equal(mesh.userData.setRigilGeology('survey'), true);
const survey = mesh.material.map;
assert.notEqual(natural, survey);
assert.equal(mesh.userData.setRigilGeology('unknown'), false);
assert.equal(mesh.material.map, survey);
assert.equal(mesh.userData.setRigilGeology('natural'), true);
assert.equal(mesh.material.map, natural);
assert.equal(digest(position.array), topology);
assert.equal(other.mesh.material.map.image.data.buffer === natural.image.data.buffer, false);
assert.equal(other.mesh.geometry.attributes.position.array.buffer === position.array.buffer, false);
for (const id of ['acen-ii', 'acen-iii', 'alpha-cen-ab', 'proxima-b-i'])
  assert.equal(resolveRigilI({...target, id}), null);
const shader = {...THREE.ShaderLib.standard, uniforms:{}};
mesh.material.onBeforeCompile(shader);
assert.match(shader.fragmentShader, /texture2D\(rigilRubble/);
assert.match(shader.vertexShader, /vRigilUnit = normal/);
const detail = shader.uniforms.rigilRubble.value;
assert.equal(detail.image.width, 512);
assert.equal(detail.wrapT, THREE.RepeatWrapping);
const disposals = new Map();
for (const res of [natural, survey, detail, mesh.material.normalMap, mesh.material, mesh.geometry]) {
  res.addEventListener('dispose', () => disposals.set(res, (disposals.get(res) ?? 0) + 1));
}
mounted.dispose();
mounted.dispose();
assert.equal(disposals.size, 6);
assert.ok([...disposals.values()].every(x => x === 1));
other.dispose();
console.log(JSON.stringify({three: THREE.REVISION, count, triangles: mesh.geometry.index.count/3,
  low, high, floor, topology, scope: 'CPU data / native game proof separate'}));
