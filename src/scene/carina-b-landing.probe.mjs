import assert from 'node:assert/strict';
import { getStarSystemPreset } from '../data/star-systems-catalog.js';
import { STAR_SYSTEMS } from '../explore/explore-systems-catalog.js';
import { canLand, sectorSystem } from '../explore/session-catalog.js';
import { resolveWorldSurface } from './exoplanet-surfaces.js';
import { createExpeditionSky, createExpeditionTerrain, getExpeditionBiome } from './surface-expedition.js';
import { resolveStationArchetype } from './expedition-station.js';
import { resolveWildlifeRoster } from './surface-wildlife.js';
import { approachMedium } from './planet-approach.js';

const atlas = getStarSystemPreset('carina').planets.find(p => p.id === 'carina-b');
const flight = sectorSystem(STAR_SYSTEMS.find(s => s.id === 'carina-pillars'))
  .planets.find(p => p.id === 'car-lava');
assert.deepEqual(resolveWorldSurface(atlas), resolveWorldSurface(flight));
assert.equal(resolveWorldSurface(atlas).type, 'lava');
const site = id => getExpeditionBiome('ATLAS-7:' + id, false);
const controls = ['carina-c', 'card-i', 'car-gas', 'car-desert-far', 'imp-inner-lava', 'generated-3'];
const baseline = structuredClone(controls.map(site));
for (const body of [atlas, flight]) {
  const { id } = body, main = body === atlas;
  assert.ok(canLand(body));
  const local = site(id);
  assert.equal(local.surfaceRifts, 'lava');
  assert.equal(local.groundMid, site(atlas.id).groundMid);
  assert.notEqual(local.groundMid, site('trappist-1b').groundMid);
  assert.equal(approachMedium(local), main ? 'air' : 'vacuum');
  assert.equal(resolveStationArchetype(local), main ? 'cryo' : 'vacuum');
  assert.deepEqual(resolveWildlifeRoster(local, 'ATLAS-7:' + id).map(o => o.kind),
    main ? ['glider', 'glider', 'strider'] : ['solar-drone', 'solar-drone']);

  // Preserve the ringed neighbour and its tint; only the crust is shared.
  const sky = createExpeditionSky(local);
  const rings = [];
  sky.traverse(o => {
    if (o.geometry?.type === 'RingGeometry') rings.push(o.material.color.getHexString());
    o.geometry?.dispose();
    o.material?.dispose();
  });
  assert.deepEqual(rings, ['7be4ff']);
  for (const prefix of ['ATLAS-8', 'custom', 'custom:mars']) {
    assert.equal(getExpeditionBiome(prefix + ':' + id, false).surfaceRifts, 'lava');
  }
  for (const other of [getExpeditionBiome(id, false), site(id + '-copy'), site(id + ':generated-3'),
    getExpeditionBiome('ATLAS-7:' + id, true)]) assert.equal(other.surfaceRifts, undefined);
  assert.equal(site('moon:' + id), site('moon'));

  const terrain = createExpeditionTerrain(id, local, () => 0);
  const shader = { vertexShader: '#include <begin_vertex>', fragmentShader: '#include <color_fragment>' };
  terrain.material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /totalEmissiveRadiance/);
  terrain.geometry.dispose();
  terrain.material.dispose();
}
assert.deepEqual(controls.map(site), baseline);
console.log('PASS: Carina b landing crust in both charts; local sky, pressure, wildlife and outpost preserved.');
