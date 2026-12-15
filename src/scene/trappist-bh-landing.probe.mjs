import assert from 'node:assert/strict';
import { getStarSystemPreset } from '../data/star-systems-catalog.js';
import { STAR_SYSTEMS } from '../explore/explore-systems-catalog.js';
import { canLand, sectorSystem } from '../explore/session-catalog.js';
import { resolveWorldSurface } from './exoplanet-surfaces.js';
import { createExpeditionSky, createExpeditionTerrain, getExpeditionBiome } from './surface-expedition.js';
import { resolveStationArchetype } from './expedition-station.js';
import { resolveWildlifeRoster } from './surface-wildlife.js';
import { approachMedium } from './planet-approach.js';

const main = getStarSystemPreset('trappist-1');
const flight = sectorSystem(STAR_SYSTEMS.find(s => s.id === 'trappist-seven'));
const landing = id => getExpeditionBiome('ATLAS-7:' + id, false);
const controls = ['trappist-1c', 'trappist-1d', 'tr1-d', 'trappist-1e', 'tr1-e',
  'trappist-1f', 'tr1-f', 'trappist-1g', 'tr1-g', 't1g-i', 'generated-1'];
const before = structuredClone(controls.map(landing));
const keys = new Set();
for (const [suffix, climate] of [['b', 'lava'], ['h', 'frost']]) {
  const a = main.planets.find(p => p.id === 'trappist-1' + suffix);
  const b = flight.planets.find(p => p.id === 'tr1-' + suffix);
  assert.ok(canLand(a) && canLand(b));
  assert.deepEqual(resolveWorldSurface(a), resolveWorldSurface(b));
  assert.equal(resolveWorldSurface(a).type, climate);
  assert.equal(landing(a.id).groundMid, landing(b.id).groundMid);
  for (const { id } of [a, b]) {
    const seed = 'ATLAS-7:' + id, local = landing(id);
    const atlas = id === a.id;
    assert.equal(local.skyBody, 'none');
    assert.equal(approachMedium(local), atlas ? 'vacuum' : 'air');
    assert.equal(resolveStationArchetype(local), atlas ? 'vacuum' : 'biosphere');
    assert.deepEqual(resolveWildlifeRoster(local, seed).map(w => w.kind),
      atlas ? ['solar-drone', 'solar-drone'] : ['glider', 'glider', 'strider']);
    const sky = createExpeditionSky(local);
    assert.equal(sky.children.length, 1, 'Only the sky dome');
    sky.children[0].geometry.dispose();
    sky.children[0].material.dispose();
    for (const prefix of ['ATLAS-7', 'ATLAS-8', 'custom:mars']) {
      const other = getExpeditionBiome(prefix + ':' + id, false);
      assert.equal(other.surfaceRifts, climate);
      assert.equal(other.skyBody, 'none');
    }
    for (const other of [getExpeditionBiome(id, false), landing(id + '-copy'),
      landing(id + ':generated-3'), getExpeditionBiome(seed, true)]) {
      assert.equal(other.surfaceRifts, undefined);
    }
    // Legacy, nested solar presets do not go through the random sky pool.
    assert.equal(landing('moon:' + id), landing('moon'));
    assert.equal(landing('mercury:' + id), landing('mercury'));
    assert.equal(landing('mars:' + id).name, 'rust-canyon');
  }
  // Same location and gameplay biome, different rendering: don't reuse the other program.
  const terrain = createExpeditionTerrain(a.id, landing(a.id), () => 0);
  keys.add(terrain.material.customProgramCacheKey());
  const shader = { vertexShader: '#include <begin_vertex>', fragmentShader: '#include <color_fragment>' };
  terrain.material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, climate === 'lava' ? /totalEmissiveRadiance/ : /iceSeam/);
  terrain.geometry.dispose();
  terrain.material.dispose();
}
assert.equal(keys.size, 2);
assert.deepEqual(controls.map(landing), before);
for (const c of controls.map(landing)) assert.equal(c.surfaceRifts, undefined);
assert.equal(landing('trappist-1b:ori-ice').name, 'orion-pack-ice');
assert.equal(landing('tr1-h:bh-ice').name, 'miller-ice-shelf');
console.log('PASS: TRAPPIST-1 b/h, four landing skies, two distinct terrain finishes, local gameplay preserved.');
