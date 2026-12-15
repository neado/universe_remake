import assert from 'node:assert/strict';
import { getStarSystemPreset } from '../data/star-systems-catalog.js';
import { STAR_SYSTEMS } from '../explore/explore-systems-catalog.js';
import { canLand, sectorSystem } from '../explore/session-catalog.js';
import { getExpeditionBiome } from './surface-expedition.js';
import { resolveStationArchetype } from './expedition-station.js';

const main = getStarSystemPreset('gargantua').planets.find(p => p.id === 'gargantua-miller');
const sector = STAR_SYSTEMS.find(s => s.id === 'gargantua-bh');
const explore = sectorSystem(sector).planets.find(p => p.id === 'bh-ice');
assert.equal(main.name, explore.name);
assert.ok(canLand(main) && canLand(explore));

// Both routes form the landing seed as <user seed>:<body id>. Orbital
// classifications are complementary; both landings share a climate, not terrain.
for (const body of [main, explore]) {
  for (const prefix of ['ATLAS-7', 'ATLAS-8', 'custom:mars']) {
    const seed = prefix + ':' + body.id;
    const biome = getExpeditionBiome(seed, false);
    assert.equal(biome.name, 'miller-ice-shelf', seed);
    assert.equal(biome.airless, false);
    assert.equal(biome.floraStyle, 'crystal-blades');
    assert.ok(!biome.lavaVeins);
    assert.equal(resolveStationArchetype(biome), 'cryo');
  }
  // A Miller ID embedded in the user's seed is not a Miller landing.
  assert.equal(getExpeditionBiome('ATLAS-7:' + body.id + ':generated-3', false).name, 'cryo-basalt');
}
// Similar generated IDs must still go through the seeded fallback.
for (const id of ['gargantua-miller-copy', 'bh-ice-moon']) {
  assert.equal(getExpeditionBiome('ATLAS-7:' + id, false).name, 'volcanic-hell', id);
}
assert.notEqual(getExpeditionBiome('ATLAS-7:ori-ice', false).name, 'miller-ice-shelf');
assert.equal(getExpeditionBiome('ATLAS-7:europa', false).name, 'europa-chaos');
assert.equal(getExpeditionBiome('ATLAS-7:mars', true).name, 'rust-canyon');
console.log(JSON.stringify({ landing: 'miller-ice-shelf', routes: [main.id, explore.id] }));
