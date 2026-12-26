import assert from 'node:assert/strict';
import { WIND_ROUTES, windRouteCue } from '../src/scene/earth-wind-route.js';
import { flightFloor } from '../src/scene/earth-watershed.js';

assert.deepEqual(Object.keys(WIND_ROUTES), ['ground', 'gallery']);
assert.equal(WIND_ROUTES.ground.points.length, 3);
assert.equal(WIND_ROUTES.gallery.points.length, 3);
for (const route of Object.values(WIND_ROUTES)) {
  for (const point of route.points) {
    assert.deepEqual(Object.keys(point), ['name', 'x', 'z', 'altitude', 'radius']);
    assert(point.radius > 0);
  }
}

const firstGround = WIND_ROUTES.ground.points[0];
const takeoffToFirst = Math.hypot(firstGround.x, firstGround.z - 7);
assert(takeoffToFirst >= 450 && takeoffToFirst <= 700);
assert.equal(firstGround.x, 0, 'first low route waypoint stays due north');
assert(firstGround.altitude > 6, 'first low waypoint is above the near-ground unlock band');
assert(WIND_ROUTES.ground.points.every(point => point.x === 0));
for (let north = 520; north <= 2300; north += 50) {
  assert(flightFloor(0, north) < 20, `low route leaves the valley at north=${north}`);
}

const gallery = WIND_ROUTES.gallery.points;
assert(gallery[0].x > 0 && gallery[1].x > gallery[0].x && gallery[2].x > gallery[1].x,
  'gallery route visibly turns east toward the pass');
assert(gallery.at(-1).x > 3000, 'gallery route reaches the eastern mountain pass');
for (const point of gallery) {
  const floor = flightFloor(point.x, 7 - point.z);
  assert(point.altitude >= floor + 100,
    `${point.name} needs >=100 m terrain clearance, got ${point.altitude - floor}`);
}
assert(flightFloor(3600, 1000) < flightFloor(3400, 1000));
assert(flightFloor(3600, 1000) < flightFloor(3800, 1000), 'pass waypoint is below both shoulders');

const north = windRouteCue('ground', 0, { x: 0, z: 7, yaw: 0, height: 0 });
assert.equal(north.bearing, 0);
assert.equal(north.error, 0);
assert.equal(north.arrived, false);
const east = windRouteCue('gallery', 0, { x: 0, z: 7, yaw: 0, height: 0 });
assert(east.bearing > 0 && east.bearing < 90);
assert(east.error > 0, 'east waypoint is to the right of a north-facing pilot');
const aligned = windRouteCue('gallery', 0, {
  x: 0, z: 7, yaw: -east.bearing * Math.PI / 180, height: 0,
});
assert(Math.abs(aligned.error) < 1e-9);
const wrapped = windRouteCue('gallery', 0, {
  x: 0, z: 7, yaw: 179 * Math.PI / 180, height: 0,
});
assert(wrapped.error >= -180 && wrapped.error < 180);
const west = windRouteCue('ground', 0, { x: 300, z: 7, yaw: 0, height: 0 });
assert(west.error < 0, 'north-facing pilot sees a west waypoint to the left');
const westTarget = windRouteCue('gallery', 0, { x: 600, z: -493, yaw: 0, height: 120 });
assert.equal(westTarget.bearing, 0);

const target = WIND_ROUTES.gallery.points[1];
assert.equal(windRouteCue('gallery', 1, { ...target, height: target.altitude }).arrived, true);
assert.equal(windRouteCue('gallery', 1, { ...target, x: target.x + target.radius + 1, height: target.altitude }).arrived, false);
assert.equal(windRouteCue('gallery', 1, { ...target, height: target.altitude + 26 }).arrived, false,
  'high crossing does not complete a waypoint');
assert.equal(windRouteCue('bad-key', 0, {}), null);
for (const index of [-1, 3, 999]) {
  const cue = windRouteCue('ground', index, { x: 1, z: 8, yaw: 0, height: 0 });
  assert.equal(cue.returning, true);
  assert.equal(cue.point.x, 0);
  assert.equal(cue.point.z, 7);
  assert.equal(cue.point.radius, 10, 'return radius matches earthHelmStatus contact range');
  assert.equal(cue.bearing, 315);
}
const parked = windRouteCue('ground', 3, { x: 0, z: 7, yaw: 0, height: 0, groundHeight: 0, vx: 0, vy: 0, vz: 0 });
assert.equal(parked.arrived, true);
assert.equal(windRouteCue('ground', 3, { x: 0, z: 7, yaw: 0, height: 2.21, groundHeight: 0, vx: 0, vy: 0, vz: 0 }).arrived, false,
  'return arrival rejects a height above earthHelmStatus contact tolerance');

console.log(JSON.stringify({
  status: 'PASS',
  routes: Object.fromEntries(Object.entries(WIND_ROUTES).map(([key, route]) => [key, route.points.map(point => ({
    name: point.name, x: point.x, z: point.z, north: 7 - point.z, altitude: point.altitude,
    floor: Math.round(flightFloor(point.x, 7 - point.z)), radius: point.radius,
  }))])),
  checks: ['route-shapes', 'northbound-low-valley', 'eastbound-mountain-pass', 'terrain-clearance',
    'compass-bearing', 'signed-turn-error', 'height-gated-arrival', 'pad-return-contact-range'],
}));





