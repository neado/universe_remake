// Run with node tools/check-kepler-transit.mjs. No browser required.
import assert from 'node:assert/strict';
import { keplerTransit } from '../src/explore/kepler-transit.js';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';

const b = .768, p = .0222, half = 7.415 * 30;
const k = Math.sqrt((1 + p) ** 2 - b * b) / half;
// Independent closed-form overlap of two uniform disks. Compare partial as
// well as full contacts against the annular quadrature used by the game.
function overlap(minutes) {
  const d = Math.hypot(minutes * k, b);
  if (d >= 1 + p) return 0;
  if (d <= 1 - p) return 1e6 * p * p;
  const a = Math.acos((d * d + 1 - p * p) / (2 * d));
  const c = Math.acos((d * d + p * p - 1) / (2 * d * p));
  return 1e6 * (a + p * p * c - d * Math.sin(a)) / Math.PI;
}
for (let m = 0; m <= 270; m++) {
  const a = keplerTransit(m), reverse = keplerTransit(-m);
  assert.equal(a.ppm, reverse.ppm);
  assert.ok(Number.isFinite(a.ppm) && a.ppm >= 0);
  assert.ok(Math.abs(keplerTransit(m, false).ppm - overlap(m)) < .01, 'uniform: ' + m);
  if (m) assert.ok(a.ppm <= keplerTransit(m - 1).ppm);
}
assert.equal(keplerTransit(-223).phase, '凌前');
assert.equal(keplerTransit(-211).phase, '入凌');
assert.equal(keplerTransit(211).phase, '出凌');
assert.equal(keplerTransit(223).phase, '凌后');
assert.equal(keplerTransit(223).ppm, 0);
assert.ok(keplerTransit(222).ppm > 0);
assert.ok(Math.abs(keplerTransit(0).ppm - 490.15) < .01);
assert.ok(keplerTransit(180).ppm < keplerTransit(180, false).ppm);
const system = STAR_SYSTEMS.find(s => s.id === 'kepler-oceanica');
assert.ok(system.wonders.some(w => w.id === 'kep-star' && w.isStarAnchor));
assert.equal(system.wonders.find(w => w.id === 'kep-22b').planetType, 'ocean');
console.log('Kepler-22 b: contacts, symmetry, limb darkening, uniform overlap and guide IDs OK');
