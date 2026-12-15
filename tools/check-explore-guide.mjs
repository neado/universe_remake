// node tools/check-explore-guide.mjs
import assert from 'node:assert/strict';
import { ExploreScene, STAR_SYSTEMS } from '../src/explore/explore-scene.js';
import { members, sectorSystem } from '../src/explore/session-catalog.js';

// Independent of translated names and the flags used by the G menu.
const stars = 'imp-star car-star bh-core dys-ring bin-stars ori-star arr-star vela-ns bet-star tr1-star kep-star'.split(' ');
const structures = 'imp-station imp-elysanthem car-outpost bh-outpost dys-outpost bin-station ori-gate vela-outpost bet-outpost'.split(' ');
const phenomena = [
  'imp-belt', 'imp-comet', 'car-belt', 'car-comet', 'bh-belt', 'bh-outer-belt',
  'dys-belt', 'dys-comet', 'bin-belt', 'bin-comet', 'ori-belt', 'ori-comet',
  'arr-belt', 'arr-comet', 'vela-belt', 'vela-comet', 'bet-belt', 'bet-comet', 'tr1-comet', 'kep-belt',
];
const scene = Object.create(ExploreScene.prototype);
const groups = { stars: [], planets: [], structures: [], phenomena: [] };
const planets = [];
for (const system of STAR_SYSTEMS) {
  scene.currentSystemId = system.id;
  const catalog = scene.getExplorationCatalog();
  assert.deepEqual(catalog.map(item => item.id), system.wonders.map(spec => spec.id));
  for (const item of catalog) {
    assert.ok(Object.hasOwn(groups, item.category), item.id);
    groups[item.category].push(item.id);
    if (item.id === 'car-star') assert.match(item.phenomenonTag, /亚巨星/);
    if (item.id === 'tr1-star') assert.match(item.phenomenonTag, /红矮星/);
    if (item.id === 'bh-core') assert.match(item.phenomenonTag, /引力透镜/);
  }
  planets.push(...members(sectorSystem(system)).map(m => m.body.id));
}
assert.deepEqual(groups.stars, stars);
assert.deepEqual(groups.structures, structures);
assert.deepEqual(groups.phenomena, phenomena);
assert.deepEqual(groups.planets.slice().sort(), planets.sort());
console.log('Explore guide:', Object.fromEntries(Object.entries(groups).map(([key, ids]) => [key, ids.length])));
