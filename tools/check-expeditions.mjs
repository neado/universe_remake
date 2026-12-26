import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { Vector3 } from 'three';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';
import { createPass, skyFamily } from '../src/explore/sky-pass.js';
import { resumePass } from '../src/explore/pass-resume.js';
import { expeditions, expeditionLog } from '../src/explore/expedition-log.js';

const storageKey = 'atlas.explore.expeditions.v1';
const storage = new Map();
globalThis.localStorage = {
  getItem: key => storage.has(key) ? storage.get(key) : null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: key => storage.delete(key),
};

const specs = new Map();
for (const system of STAR_SYSTEMS) {
  for (const spec of system.wonders ?? []) specs.set(spec.id, { system, spec });
}
const progressMasks = new Map();
const progress = id => progressMasks.get(id) ?? 0;

function makePass(id, visited = 0) {
  const found = specs.get(id);
  assert.ok(found, `catalog target ${id} exists`);
  const { system, spec } = found;
  const item = {
    spec,
    mesh: {
      position: new Vector3(...spec.pos),
      userData: { skyRadius: spec.radius },
    },
  };
  const pass = createPass(item, system.starPos, visited);
  assert.ok(pass, `${id} has a flyable sky passage`);
  assert.equal(pass.id, id);
  assert.ok(skyFamily(spec));
  assert.ok(Number.isFinite(pass.radius) && pass.radius > 0);
  for (let i = 0; i < 3; i += 1) {
    const point = pass.at(i);
    assert.ok([point.x, point.y, point.z].every(Number.isFinite), `${id} waypoint ${i + 1} is finite`);
    if (i) assert.ok(pass.at(i - 1).distanceTo(point) > 0, `${id} waypoint ${i + 1} is distinct`);
  }
  return pass;
}

assert.equal(expeditions.length, 3, 'three expeditions are defined');
const ids = [];
for (const route of expeditions) {
  assert.equal(route.legs.length, 3, `${route.id} has three legs`);
  for (const [id] of route.legs) {
    ids.push(id);
    assert.ok(specs.has(id), `${route.id} target ${id} belongs to STAR_SYSTEMS`);
    assert.ok(existsSync(resolve('assets/expeditions', `${id}.webp`)), `${id} expedition image exists`);
    assert.ok(statSync(resolve('assets/expeditions', `${id}.webp`)).size > 0, `${id} expedition image is nonempty`);
    makePass(id);
  }
}
assert.equal(new Set(ids).size, 9, 'the routes contain nine distinct targets');

const [horizon, aurora, sunward] = expeditions;
let log = expeditionLog(progress);
log.depart(horizon, 0);
assert.equal(log.read(horizon).step, 0);

// Wrong target, illegal progress, unfinished completion, and duplicate samples
// cannot advance a route. Valid samples record 1, then 3, then complete at 7.
let pass = makePass(horizon.legs[0][0]);
const wrong = makePass(horizon.legs[1][0]);
wrong.seen = 1;
assert.equal(log.sample(horizon, 0, wrong), false, 'wrong target is rejected');
assert.equal(log.sample(horizon, 0, { ...pass, seen: 2 }), false, 'illegal seen value is rejected');
assert.equal(log.sample(horizon, 0, { ...pass, seen: 7, done: false }), false, '7 without done is rejected');

assert.equal(pass.sample(pass.at(0), 0.016), true);
progressMasks.set(pass.id, pass.mask);
assert.equal(log.sample(horizon, 0, pass), true);
assert.equal(log.sample(horizon, 0, pass), false, 'duplicate sample is rejected');
assert.equal(log.read(horizon).seen, 1);
assert.equal(pass.sample(pass.at(1), 0.016), true);
progressMasks.set(pass.id, pass.mask);
assert.equal(log.sample(horizon, 0, pass), true);
assert.equal(log.read(horizon).seen, 3);

