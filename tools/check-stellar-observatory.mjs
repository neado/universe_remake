import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  STELLAR_TARGETS, normalizedContinuum, stellarPeakNm, localSpotContrast,
} from '../src/explore/stellar-observatory.js';
import { BETELGEUSE_OBSERVATIONS } from '../src/explore/stellar-observatory-eso.js';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';

const anchors = STAR_SYSTEMS.flatMap(s => s.wonders).filter(w => w.isStarAnchor);
assert.deepEqual([...STELLAR_TARGETS], ['imp-star', 'ori-star', 'arr-star', 'bet-star']);
assert.ok(STELLAR_TARGETS.every(id => anchors.some(w => w.id === id)));
const app = readFileSync(new URL('../src/explore/explore-app.js', import.meta.url), 'utf8');
assert.match(app, /if \(stellarObservation\) listEl\.appendChild\(stellarObservation\)/);
assert.match(app, /createKeplerObservation\(resetFlightInput\)/);

let priorPeak = Infinity;
for (const kelvin of [3700, 5100, 5772, 23000]) {
  const peak = stellarPeakNm(kelvin);
  assert.ok(peak < priorPeak);
  priorPeak = peak;
  assert.ok(Math.abs(normalizedContinuum(peak, kelvin) - 1) < 1e-12);
  assert.ok(normalizedContinuum(peak * .7, kelvin) < 1);
  assert.ok(normalizedContinuum(peak * 1.3, kelvin) < 1);
  for (let nm = 100; nm <= 1500; nm += 5) {
    const sample = normalizedContinuum(nm, kelvin);
    assert.ok(sample > 0 && sample <= 1.0000001, `${nm}: ${sample}`);
  }
}
assert.ok(localSpotContrast(450, 5100, 4400) > localSpotContrast(850, 5100, 4400));
assert.equal(normalizedContinuum(-1, 1000), 0);
assert.equal(normalizedContinuum(500, 0), 0);
assert.equal(normalizedContinuum(NaN, 1000), 0);

assert.ok(BETELGEUSE_OBSERVATIONS.startsWith('data:image/jpeg;base64,'));
const photo = Buffer.from(BETELGEUSE_OBSERVATIONS.split(',')[1], 'base64');
assert.equal(photo.length, 45713);
assert.equal(createHash('sha256').update(photo).digest('hex'),
  'dc91807cd8b41719cc7e4cc310c99082d9ad02c49a08b51155bb00be2d1fbf17');
console.log('Stellar observatory: four stable guide ids, Wien peaks, spot contrast and unmodified ESO image OK');
