import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';
import { createPass, skyFamily } from '../src/explore/sky-pass.js';
import { resumePass } from '../src/explore/pass-resume.js';

const cases = new Map();
for (const system of STAR_SYSTEMS) {
  for (const spec of system.wonders ?? []) {
    const kind = skyFamily(spec);
    if (kind && !cases.has(kind)) cases.set(kind, { system, spec });
  }
}
assert.ok(cases.size >= 8, `expected varied STAR_SYSTEMS geometries; found ${cases.size}`);

function makePass({ system, spec }, visited = 0) {
  const item = {
    spec,
    mesh: {
      position: new Vector3(...(spec.pos ?? system.starPos)),
      userData: { skyRadius: spec.radius },
    },
  };
  return createPass(item, system.starPos, visited);
}

function testResume(kindCase, seen) {
  const pass = makePass(kindCase, seen);
  const center = pass.item.mesh.position;
  const expectedPrevious = pass.at(seen === 1 ? 0 : 1);
  const expectedNext = pass.at(seen === 1 ? 1 : 2);
  const maskBefore = pass.mask;
  const doneBefore = pass.done;

  assert.equal(resumePass(pass, seen), pass, 'resume returns the same pass object');
  assert.equal(pass.seen, seen);
  assert.equal(pass.index, seen === 1 ? 1 : 2);
  assert.deepEqual(pass.startedAt.toArray(), expectedPrevious.toArray());
  assert.ok(pass.aim.distanceTo(expectedNext.sub(expectedPrevious).normalize()) < 1e-12);
  assert.equal(pass.mask, maskBefore, 'mask is not changed');
  assert.equal(pass.done, doneBefore, 'done is not changed');

  // The already sampled location is not sampled again. Assisted navigation
  // follows the actual track until the next point is reached and sampled.
  assert.equal(pass.sample(pass.startedAt, 0.016), false);
  let position = pass.startedAt.clone();
  let reached = false;
  for (let i = 0; i < 5000; i += 1) {
    position = pass.guide(position, 0.16);
    if (position.distanceTo(pass.at(pass.index)) <= pass.radius * 0.17) {
      reached = pass.sample(position, 0.16);
      if (reached) break;
    }
  }
  assert.equal(reached, true, `${kindCase.spec.id} (${kindCase.system.id}) reaches next sample`);
  assert.equal(pass.seen, seen | (1 << (seen === 1 ? 1 : 2)));
  assert.equal(pass.index, 2);
  assert.equal(pass.done, seen === 3);
  assert.equal(pass.mask, maskBefore | (1 << (seen === 1 ? 1 : 2)));
  assert.ok(center instanceof Vector3);
}

// Exercise each catalog geometry with both supported resume positions.
for (const kindCase of cases.values()) {
  testResume(kindCase, 1);
  testResume(kindCase, 3);
}

// Invalid/mismatched progress and a normal fresh flight remain untouched.
const firstCase = cases.values().next().value;
for (const invalid of [null, 0, 2, 4, 7, '1', 1.5, undefined]) {
  const pass = makePass(firstCase, 7);
  const snapshot = { seen: pass.seen, index: pass.index, startedAt: pass.startedAt.clone(), aim: pass.aim.clone(), mask: pass.mask, done: pass.done };
  assert.equal(resumePass(pass, invalid), pass);
  assert.equal(pass.seen, snapshot.seen);
  assert.equal(pass.index, snapshot.index);
  assert.deepEqual(pass.startedAt.toArray(), snapshot.startedAt.toArray());
  assert.deepEqual(pass.aim.toArray(), snapshot.aim.toArray());
  assert.equal(pass.mask, snapshot.mask);
  assert.equal(pass.done, snapshot.done);
}
const incomplete = makePass(firstCase, 1);
assert.equal(resumePass(incomplete, 3), incomplete);
assert.equal(incomplete.index, 0);
assert.equal(incomplete.seen, 0);
const ordinary = makePass(firstCase, 0);
assert.equal(resumePass(ordinary, 0), ordinary);
assert.equal(ordinary.index, 0);
assert.equal(ordinary.seen, 0);

// The pass points are world coordinates: after resumption, the prior sampled
// location stays exact while the next target follows the moved body.
const movingCase = firstCase;
const moving = makePass(movingCase, 3);
resumePass(moving, 3);
const exactPrior = moving.startedAt.clone();
const targetBeforeMove = moving.at(2);
const shift = new Vector3(moving.radius * 1.4, -moving.radius * 0.35, moving.radius * 0.8);
moving.item.mesh.position.add(shift);
assert.deepEqual(moving.startedAt.toArray(), exactPrior.toArray());
assert.ok(moving.at(2).distanceTo(targetBeforeMove.clone().add(shift)) < 1e-9);
let movedPosition = exactPrior.clone();
let movedReached = false;
for (let i = 0; i < 5000; i += 1) {
  movedPosition = moving.guide(movedPosition, 0.16);
  if (movedPosition.distanceTo(moving.at(2)) <= moving.radius * 0.17) {
    movedReached = moving.sample(movedPosition, 0.16);
    if (movedReached) break;
  }
}
assert.equal(movedReached, true, 'guided flight reaches the next point after center movement');

console.log(JSON.stringify({
  result: 'PASS',
  geometryKinds: cases.size,
  resumeScenarios: cases.size * 2,
  invalidAndOrdinary: 'PASS',
  movingCenter: 'PASS',
}));
