import assert from 'node:assert/strict';
import { getStarSystemPreset } from '../data/star-systems-catalog.js';
import { STAR_SYSTEMS } from '../explore/explore-systems-catalog.js';
import { canLand, sectorSystem } from '../explore/session-catalog.js';
import { resolveWorldSurface } from './exoplanet-surfaces.js';
import { createExpeditionSky, getExpeditionBiome } from './surface-expedition.js';
import { resolveStationArchetype } from './expedition-station.js';
import { resolveWildlifeRoster } from './surface-wildlife.js';

const main = getStarSystemPreset('trappist-1').planets.find(p => p.id === 'trappist-1e');
const sector = STAR_SYSTEMS.find(s => s.id === 'trappist-seven');
const flight = sectorSystem(sector).planets.find(p => p.id === 'tr1-e');
assert.ok(canLand(main) && canLand(flight));
assert.deepEqual(resolveWorldSurface(main), resolveWorldSurface(flight));

// Both approaches share one fictional sky and soil, not the local plant mix.
const landing = id => getExpeditionBiome('ATLAS-7:' + id, false);
const { floraStyle, ...common } = landing(main.id);
assert.equal(floraStyle, 'xeno');
assert.equal(common.skyBody, 'none');
assert.equal(common.airless, false);
assert.equal(resolveStationArchetype(common), 'biosphere');
for (const [id, plants] of [[main.id, 'xeno'], [flight.id, 'lush']]) {
  for (const prefix of ['ATLAS-7', 'ATLAS-8', 'custom:mars']) {
    assert.deepEqual(getExpeditionBiome(prefix + ':' + id, false), { ...common, floraStyle: plants });
  }
  const biome = landing(id);
  assert.deepEqual(resolveWildlifeRoster(biome, 'ATLAS-7:' + id).map(w => w.kind), ['glider', 'glider', 'strider']);
  const sky = createExpeditionSky(biome);
  assert.equal(sky.children.length, 1, 'Only the sky dome, no procedural ringed giant');
  sky.children[0].geometry.dispose();
  sky.children[0].material.dispose();
  assert.notEqual(getExpeditionBiome(id, false).name, common.name);
  assert.notEqual(landing(id + '-copy').name, common.name);
  assert.notEqual(landing(id + ':generated-3').name, common.name);
  assert.equal(getExpeditionBiome('ATLAS-7:' + id, true).name, 'rust-canyon');
}
for (const id of ['trappist-1f', 'tr1-f', 't1e-i']) assert.notEqual(landing(id).name, common.name);
assert.equal(landing('trappist-1e:ori-ice').name, 'orion-pack-ice');
assert.equal(landing('tr1-e:bh-ice').name, 'miller-ice-shelf');
assert.deepEqual(landing('tr1-e:proxima-d'), landing('proxima-d'));
console.log(JSON.stringify({ routes: [main.id, flight.id], sky: common.skyBody }));
