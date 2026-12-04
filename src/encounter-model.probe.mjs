import assert from 'node:assert/strict';
import { EncounterModel } from './encounter-model.js';

const ray = {
  arena: 'surface',
  origin: { x: 0, y: 0, z: 0 },
  direction: { x: 0, y: 0, z: -2 },
  range: 30,
};

function modelWith(targets) {
  return new EncounterModel('probe-seed', targets.map(target => ({ arena: 'surface', ...target })));
}

const hitModel = modelWith([{ id: 'target-a', x: 0, y: 0, z: -10, radius: 1, health: 100, reward: 5 }]);
const firstHit = hitModel.fire({ ...ray, damage: 30 });
assert.equal(firstHit.hit, true);
assert.equal(firstHit.reason, 'hit');
assert.equal(firstHit.damage, 30);
assert.equal(firstHit.healthRemaining, 70);
assert.equal(typeof firstHit.healthRemaining, 'number');
assert.equal(firstHit.destroyed, false);
assert.equal(firstHit.reward, 0);

const cooldownHit = hitModel.fire({ ...ray, damage: 30 });
assert.equal(cooldownHit.hit, false);
assert.equal(cooldownHit.reason, 'cooldown');
assert.equal('healthRemaining' in cooldownHit, false);
assert.ok(cooldownHit.cooldown > 0);

hitModel.update(0.2);
const afterCooldown = hitModel.fire({ ...ray, damage: 30 });
assert.equal(afterCooldown.hit, true);
assert.equal(afterCooldown.healthRemaining, 40);

const lethalModel = modelWith([{ id: 'target-lethal', x: 0, y: 0, z: -10, radius: 1, health: 25, reward: 42 }]);
const lethalHit = lethalModel.fire({ ...ray, damage: 34 });
assert.equal(lethalHit.hit, true);
assert.equal(lethalHit.damage, 25);
assert.equal(lethalHit.healthRemaining, 0);
assert.equal(lethalHit.destroyed, true);
assert.equal(lethalHit.reward, 42);
assert.equal(lethalModel.snapshot('surface').kills, 1);
assert.equal(lethalModel.snapshot('surface').earned, 42);

const missModel = modelWith([{ id: 'off-ray', x: 10, y: 0, z: -10, radius: 1, health: 70 }]);
const miss = missModel.fire({ ...ray, damage: 20 });
assert.equal(miss.hit, false);
assert.equal(miss.reason, 'empty');
assert.equal(miss.enemyId, null);
assert.equal('healthRemaining' in miss, false);

const nearestModel = modelWith([
  { id: 'far-first', x: 0, y: 0, z: -20, radius: 1, health: 100 },
  { id: 'near-second', x: 0, y: 0, z: -8, radius: 1, health: 100 },
]);
const nearestHit = nearestModel.fire({ ...ray, damage: 10 });
assert.equal(nearestHit.enemyId, 'near-second');

const invalidModel = modelWith([{ id: 'target-invalid', x: 0, y: 0, z: -10, radius: 1, health: 100 }]);
for (const invalidInput of [
  null,
  {},
  { ...ray, arena: 'unknown', damage: 10 },
  { ...ray, origin: { x: NaN, y: 0, z: 0 }, damage: 10 },
  { ...ray, direction: { x: 0, y: 0, z: 0 }, damage: 10 },
  { ...ray, range: 0, damage: 10 },
  { ...ray, damage: 0 },
]) {
  const invalid = invalidModel.fire(invalidInput);
  assert.equal(invalid.hit, false);
  assert.equal(invalid.reason, 'invalid-ray');
  assert.equal('healthRemaining' in invalid, false);
}

console.log(JSON.stringify({
  status: 'PASS',
  assertions: 46,
  checks: [
    'successful hit health decrement',
    'cooldown rejection and update(dt) recovery',
    'lethal hit, healthRemaining zero, and reward accounting',
    'miss result does not fabricate target health',
    'deterministic nearest-target selection',
    'invalid and null inputs return invalid-ray',
  ],
}, null, 2));
