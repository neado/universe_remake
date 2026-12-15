import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createShuttleFallback, finishServiceModel, portColor } from './elysanthem-design.js';
import { buildSpaceportTraffic } from './spaceport-traffic.js';
import { buildHomeportResonanceBeacons } from './resonance-beacons.js';
import { createInnerWarpBeacon } from './elysanthem-transit.js';
import { RingRailTourController } from './ring-rail-tour.js';
import { applyPearlShellDetail } from './pearl-shell.js';
import { buildRingArchitectureArchetypes } from './ring-architecture.js';

function asset(id) {
  const file = readFileSync(new URL('../../assets/combat/' + id + '.glb', import.meta.url));
  assert.equal(file.readUInt32LE(8), file.length);
  return JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)));
}

const colony = asset('colony-complex');
const outer = colony.nodes.find(n => n.name === 'Ring_Pearl_OuterShell');
const surface = colony.meshes[outer.mesh].primitives[0];
assert.equal(colony.materials[surface.material].name, 'Ring_PearlShell');
assert.equal(colony.accessors[surface.attributes.TEXCOORD_0].type, 'VEC2');
const bounds = colony.accessors[surface.attributes.POSITION];
assert.ok(bounds.min[1] < -135 && bounds.max[1] > 135);
const shellMaterial = new THREE.MeshPhysicalMaterial();
applyPearlShellDetail(shellMaterial);
const shellShader = { ...THREE.ShaderLib.physical };
shellMaterial.onBeforeCompile(shellShader);
assert.match(shellShader.vertexShader, /vShellCoord = vec2\(uv.x, position.y\)/);
assert.match(shellShader.fragmentShader, /float shellRecess = 0\.0;[\s\S]*<lights_physical_fragment>/);
assert.match(shellShader.fragmentShader, /pearlFresnel[\s\S]*<dithering_fragment>/);
assert.equal(shellShader.uniforms, THREE.ShaderLib.physical.uniforms);
shellMaterial.dispose();

// At the inner port, +Z runs along the approach lane. Keep the sky above
// the deck unobstructed, including triangles whose vertices straddle X=0.
const buildings = buildRingArchitectureArchetypes(THREE);
const terminal = buildings.Arch_StarportTerminal;
assert.deepEqual(terminal.map(p => p.kind), ['pearl', 'platinum', 'glass', 'gold']);
const lane = new THREE.Box3(new THREE.Vector3(-1.25, 0.42, -3.4), new THREE.Vector3(1.25, 4, 3.4));
const triangle = new THREE.Triangle();
const interchange = buildings.Hero_CentralLandmark;
assert.deepEqual(interchange.map(p => p.kind), terminal.map(p => p.kind));
const reach = parts => Math.max(...parts.map(({ geometry }) => {
  geometry.computeBoundingBox();
  return Math.max(-geometry.boundingBox.min.x, geometry.boundingBox.max.x);
}));
assert.ok(reach(interchange) + 1.7 * reach(terminal) < 8.64);
for (const { geometry } of [...terminal, ...interchange]) {
  const { position, normal } = geometry.attributes;
  assert.ok(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite));
  for (let i = 0; i < position.count; i += 3) {
    triangle.a.fromBufferAttribute(position, i);
    triangle.b.fromBufferAttribute(position, i + 1);
    triangle.c.fromBufferAttribute(position, i + 2);
    assert.ok(!lane.intersectsTriangle(triangle), 'terminal intrudes into shuttle lane');
  }
}
for (const parts of Object.values(buildings)) for (const part of parts) part.geometry.dispose();

