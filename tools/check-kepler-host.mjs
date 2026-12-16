// Run in the project root: node tools/check-kepler-host.mjs
import assert from 'node:assert/strict';
import { KEPLER_22_DISCOVERY, keplerHostSample, keplerIntensity } from '../src/explore/kepler-host-model.js';
import { createKeplerObservation, keplerTransit } from '../src/explore/kepler-transit.js';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';
import { MILKY_WAY_EXPLORE_MAP } from '../src/scene/milky-way-extras.js';

const close = (a, b, tolerance = 1e-12) => assert.ok(Math.abs(a - b) < tolerance, a + ' vs ' + b);
const { ratio, impact, durationH } = KEPLER_22_DISCOVERY;

// Independent expression of the four-coefficient law in mu, not the renderer's
// polynomial. Verify both endpoint values, all finite intermediate radii and
// uniform comparison. Neither mode measures the actual resolved photosphere.
function reference(r) {
  const mu = Math.sqrt(1 - r ** 2);
  return 1 - .4599 * (1 - mu ** .5) - .1219 * (1 - mu) - .4468 * (1 - mu ** 1.5) + .2800 * (1 - mu ** 2);
}
close(keplerIntensity(0), 1);
close(keplerIntensity(1), .2514);
let previous = Infinity;
for (let i = 0; i <= 1000; i++) {
  const r = i / 1000;
  const data = keplerHostSample(r);
  close(data.intensity, reference(r));
  assert.ok(data.intensity <= previous);
  previous = data.intensity;
  close(keplerHostSample(r, false).intensity, 1);
  close(Math.hypot(data.projectedRadius, data.mu), 1);
  if (r >= impact) close(Math.hypot(data.chordX, impact), r);
  else assert.equal(data.chordX, null);
  assert.equal(data.canOccult, r >= impact - ratio);
}
assert.equal(keplerHostSample(-4).projectedRadius, 0);
assert.equal(keplerHostSample(2).projectedRadius, 1);
assert.equal(keplerHostSample(impact).chordX, 0);
assert.equal(keplerHostSample((impact - ratio + impact) / 2).canOccult, true);
assert.equal(keplerHostSample(0).canOccult, false);
assert.equal(keplerHostSample(0).chordX, null);
assert.equal(keplerHostSample(1).canOccult, true);
close(keplerTransit(0, true).ppm, 490.15, .01);
close(keplerTransit(0, false).ppm, 492.84, .01);
assert.equal(keplerTransit(-durationH * 30 - 1).ppm, 0);

// Names reflect the observational boundary in views where only labels appear;
// IDs and orbit/render method flags are not repurposed for those labels.
const system = STAR_SYSTEMS.find(s => s.id === 'kepler-oceanica');
const fiction = system.wonders.filter(w => w.isFictional);
assert.deepEqual(fiction.map(w => w.id), ['kep-lava', 'kep-desert', 'kep-belt', 'kep-gas', 'kep-gas-moon', 'kep-icegiant']);
assert.deepEqual(system.wonders.filter(w => !w.isFictional).map(w => w.id), ['kep-star', 'kep-22b']);
assert.equal(system.wonders.find(w => w.id === 'kep-star').isStarAnchor, true);
assert.equal(system.wonders.find(w => w.id === 'kep-22b').planetType, 'ocean');
assert.ok(fiction.every(w => /（虚构）$/.test(w.name) && w.desc.startsWith('游戏设定：')));
assert.equal(fiction.find(w => w.id === 'kep-belt').isAsteroidBelt, true);
assert.equal(fiction.find(w => w.id === 'kep-gas-moon').parentId, 'kep-gas');
assert.equal(fiction.find(w => w.id === 'kep-icegiant').ring, true);
const glyph = MILKY_WAY_EXPLORE_MAP.get(system.id);
assert.equal(glyph.exploreId, system.id);
assert.match(glyph.desc, /尚未证实存在海洋/);

// Keep the existing b button selector/call contract available and disjoint
// from the host control; integration uses the actual Explore guide, not mocks.
globalThis.document = { createElement: tag => {
  assert.equal(tag, 'button');
  return { dataset: {}, setAttribute() {}, addEventListener() {} };
} };
try {
  const b = createKeplerObservation(() => {});
  const host = createKeplerObservation(() => {}, 'kep-star');
  assert.equal(b.className, 'kepler-observe');
  assert.equal(b.dataset.keplerHostFor, undefined);
  assert.equal(host.dataset.keplerHostFor, 'kep-star');
  assert.notEqual(host.className, b.className);
} finally {
  delete globalThis.document;
}
console.log('Kepler-22 host: independent intensity, chord, b regression, fiction boundary and launch contract OK');
