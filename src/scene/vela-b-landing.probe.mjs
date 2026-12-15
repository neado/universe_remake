import assert from 'node:assert/strict';
import { getStarSystemPreset } from '../data/star-systems-catalog.js';
import { orbitOnly } from '../orbit-instrument.js';
import { resolveOuterSurface } from './outer-worlds.js';
import { getExpeditionBiome } from './surface-expedition.js';
import { createExpeditionWeather } from './expedition-weather.js';
import { resolveStationArchetype } from './expedition-station.js';
import { resolveWildlifeRoster } from './surface-wildlife.js';

const system = getStarSystemPreset('vela-pulsar');
const planet = system.planets.find(p => p.id === 'vela-b');
assert.equal(orbitOnly(planet), false);
assert.equal(resolveOuterSurface(planet).type, 'obsidian');
assert.match(planet.atmosphere, /金属雾/);
assert.ok(system.planets.find(p => p.id === 'vela-c').hasRing);

const seed = 'ATLAS-7:' + planet.id;
const local = getExpeditionBiome(seed, false);
assert.equal(local.metalMist, true);
assert.equal(local.skyBody, 'ringed-giant');
assert.equal(local.airless, false);
assert.equal(local.floraStyle, 'lush');
assert.equal(resolveStationArchetype(local), 'biosphere');
assert.deepEqual(resolveWildlifeRoster(local, seed).map(x => x.kind), ['glider', 'glider', 'strider']);

// The same random preset elsewhere still produces rain, not metal grains.
const other = Array.from({ length: 32 }, (_, i) => getExpeditionBiome('ATLAS-7:generated-' + i, false))
  .find(b => b.name === local.name);
assert.ok(other && !other.metalMist);
assert.notEqual(local.groundMid, other.groundMid);
for (const key of ['vela-b', 'ATLAS-7:vela-b-copy', 'ATLAS-7:vela-b:generated-2',
  'ATLAS-7:moon:vela-b', 'ATLAS-7:earth:vela-b', 'ATLAS-7:vela-c', 'ATLAS-7:velac-i',
  'ATLAS-7:vela-d', 'ATLAS-7:velad-i', 'ATLAS-7:vela-belt']) {
  assert.equal(getExpeditionBiome(key, false).metalMist, undefined, key);
}
assert.equal(getExpeditionBiome(seed, true).metalMist, undefined);

// Drive the original climate with the same seed. Only the look and rain label may differ.
const mist = createExpeditionWeather(seed, local);
const rain = createExpeditionWeather(seed, other);
const [grains] = mist.children;
const [drops] = rain.children;
assert.equal(grains.name, 'metal-mist-volume-particles');
assert.equal(drops.name, 'rain-volume-particles');
assert.equal(grains.frustumCulled, false);
assert.equal(drops.frustumCulled, true);
for (const p of [grains, drops]) p.geometry.computeBoundingBox();
assert.ok(grains.geometry.boundingBox.max.y < drops.geometry.boundingBox.max.y / 8);
let peak = 0;
for (let i = 0; i <= 220; i++) {
  const frame = { time: i / 4, dt: .25 };
  const a = mist.userData.update(frame), b = rain.userData.update(frame);
  assert.deepEqual(a, { ...b, label: b.label === '风雨' ? '金属雾' : b.label });
  assert.equal(grains.count, drops.count);
  assert.equal(mist.visible, grains.count > 0);
  peak = Math.max(peak, grains.count);
}
assert.equal(peak, 900);
const storm = { mode: 'storm', time: 56, dt: 3, reduced: true };
assert.equal(mist.userData.update(storm).label, '强风暴');
assert.equal(grains.count, 105);
const held = grains.instanceMatrix.array.slice();
mist.userData.update({ ...storm, dt: 0 });
assert.deepEqual(grains.instanceMatrix.array, held);
for (const p of [grains, drops]) {
  p.geometry.dispose();
  p.material.dispose();
  p.dispose();
}
console.log('PASS Vela b: scoped metal mist, existing sky and ecology, same 55 s climate and particle budget.');
