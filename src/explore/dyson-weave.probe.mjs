import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createElysanthemDysonArray } from './dyson-array-elysanthem.js';
import { sampleWonderDive } from './cinematic-dives.js';
import { STAR_SYSTEMS } from './explore-systems-catalog.js';

const system = STAR_SYSTEMS.find(s => s.id === 'dyson-horizon');
const center = new THREE.Vector3(...system.starPos);
const array = createElysanthemDysonArray(THREE);
const resources = new Set();
array.group.traverse(mesh => {
  if (!mesh.isMesh) return;
  resources.add(mesh.geometry);
  for (const m of [].concat(mesh.material)) resources.add(m);
});

// Sweep each pair of arcs through a full revolution. The resulting annular
// envelope covers every independent spin phase, including both light strips.
const layers = array.group.children.filter(child => child.isGroup).map(group => {
  const axis = new THREE.Vector3(0, 0, 1).applyQuaternion(group.quaternion);
  let inner = Infinity, outer = 0, height = 0;
  for (const mesh of group.children) {
    const p = mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i), p.getY(i));
      inner = Math.min(inner, r);
      outer = Math.max(outer, r);
      height = Math.max(height, Math.abs(p.getZ(i)));
    }
  }
  // Include chord sag between sampled vertices.
  return { axis, inner: inner - .25, outer, height, distance: Infinity };
});
assert.equal(layers.length, 4);
const steps = 1800;
let starDistance = Infinity;
const up = new THREE.Vector3(0, 1, 0);
const camera = new THREE.PerspectiveCamera(56, 1, .35, 55000);
let projectedMax = 0;
for (let i = 0; i <= steps; i++) {
  const dysonYaw = 2 * Math.PI * i / steps;
  for (const aspect of [1.6, 390 / 844]) {
    const pose = sampleWonderDive(system.id, 'dyson-weave', i / steps, { THREE, dysonYaw, aspect, wonders: system.wonders });
    camera.position.copy(pose.camWorld);
    camera.up.copy(pose.camUpWorld);
    camera.lookAt(pose.lookWorld);
    camera.aspect = aspect;
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const projected = pose.shipWorld.clone().project(camera);
    assert.ok(Math.abs(projected.z) < 1);
    projectedMax = Math.max(projectedMax, Math.abs(projected.x), Math.abs(projected.y));
    for (const v of [pose.shipWorld, pose.camWorld]) {
      v.sub(center).applyAxisAngle(up, -dysonYaw);
      starDistance = Math.min(starDistance, v.length() - system.starRadius);
      for (const layer of layers) {
        const z = Math.abs(v.dot(layer.axis));
        const r = Math.sqrt(Math.max(0, v.lengthSq() - z*z));
        const distance = Math.hypot(Math.max(0, layer.inner - r, r - layer.outer), Math.max(0, z - layer.height));
        layer.distance = Math.min(layer.distance, distance);
      }
    }
  }
}
assert.ok(projectedMax < .8, 'Ship centre should stay within the safe frame');
assert.ok(starDistance > 60);
for (const layer of layers) assert.ok(layer.distance > 8, 'Too close to a rotating collector');
const disposed = new Set();
for (const resource of resources) {
  resource.addEventListener('dispose', () => {
    assert.ok(!disposed.has(resource));
    disposed.add(resource);
  });
}
array.dispose();
assert.equal(disposed.size, resources.size);
console.log(JSON.stringify({ samplesPerAspect: steps + 1, projectedMax, starDistance, layerDistances: layers.map(l => l.distance), disposed: disposed.size }));
