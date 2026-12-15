import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTerrainDetail } from '../src/scene/aurora-terrain-detail.js';

const seed = 'terrain-detail-check:europa';
const biome = {
  name: 'check-europa', floraStyle: 'crystal-blades', airless: false,
  rockColor: '#4a6882', crystalColor: '#58f4ff', groundHigh: '#dcf4ff',
};
const terrainHeight = (x, z, worldSeed) =>
  Math.sin(x * 0.031 + String(worldSeed).length) * 0.72 + Math.cos(z * 0.027) * 0.54;

function capture(group) {
  const result = [];
  group.traverse((object) => {
    if (!object.isInstancedMesh) return;
    for (let parent = object; parent; parent = parent.parent) if (!parent.visible) return;
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < object.count; i++) {
      object.getMatrixAt(i, matrix);
      const position = new THREE.Vector3().setFromMatrixPosition(matrix);
      result.push({ name: object.name, x: position.x, y: position.y, z: position.z });
    }
  });
  return result;
}

function activeByTier(group) {
  const counts = {};
  group.traverse((object) => {
    if (object.isInstancedMesh) {
      for (let parent = object; parent; parent = parent.parent) if (!parent.visible) return;
      const tier = object.name.split('-')[2];
      counts[tier] = (counts[tier] ?? 0) + object.count;
    }
  });
  return counts;
}

function countNamed(group, suffix) {
  let count = 0;
  group.traverse((object) => {
    if (!object.isInstancedMesh) return;
    for (let parent = object; parent; parent = parent.parent) if (!parent.visible) return;
    if (object.name.endsWith(suffix)) count += object.count;
  });
  return count;
}

function clearZone(point) {
  const { x, z } = point;
  return Math.hypot(x, z - 7) < 16
    || Math.hypot(x, z) < 4
    || (z < 1 && z > -32 && Math.abs(x) < 3)
    || Math.hypot(x + 19, z + 5) < 8
    || Math.hypot(x + 11, z + 3) < 3
    || Math.hypot(x - 13, z + 22) < 8
    || Math.hypot(x + 18, z + 30) < 5
    || Math.hypot(Math.abs(x) - 7, z + 5) < 2;
}

const first = createTerrainDetail(seed, biome, terrainHeight);
const initial = capture(first.group);
assert(initial.length > 20, 'initial near/middle detail should populate');
assert(initial.some((p) => p.name.endsWith('-rocks')), 'rock instances should be present');
assert(initial.some((p) => p.name.endsWith('-flora')), 'crystal flora instances should be present');
assert(initial.every((p) => Math.abs(p.x) < 358 && Math.abs(p.z) < 358), 'instances stay within terrain bounds');
assert(initial.every((p) => !clearZone(p)), 'instances avoid spawn, landing pad, station and course');
for (const p of initial) {
  const expected = terrainHeight(p.x, p.z, seed);
  assert(p.y >= expected - 0.04 && p.y < expected + 3.1, 'instances are seated on local terrain');
}

const second = createTerrainDetail(seed, biome, terrainHeight);
assert.deepEqual(capture(second.group), initial, 'same seed and update position produce identical instances');
const airlessCrystal = createTerrainDetail(seed, { ...biome, airless: true }, terrainHeight);
assert(countNamed(airlessCrystal.group, '-flora') > 0, 'airless crystal biomes retain mineral blades');
const barren = createTerrainDetail(seed, { ...biome, floraStyle: 'barren', airless: true }, terrainHeight);
assert.equal(countNamed(barren.group, '-flora'), 0, 'barren biomes do not grow unsupported flora');

first.update(245, -84, 0, false);
const moved = capture(first.group);
assert(moved.length > 0 && moved.some((p) => p.x > 100), 'player movement recycles chunks into the new area');
assert(moved.every((p) => !clearZone(p)), 'recycled chunks retain landmark clearances');

first.update(245, -84, 0, true);
const eco = activeByTier(first.group);
assert.equal(eco.far ?? 0, 0, 'low preset removes far-field instances');
first.update(245, -84, 0, false);
const beforeAltitude = capture(first.group).length;
first.update(245, -84, 60, false);
assert.equal(capture(first.group).length, 0, 'detail is hidden above the local surface band');
first.update(245, -84, 0, false);
assert.equal(capture(first.group).length, beforeAltitude, 'detail returns intact at unchanged position and quality');
first.group.userData.dispose();
second.group.userData.dispose();
airlessCrystal.group.userData.dispose();
barren.group.userData.dispose();

console.log(JSON.stringify({
  status: 'PASS', checks: 12, initialInstances: initial.length,
  movedInstances: moved.length, lowPreset: eco, altitudeHidden: true,
  deterministic: true, landmarkClearance: true, terrainContact: true,
}, null, 2));
