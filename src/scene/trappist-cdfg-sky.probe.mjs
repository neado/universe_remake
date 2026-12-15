import assert from 'node:assert/strict';
import { getStarSystemPreset } from '../data/star-systems-catalog.js';
import { STAR_SYSTEMS } from '../explore/explore-systems-catalog.js';
import { canLand, sectorSystem } from '../explore/session-catalog.js';
import { getExpeditionBiome, createExpeditionSky } from './surface-expedition.js';

const main = getStarSystemPreset('trappist-1');
const explore = sectorSystem(STAR_SYSTEMS.find(s => s.id === 'trappist-seven'));
const landing = id => getExpeditionBiome('ATLAS-7:' + id, false);
function inspect(biome) {
  const sky = createExpeditionSky(biome);
  const spheres = [];
  let rings = 0;
  sky.traverse(obj => {
    if (obj.geometry?.type === 'RingGeometry') rings++;
    if (obj.geometry?.type === 'SphereGeometry') spheres.push(obj.geometry.parameters.radius);
    obj.geometry?.dispose();
    obj.material?.dispose();
  });
  return { rings, spheres, twilight: sky.userData.skyUniforms.uTwinTwilight.value };
}

assert.equal(canLand(main.planets.find(p => p.id === 'trappist-1g')), false);
assert.ok(!explore.planets.some(p => p.id === 'tr1-c'));
const pool = new Map();
for (let n = 0; n < 100; n++) {
  const b = landing('generated-' + n);
  pool.set(b.name, b);
}
assert.equal(pool.size, 6);
for (const id of ['trappist-1c', 'trappist-1d', 'trappist-1f', 'tr1-d', 'tr1-f', 'tr1-g']) {
  const chart = id.startsWith('tr1-') ? explore : main;
  assert.ok(canLand(chart.planets.find(p => p.id === id)));
  const b = landing(id);
  const original = pool.get(b.name);
  assert.deepEqual(inspect(b), {
    rings: 0, spheres: id === 'trappist-1c' ? [975, 35, 17] : [975, 108],
    twilight: id === 'trappist-1c' ? 1 : 0,
  }, id);
  assert.deepEqual(b, { ...original, hideSkyRing: true });
  assert.equal(inspect(original).rings, 1, 'The random pool remains untouched');
  assert.equal(landing('titan:' + id), landing('titan'));
  for (const control of [landing(id + '-copy'), landing(id + ':generated-7'),
    getExpeditionBiome(id, false), getExpeditionBiome('seed:' + id, true)]) {
    assert.equal(control.hideSkyRing, undefined);
  }
}
for (const id of ['trappist-1g', 'tr1-c', 't1e-i', 't1g-i']) {
  assert.equal(landing(id).hideSkyRing, undefined);
}
for (const id of ['titan', 'arr-desert']) {
  assert.equal(inspect(landing(id)).rings, 1, id + ' not overridden');
}
console.log('PASS: six TRAPPIST c/d/f/g landing skies omit only the fallback rings.');
