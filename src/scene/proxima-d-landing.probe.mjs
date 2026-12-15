import assert from 'node:assert/strict';
import { getStarSystemPreset } from '../data/star-systems-catalog.js';
import { resolveOuterSurface } from './outer-worlds.js';
import { getExpeditionBiome, createExpeditionSky } from './surface-expedition.js';
import { approachMedium } from './planet-approach.js';
import { resolveStationArchetype } from './expedition-station.js';

const d = getStarSystemPreset('alpha-centauri').planets.find(p => p.id === 'proxima-d');
assert.ok(d.landable);
const surface = resolveOuterSurface(d);
assert.equal(surface.type, 'rock');
const biome = getExpeditionBiome('ATLAS-7:' + d.id, false);
assert.equal(approachMedium(biome), 'vacuum');
assert.equal(resolveStationArchetype(biome), 'vacuum');
assert.equal(biome.floraStyle, 'barren');

// The authored approach and the playable apron should both read as warm rock.
for (const tint of [surface.color, biome.groundLow, biome.groundMid, biome.groundHigh]) {
  const rgb = typeof tint === 'number' ? tint : parseInt(tint.slice(1), 16);
  const r = rgb >> 16, g = rgb >> 8 & 255, b = rgb & 255;
  assert.ok(r > g && g > b, 'Expected warm rock: ' + tint);
}
const sky = createExpeditionSky(biome);
assert.equal(sky.children.length, 1, 'Only the dome, no giant or ring');
sky.children[0].geometry.dispose();
sky.children[0].material.dispose();

// Same-system neighbours, embedded IDs, and explicit Mars are not Proxima d.
assert.equal(getExpeditionBiome('ATLAS-7:proxima-b', false).name, 'emerald-xeno');
assert.equal(getExpeditionBiome('ATLAS-7:proxima-b-i', false).skyBody, 'ringed-giant');
assert.equal(getExpeditionBiome('ATLAS-7:proxima-d:moon', false).name, 'luna-maria');
assert.equal(getExpeditionBiome('ATLAS-7:proxima-d', true).name, 'rust-canyon');
console.log(JSON.stringify({ landing: d.id, medium: approachMedium(biome), sky: biome.skyBody }));
