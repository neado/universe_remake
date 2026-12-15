import assert from 'node:assert/strict';
import { STAR_SYSTEMS } from './explore-systems-catalog.js';
import { canLand, members, scales, sectorSystem, solarSystem } from './session-catalog.js';

assert.deepEqual(scales.map(([id]) => id), [0, 1, 2, 3, 4, 5, 10, 6, 7, 8, 9]);
assert.equal(new Set(STAR_SYSTEMS.map(s => s.id)).size, 11);
let total = 0;
for (const sector of STAR_SYSTEMS) {
  const source = sector.wonders.filter(w => w.planetType);
  const mapped = members(sectorSystem(sector));
  assert.ok(mapped.length, sector.id);
  assert.deepEqual(mapped.map(m => m.body.id).sort(), source.map(w => w.id).sort());
  for (const { body, parent } of mapped) {
    const original = source.find(w => w.id === body.id);
    if (parent) assert.equal(parent.id, original.parentId);
    assert.equal(canLand(body), !['gas', 'iceGiant'].includes(original.planetType), body.id);
  }
  total += mapped.length;
}

const core = STAR_SYSTEMS.find(s => s.id === 'imperial-core');
assert.ok(!core.wonders.some(w => w.isGate || w.id === 'imp-stargate'));
const orion = STAR_SYSTEMS.find(s => s.id === 'ancient-gate');
assert.ok(orion.wonders.some(w => w.isGate && w.id === 'ori-gate'));
const trappist = STAR_SYSTEMS.find(s => s.id === 'trappist-seven');
assert.ok(members(sectorSystem(trappist, 'trappist-1')).some(m => m.body.id === 'trappist-1e'));
const solar = members(solarSystem);
assert.equal(solar.find(m => m.body.id === 'moon').parent.id, 'earth');
for (const id of ['jupiter', 'saturn', 'uranus', 'neptune']) {
  const row = solar.find(m => m.body.id === id);
  assert.ok(row && !canLand(row.body), id);
}
console.log(JSON.stringify({ systems: STAR_SYSTEMS.length, mapped: total, solar: solar.length }));