const prototype = asset('research-outpost');
assert.equal(prototype.nodes.filter(n => n.name.startsWith('Outpost_VerticalArc_')).length, 2);
assert.equal(prototype.nodes.filter(n => n.name.startsWith('Outpost_GalleryArc_')).length, 2);
const expected = new Map();
for (const mat of prototype.materials) {
  const rgb = mat.pbrMetallicRoughness.baseColorFactor.slice(0, 3);
  assert.ok(rgb.every((c, i) => Math.abs(c - portColor(mat.name).toArray()[i]) < 1e-6));
  expected.set(mat.name, rgb);
}
assert.equal(expected.size, 4);
for (const id of ['colony-fleet', 'elysanthem-shuttle', 'escort-frigate']) {
  const root = new THREE.Group();
  const glb = asset(id);
  const materials = glb.materials.map(m => new THREE.MeshStandardMaterial({ name: m.name }));
  for (const node of glb.nodes) {
    if (node.mesh == null) continue;
    for (const part of glb.meshes[node.mesh].primitives) {
      const mesh = new THREE.Mesh(undefined, materials[part.material]);
      mesh.name = node.name;
      root.add(mesh);
    }
  }
  const result = finishServiceModel(root);
  assert.deepEqual(new Set(result.materials), new Set(expected.keys()));
  assert.ok(result.meshCount === root.children.length);
  for (const mesh of root.children) {
    assert.ok(!/(Orb|MicroCore|AftCore|Frigate_Core)_GoldFrame$/.test(mesh.name));
    const role = mesh.material.name.split('_')[1];
    assert.ok(mesh.material.color.equals(portColor(role)));
  }
}
const traffic = buildSpaceportTraffic(THREE);
assert.deepEqual(traffic.stats, { totalShips: 228, drawCalls: 7, berthCount: 12 });
for (let i = 1; i <= 120; i++) traffic.update(1 / 60, i / 60);
for (const batch of traffic.group.children) {
  assert.ok(batch.isInstancedMesh && batch.instanceMatrix.array.every(Number.isFinite));
  if (batch.name.endsWith('_Hull')) assert.ok(batch.geometry.attributes.color);
}
const beacons = buildHomeportResonanceBeacons(THREE, new THREE.Group());
assert.equal(beacons.beacons.length, 5);
beacons.update(.1);
assert.ok(beacons.beacons.every(b => Math.abs(b.ringMesh.rotation.z) <= .22));
for (const {id} of beacons.beacons) {
  assert.equal(beacons.triggerResonance(id).newlyDiscovered, true);
  assert.equal(beacons.triggerResonance(id).newlyDiscovered, false);
}
beacons.update(2);
assert.ok(beacons.beacons.every(b => !b.pulseMesh.visible));
for (const { ringMesh } of beacons.beacons) {
  assert.equal(ringMesh.rotation.z, Math.PI / 2);
  ringMesh.geometry.computeBoundingSphere();
  assert.ok(ringMesh.geometry.boundingSphere.radius * ringMesh.scale.x < 2.32);
}
const warp = createInnerWarpBeacon();
warp.update(1);
assert.equal(warp.group.name, 'Ring_InnerWarpBeacon');
assert.equal(warp.group.children.length, 3);
for (const mesh of warp.group.children) {
  const p = mesh.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = mesh.localToWorld(new THREE.Vector3().fromBufferAttribute(p, i));
    assert.ok(Math.hypot(v.y, v.z) > 2.3 && v.length() < 3.5);
  }
}
const rail = new RingRailTourController(THREE), root = new THREE.Group();
const train = rail.attachToRing(root);
assert.equal(rail.attachToRing(root), train);
assert.equal(train.children.length, 1);
const body = train.children[0].geometry;
assert.deepEqual(body.groups.map(g => g.materialIndex), [0, 1, 2]);
assert.equal(body.groups.reduce((n, g) => n + g.count, 0), body.index.count);
assert.ok(body.attributes.position.array.every(Number.isFinite));
assert.ok(body.attributes.normal.array.every(Number.isFinite));
for (const routeId of ['equator-express', 'harmonic-sine', 'rim-skyway']) {
  rail.start({ routeId, viewMode: 'aerial' });
  const pose = rail.update(1 / 60, root);
  const camera = new THREE.PerspectiveCamera(pose.fov, 1.6, .01, 1e4);
  camera.position.copy(pose.camPos);
  camera.up.copy(pose.camUp);
  camera.lookAt(pose.camLook);
  camera.updateMatrixWorld();
  train.updateMatrixWorld();
  const v = new THREE.Vector3();
  for (let i = 0; i < body.attributes.position.count; i++) {
    v.fromBufferAttribute(body.attributes.position, i).applyMatrix4(train.matrixWorld).project(camera);
    assert.ok(Math.abs(v.x) < .92 && v.y > -.72 && v.y < .85 && Math.abs(v.z) < 1);
  }
}
rail.stop();
assert.equal(train.visible, false);
const fallback = createShuttleFallback();
const size = new THREE.Box3().setFromObject(fallback).getSize(new THREE.Vector3());
assert.ok(size.x > 2 && size.x <= 2.45 && size.z > 2 && size.z <= 2.45);
for (const { geometry } of fallback.children) {
  assert.ok(geometry.attributes.position.array.every(Number.isFinite));
  assert.ok(geometry.attributes.normal.array.every(Number.isFinite));
  assert.notEqual(geometry.type, 'BoxGeometry');
}
console.log(JSON.stringify({ ...traffic.stats, beacons: beacons.getResonanceState().resonatedCount }));
