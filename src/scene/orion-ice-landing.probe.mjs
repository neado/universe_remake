import assert from 'node:assert/strict';
import { STAR_SYSTEMS } from '../explore/explore-systems-catalog.js';
import { canLand, sectorSystem } from '../explore/session-catalog.js';
import { getExpeditionBiome } from './surface-expedition.js';
import { resolveStationArchetype } from './expedition-station.js';

const sector = sectorSystem(STAR_SYSTEMS.find(s => s.id === 'ancient-gate'));
const planet = sector.planets.find(p => p.id === 'ori-ice');
assert.equal(planet.planetType, 'ice');
assert.equal(planet.planetVariant, 2);
assert.ok(canLand(planet));
const giant = sector.planets.find(p => p.id === 'ori-icegiant');
assert.equal(giant.kind, 'ice-giant');
assert.ok(!canLand(giant));

for (const prefix of ['ATLAS-7', 'ATLAS-8', 'custom:mars', 'custom:europa']) {
  const seed = prefix + ':' + planet.id;
  const biome = getExpeditionBiome(seed, false);
  assert.equal(biome.name, 'orion-pack-ice', seed);
  assert.equal(biome.airless, false);
  assert.equal(biome.skyBody, 'none');
  assert.equal(biome.floraStyle, 'crystal-blades');
  assert.ok(!biome.lavaVeins);
  assert.equal(resolveStationArchetype(biome), 'cryo');
}

assert.equal(getExpeditionBiome('ATLAS-7:ori-ice').name, 'orion-pack-ice');

// Neither a seed fragment nor a similarly named destination is this planet.
for (const id of ['ori-moon', 'ori-icegiant', 'ori-ice-copy', 'ori-ice:generated-3', 'dys-ice']) {
  assert.notEqual(getExpeditionBiome('ATLAS-7:' + id, false).name, 'orion-pack-ice', id);
}
assert.notEqual(getExpeditionBiome('ori-ice', false).name, 'orion-pack-ice');
assert.equal(getExpeditionBiome('ATLAS-7:ori-ice:europa', false).name, 'europa-chaos');
assert.equal(getExpeditionBiome('ATLAS-7:ori-ice:bh-ice', false).name, 'miller-ice-shelf');
assert.equal(getExpeditionBiome('ATLAS-7:ori-ice', true).name, 'rust-canyon');
console.log(JSON.stringify({ system: sector.id, landing: planet.id, station: 'cryo' }));
