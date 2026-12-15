import assert from 'node:assert/strict';
import { FlightController } from './flight-controller.js';
import { stickAxes } from './translation-stick.js';

const dt = 1 / 120;
const tolerance = 0.35;

assert.deepEqual(stickAxes(2, 2, 40), [0, 0]);
const [smallX, smallY] = stickAxes(12, 0, 40);
assert.ok(smallX > 0 && smallX < 0.3 && smallY === 0);
const [left, down] = stickAxes(-90, 90, 40);
assert.ok(left < 0 && left === down && Math.abs(Math.hypot(left, down) - 1) < 1e-6);
const [straightX, straightY] = stickAxes(2, -42, 40);
assert.ok(straightX === 0 && straightY === 1);

function runFlight(axes, clearance, seconds = 4, setup = {}) {
  const controller = new FlightController();
  controller.setImpulseLevel(setup.impulseLevel ?? 3);
  const state = {
    position: { x: 0, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    yaw: setup.yaw ?? 0,
    pitch: setup.pitch ?? 0,
    roll: setup.roll ?? 0,
  };
  let result;
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i += 1) {
    result = controller.step(dt, state, axes, { homeportWallDist: clearance });
  }
  return { controller, state, result };
}

function assertNear(actual, expected, message) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: ${actual} vs ${expected}`);
}

// At close range retain the previous min(maxSpeed, 9) lateral behavior.
for (const clearance of [1, 18, 30]) {
  const { state, result } = runFlight({ right: 1 }, clearance, 4, { impulseLevel: 0 });
  assert.ok(state.velocity.x > 0, `right input should move right at clearance ${clearance}`);
  assert.ok(Math.abs(state.velocity.z) < 0.01, 'right translation should not gain forward speed');
  const legacyNearCap = Math.min(result.maxSpeed, Math.max(9, 9.5 * Math.sqrt(result.adaptiveScale)));
  assert.ok(state.velocity.x + tolerance >= legacyNearCap, `near lateral sensitivity is not reduced at ${clearance}`);
}

// Independent right/up caps remain useful through orbital and interplanetary distances.
for (const clearance of [120, 600, 1800]) {
  const right = runFlight({ right: 1 }, clearance, 4, { impulseLevel: 0 });
  const up = runFlight({ up: 1 }, clearance, 4, { impulseLevel: 0 });
  const cap = Math.max(9.5 * Math.sqrt(right.result.adaptiveScale), right.result.maxSpeed * 0.83);
  assertNear(right.state.velocity.x, cap, `right cap at ${clearance}`);
  assertNear(up.state.velocity.y, cap, `up cap at ${clearance}`);
}

// Diagonal and fractional joystick axes preserve direction and share one circular cap.
const farCap = runFlight({ right: 1 }, 1800, 4, { impulseLevel: 0 }).state.velocity.x;
const diagonal = runFlight({ right: 1, up: 1 }, 1800, 4, { impulseLevel: 0 }).state.velocity;
assertNear(Math.hypot(diagonal.x, diagonal.y), farCap, 'diagonal combined lateral cap');
assertNear(diagonal.x, diagonal.y, 'diagonal axis balance');
const stick = runFlight({ right: -0.5, up: 0.25 }, 1800, 4, { impulseLevel: 0 }).state.velocity;
assert.ok(stick.x < 0 && stick.y > 0, 'fractional joystick signs and axes');
assert.ok(Math.hypot(stick.x, stick.y) < farCap, 'fractional joystick magnitude remains analog');

// S first damps forward velocity; after settling it permits separate low-speed reverse.
const reversing = runFlight({ forward: -1 }, 600, 4, { impulseLevel: 3 });
assert.ok(reversing.state.velocity.z > 0, 'S from rest commands reverse (positive world Z)');
assertNear(reversing.state.velocity.z, 9.5 * Math.sqrt(reversing.result.adaptiveScale) * 0.45, 'reverse speed unchanged');
const shuttle = runFlight({ right: 1, shuttleMode: true }, 600, 2, { impulseLevel: 0 });
assertNear(shuttle.state.velocity.x, 9, 'shuttle keeps precision thrust');
const movingForward = runFlight({ forward: 1 }, 600, 2, { impulseLevel: 3 });
const controller = movingForward.controller;
const state = movingForward.state;
let firstReverse = null;
for (let i = 0; i < 360; i += 1) {
  controller.step(dt, state, { forward: -1 }, { homeportWallDist: 600 });
  if (firstReverse === null && state.velocity.z > 0) firstReverse = i;
}
assert.ok(firstReverse !== null && firstReverse > 0, 'S transitions through a braking phase before reverse');

// Fine mode remains slow; braking stops translation; manual roll remains an actual attitude input.
const fine = runFlight({ forward: 1, fine: true }, 600, 3);
assert.ok(Math.abs(fine.state.velocity.z) <= 4.5 + tolerance, 'fine mode retains low-speed cap');
const braking = runFlight({ forward: 1, braking: true }, 600, 3);
assert.ok(Math.hypot(braking.state.velocity.x, braking.state.velocity.y, braking.state.velocity.z) < 0.1, 'braking settles to a stop');
const manualRoll = runFlight({ roll: 1 }, 600, 1);
assert.ok(manualRoll.state.roll > 0.2, 'manual roll input remains effective');

// Coordinated bank is visible, but does not tilt a pure lateral command into world Y.
const bankCheck = runFlight({ yaw: 1, right: 1 }, 600, 1);
assert.ok(Math.abs(bankCheck.controller.coordBank) > 0.01, 'yaw produces visual coordination bank');
assert.ok(Math.abs(bankCheck.state.velocity.y) < 1e-6, 'visual bank does not contaminate lateral translation');

console.log(JSON.stringify({ status: 'PASS', distances: [1, 18, 30, 120, 600, 1800] }));
