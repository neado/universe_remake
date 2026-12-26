import assert from 'node:assert/strict';
import { planCourtyardWalk } from '../src/courtyard-guide.js';

const anchor = { x: 8.2, z: -29.7 };
const obstacles = [
  { x: 0, z: 7, r: 1.55, yMin: 0, yMax: 4, kind: 'ship' },
  { x: 1.8, z: -18.8, r: 0.95, yMin: 0, yMax: 3, kind: 'core' },
];
const R = 0.44;
function assertSafeRoute(start, points, blocked = obstacles, building = anchor) {
  assert(points?.length, 'expected a nonempty route');
  let from = start;
  for (const to of points) {
    const count = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.04));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const x = from.x + (to.x - from.x) * t, z = from.z + (to.z - from.z) * t;
      for (const obstacle of blocked) {
        const d = Math.hypot(x - obstacle.x, z - obstacle.z);
        assert(d >= obstacle.r + R + 0.015 || (i === 0 && from === start),
          `route enters ${obstacle.kind} at ${x.toFixed(2)},${z.toFixed(2)}`);
      }
      if (building) {
        const value = ((x - building.x) / 14.6) ** 4
          + ((z - building.z) / 6.76) ** 4;
        assert(value >= 1 - 1e-5, `route enters glass shell at ${x.toFixed(2)},${z.toFixed(2)}`);
      }
    }
    from = to;
  }
}

const direct = planCourtyardWalk({ x: -25, z: 2 }, { x: -22, z: 4 }, obstacles, anchor);
assert.equal(direct.length, 1, 'clear straight walk emits only the destination');
assert.deepEqual(direct[0], { x: -22, z: 4 });

const shipDetour = planCourtyardWalk({ x: 0, z: 0 }, { x: 0, z: 13 }, obstacles, anchor);
assert(shipDetour && shipDetour.length >= 2, 'detours around the ship hull');
assert.deepEqual(shipDetour.at(-1), { x: 0, z: 13 });
assertSafeRoute({ x: 0, z: 0 }, shipDetour);

const buildingDetour = planCourtyardWalk({ x: 8.2, z: -18 }, { x: 8.2, z: -42 }, [], anchor);
assert(buildingDetour && buildingDetour.length >= 2, 'routes around the superelliptic building');
assertSafeRoute({ x: 8.2, z: -18 }, buildingDetour, [], anchor);

const stages = [
  [{ x: 0, z: 0 }, { x: -5.3, z: -11.8 }],
  [{ x: -5.3, z: -11.8 }, { x: 6.6, z: -13 }],
  [{ x: 6.6, z: -13 }, { x: 1.8, z: -16.5 }],
  [{ x: 1.8, z: -16.5 }, { x: 0, z: 3.85 }],
];
for (const [start, target] of stages) {
  const path = planCourtyardWalk(start, target, obstacles, anchor);
  assert(path, `typical courtyard segment should be reachable ${JSON.stringify(target)}`);
  assertSafeRoute(start, path);
}

const dockFallback = planCourtyardWalk({ x: -5, z: 0 }, { x: 0, z: 7 }, obstacles, anchor);
assert(dockFallback && Math.hypot(dockFallback.at(-1).x, dockFallback.at(-1).z - 7) > 0.4,
  'blocked close targets select a nearby safe docking point');
assertSafeRoute({ x: -5, z: 0 }, dockFallback);

const edgeStart = { x: 0, z: 7 + 1.55 + R };
const edgeRoute = planCourtyardWalk(edgeStart, { x: 0, z: 13 }, obstacles, anchor);
assert(edgeRoute, 'a player starting exactly at resolved collision radius can walk away');
assertSafeRoute(edgeStart, edgeRoute);

assert.equal(planCourtyardWalk({ x: 0, z: 0 }, { x: 0, z: 0 }, [], null)?.length, 1);
assert.equal(planCourtyardWalk(null, { x: 1, z: 2 }), null, 'invalid coordinates fail closed');
console.log(JSON.stringify({ status: 'PASS', checks: 12, typicalStages: stages.length,
  directWaypoints: direct.length, shipDetourWaypoints: shipDetour.length,
  buildingDetourWaypoints: buildingDetour.length, fallbackEndpoint: dockFallback.at(-1) }));
