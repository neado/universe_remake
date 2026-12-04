import assert from 'node:assert/strict';
import { buildStarCatalog } from './procedural-catalog.js';
import { buildGalaxyLayout } from './galaxy-layout.js';

const canonical = buildStarCatalog('ATLAS-7', 6200);
const first = buildGalaxyLayout(canonical, 'ATLAS-7');
const repeat = buildGalaxyLayout(canonical, 'ATLAS-7');
const alternate = buildGalaxyLayout(canonical, 'ATLAS-8');

assert.equal(JSON.stringify(first), JSON.stringify(repeat), 'same seed must serialize byte-identically');
assert.equal(first.stars.length, canonical.length);
assert.equal(new Set(first.stars.map(star => star.id)).size, canonical.length, 'IDs must be unique');
assert.deepEqual(first.stars.map(star => star.id), canonical.map(star => star.id), 'catalog identity/order must be retained');
assert.ok(first.stars.every((star, i) => star.canonical === canonical[i] && star.name === canonical[i].name));
assert.equal(first.arms.length, 4);
assert.deepEqual(first.arms.map(arm => arm.strength), [1, 1, 0.48, 0.48], 'two arms strong, two arms weak');
assert.ok(first.arms.slice(0, 2).every(arm => arm.segments.length > 100));
assert.ok(first.arms.slice(2).every(arm => arm.segments.length > 90));

const vectors = [
  ...first.stars.map(star => star.display),
  ...first.arms.flatMap(arm => arm.segments),
  ...first.dust,
  ...first.diffuse
];
assert.ok(vectors.every(point => [point.x, point.y, point.z].every(Number.isFinite)));
assert.ok(first.dust.length > 700 && first.dust.length < 2400, 'dust should be sparse but continuous');
assert.ok(first.diffuse.length > 900 && first.diffuse.length < 1250);
assert.ok(first.stats.sampleCount <= 20000, 'total render sample count must remain bounded');
assert.deepEqual(Object.values(first.stats.armCounts), [1550, 1550, 1550, 1550], 'the catalog is evenly split across the four illustrative arms');

const occupancy = new Uint16Array(16 * 16);
for (const point of first.dust) {
  const bx = Math.min(15, Math.max(0, Math.floor((point.x + 1.02) / 2.04 * 16)));
  const bz = Math.min(15, Math.max(0, Math.floor((point.z + 0.76) / 1.52 * 16)));
  occupancy[bz * 16 + bx] += 1;
}
const occupiedBins = occupancy.filter(count => count > 0).length;
const denseBins = occupancy.filter(count => count > 35).length;
assert.ok(occupiedBins > 80 && occupiedBins < 256, `dust occupancy ${occupiedBins} should leave void bins`);
assert.ok(denseBins < 40, `dust should avoid dense ring-like clumping (dense bins=${denseBins})`);
assert.notEqual(JSON.stringify(first.dust), JSON.stringify(alternate.dust), 'background should vary with seed');
assert.deepEqual(first.stars.map(star => star.id), alternate.stars.map(star => star.id), 'same input IDs remain the same catalog entities');

const malformed = buildGalaxyLayout([null, {}, { id: 'bad', x: Infinity, y: NaN, z: -Infinity }], null);
assert.equal(malformed.stars.length, 2, 'null catalog rows are skipped while object rows are retained');
assert.ok(malformed.stars.every(star => [star.display.x, star.display.y, star.display.z].every(Number.isFinite)));
assert.ok(malformed.stats.sampleCount < 6000);

console.log(JSON.stringify({
  status: 'PASS_LOCAL_ONLY',
  checks: 19,
  catalogCount: canonical.length,
  starIdsUnique: true,
  armCounts: first.stats.armCounts,
  armSegments: first.arms.map(arm => arm.segments.length),
  dustCount: first.dust.length,
  diffuseCount: first.diffuse.length,
  occupiedDustBins: occupiedBins,
  denseDustBins: denseBins,
  sampleCount: first.stats.sampleCount,
  seedChangesBackground: true,
  malformedInputsFinite: true
}));


