import assert from 'node:assert/strict';
import {
  REMNANT, SAMPLES, SAMPLE_RADIUS, REPLAY_SECONDS,
  sampleId, createDive, resumePoint, alignment, aimDive, steerDive, advanceDive,
} from '../src/remnant-flight.js';
import { getWonderById } from '../src/data/cosmic-wonders-catalog.js';
import { ExpeditionLedger } from '../src/expedition-ledger.js';
import { createWonderExpedition } from '../src/wonder-expedition.js';
import { SITES } from '../src/light-chase.js';

const ids = SAMPLES.map(sampleId);
assert.ok(getWonderById(REMNANT.wonder));
assert.ok(SITES.every(site => site.id !== REMNANT.id));
assert.equal(resumePoint(id => id !== ids[1]), 1);
const miss = createDive();
for (const dt of [-.1, 0, NaN, Infinity, .2]) advanceDive(miss, dt);
assert.equal(miss.z, 0);
miss.started = true;
for (let i = 0; i < 200; i++) assert.equal(advanceDive(miss, .1), null);
assert.ok(Math.abs(alignment(miss).distance - 7) < .001 && miss.speed < .001);
assert.equal(miss.stage, 0);
aimDive(miss, true);
miss.paused = true;
const hold = { ...miss };
advanceDive(miss, .2);
assert.deepEqual(miss, hold);
steerDive(miss, 1, 0);
assert.ok(!miss.paused && !miss.pilot);
aimDive(miss, false);
for (let i = 0; i < 160; i++) advanceDive(miss, .1);
assert.equal(miss.stage, 1, 'Single point assist should stop before the next unaligned target');
assert.ok(!alignment(miss).inside);

for (const frames of [[1/30], [1/60], [.005, .16, .012, .033, .25]]) {
  const d = createDive();
  aimDive(d, true);
  let last = 0;
  const samples = [];
  for (let i = 0; i < 2000 && d.stage < SAMPLES.length; i++) {
    const knot = advanceDive(d, frames[i % frames.length]);
    const { progress } = alignment(d);
    assert.ok(progress >= last && progress <= 1);
    last = progress;
    if (knot) {
      assert.ok(Math.hypot(d.x-knot.x, d.y-knot.y, d.z-knot.z) <= SAMPLE_RADIUS);
      samples.push(sampleId(knot));
    }
  }
  assert.deepEqual(samples, ids);
  assert.ok(d.playing && d.replay === 0 && !d.pilot);
  for (let i = 0; i < REPLAY_SECONDS*10 + 1; i++) assert.equal(advanceDive(d, .1), null);
  assert.ok(!d.playing && d.replay === 1);
  const frozen = { ...d };
  steerDive(d, 5, -3);
  aimDive(d, true);
  advanceDive(d, .2);
  assert.deepEqual(d, frozen);
}

// A new instance between samples simulates leaving the flight and reloading.
const records = new Map();
const storage = {
  setItem: (k,v) => records.set(k,v), getItem: k => records.get(k) ?? null,
  removeItem: k => records.delete(k),
};
const load = () => new ExpeditionLedger({ storage });
const stage = ledger => resumePoint(id => ledger.state.discoveries.some(r => r.id === id));
const original = SITES.map(s => 'light-' + s.id);
const prev = load();
for (const id of original) prev.discover({ id, name: id, kind: '追光摄影' });
for (const [i, target] of SAMPLES.entries()) {
  const ledger = load();
  const d = createDive(stage(ledger));
  assert.equal(d.stage, i);
  aimDive(d, false);
  let hit;
  for (let j=0; j<100 && !hit; j++) hit = advanceDive(d, .1, true);
  assert.equal(hit, target);
  assert.ok(!d.playing && d.replay === 1);
  const record = { id: sampleId(hit), kind: '星云采样', name: hit.label, context: { wonderId: REMNANT.wonder } };
  assert.equal(ledger.discover(record), true);
  assert.equal(ledger.discover(record), false);
}
const final = load();
assert.equal(stage(final), SAMPLES.length);
assert.ok(original.every(id => final.state.discoveries.some(r => r.id === id)));
assert.equal(createWonderExpedition({ ledger: final }).isDiscovered(REMNANT.wonder), false);
console.log('PASS | M1: steering, braking, sphere entry, assist, variable step, time-lapse, save continuity, scanner separation');