// A second route can progress independently. Reconstructing the log models a
// refresh: both route records survive, with the most recently flown route set.
log.depart(aurora, 0);
let auroraPass = makePass(aurora.legs[0][0]);
assert.equal(auroraPass.sample(auroraPass.at(0), 0.016), true);
progressMasks.set(auroraPass.id, auroraPass.mask);
assert.equal(log.sample(aurora, 0, auroraPass), true);
log = expeditionLog(progress);
assert.equal(log.read(horizon).seen, 3, 'horizon keeps its own partial progress');
assert.equal(log.read(aurora).seen, 1, 'aurora progress is separate');
assert.equal(log.recent, aurora, 'recent points to the last route flown');

// Resume horizon at its third waypoint and finish it; then finish the remaining
// two legs using real createPass sampling, persisting each atlas mask.
log.depart(horizon, 0);
pass = makePass(horizon.legs[0][0], progress(horizon.legs[0][0]));
assert.equal(resumePass(pass, 3), pass);
assert.equal(pass.index, 2);
assert.equal(pass.sample(pass.at(2), 0.016), true);
progressMasks.set(pass.id, pass.mask);
assert.equal(pass.seen, 7);
assert.equal(pass.done, true);
assert.equal(log.sample(horizon, 0, pass), true);
assert.deepEqual(log.read(horizon), { step: 1, seen: 0 });
assert.equal(log.sample(horizon, 0, pass), false, 'a completed old leg cannot advance twice');

for (let step = 1; step < horizon.legs.length; step += 1) {
  log.depart(horizon, step);
  pass = makePass(horizon.legs[step][0]);
  for (let point = 0; point < 3; point += 1) {
    assert.equal(pass.sample(pass.at(pass.index), 0.016), true);
    progressMasks.set(pass.id, pass.mask);
    assert.equal(log.sample(horizon, step, pass), true);
  }
  assert.equal(log.read(horizon).step, step + 1);
}
assert.equal(log.read(horizon).step, 3);
assert.equal(log.sample(horizon, 2, pass), false, 'a finished route cannot be advanced again');
log.depart(horizon, 0);
assert.deepEqual(log.read(horizon), { step: 0, seen: 0 }, 'completed route can be flown again from the start');

// Persisted step/seen data is validated against completed and current catalog
// passage masks; malformed or impossible records do not restore progress.
progressMasks.set(aurora.legs[0][0], 7);
progressMasks.set(aurora.legs[1][0], 1);
storage.set(storageKey, JSON.stringify({
  recent: sunward.id,
  routes: {
    [horizon.id]: { step: 99, seen: 3 },
    [aurora.id]: { step: 1, seen: 3 },
    [sunward.id]: { step: 0, seen: 7 },
  },
}));
log = expeditionLog(progress);
assert.equal(log.read(horizon), undefined, 'out-of-range step is discarded');
assert.deepEqual(log.read(aurora), { step: 1, seen: 0 }, 'uncovered saved samples are cleared');
assert.deepEqual(log.read(sunward), { step: 0, seen: 0 }, 'illegal saved seen value is cleared');
assert.equal(log.recent, sunward);
storage.set(storageKey, '{not-json');
assert.equal(expeditionLog(progress).recent, undefined, 'malformed JSON is ignored');

// Storage denial keeps in-memory operations available and reports the failed
// persistence after a write attempt.
globalThis.localStorage = {
  getItem() { throw new Error('storage disabled'); },
  setItem() { throw new Error('storage disabled'); },
};
const volatile = expeditionLog(progress);
volatile.depart(sunward, 0);
assert.deepEqual(volatile.read(sunward), { step: 0, seen: 0 });
assert.equal(volatile.persistent, false, 'disabled storage is reported');

console.log(JSON.stringify({ result: 'PASS', routes: expeditions.length, legs: ids.length, flyable: ids.length, imageAssets: ids.length, scenarios: 'independent continuation, refresh, invalid samples/saves, storage denial, replay' }));
