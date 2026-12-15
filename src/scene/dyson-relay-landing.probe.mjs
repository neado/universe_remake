import assert from 'node:assert/strict';
import { getStarSystemPreset } from '../data/star-systems-catalog.js';
import { orbitOnly } from '../orbit-instrument.js';
import { terrainHeight } from '../world-data.js';
import { resolveWorldSurface } from './exoplanet-surfaces.js';
import { createExpeditionTerrain, getExpeditionBiome } from './surface-expedition.js';
import { resolveStationArchetype } from './expedition-station.js';
import { resolveWildlifeRoster } from './surface-wildlife.js';

const id = 'dyson-relay-inner';
const seed = 'ATLAS-7:' + id;
const relay = getStarSystemPreset('dyson-horizon').planets.find(p => p.id === id);
assert.equal(orbitOnly(relay), false);
assert.equal(resolveWorldSurface(relay).type, 'lava');

const canyon = getExpeditionBiome('ATLAS-7:generated-0', false);
assert.equal(canyon.iceSeepage, true);
const local = getExpeditionBiome(seed, false);
assert.equal(local.surfaceRifts, 'lava');
assert.equal(local.iceSeepage, false);
assert.deepEqual(getExpeditionBiome(seed), local);
const gameplay = ({ iceSeepage, surfaceRifts, groundLow, groundMid, groundHigh, ...rest }) => rest;
assert.deepEqual(gameplay(local), gameplay(canyon));
assert.equal(resolveStationArchetype(local), 'biosphere');
assert.deepEqual(resolveWildlifeRoster(local, seed), resolveWildlifeRoster(canyon, seed));

const terrain = createExpeditionTerrain(seed, local, terrainHeight);
const shader = { vertexShader: '#include <begin_vertex>', fragmentShader: '#include <color_fragment>' };
terrain.material.onBeforeCompile(shader);
assert.match(shader.fragmentShader, /totalEmissiveRadiance/);
assert.doesNotMatch(shader.fragmentShader, /brineMask/);
terrain.geometry.dispose();
terrain.material.dispose();

// Neither the shared canyon nor a different landing or legacy seed is a relay override.
assert.equal(canyon.iceSeepage, true);
assert.equal(canyon.surfaceRifts, undefined);
assert.equal(getExpeditionBiome('ATLAS-3:' + id, false).lavaVeins, true);
for (const other of [id, seed + '-copy', seed + ':generated-0', 'ATLAS-3:' + id,
  'x:mars:' + id, 'x:moon:' + id, 'ATLAS-7:dys-outpost', 'ATLAS-7:dyson-ice-outpost']) {
  assert.equal(getExpeditionBiome(other, false).surfaceRifts, undefined, other);
}
assert.equal(getExpeditionBiome(seed, true).martianAtmosphere, true);
console.log('PASS: Dyson lava relay, no inherited brine; local sky, roster and station retained.');
