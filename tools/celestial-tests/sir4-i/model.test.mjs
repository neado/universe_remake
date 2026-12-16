import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { camera, light, litFraction, surfacePoint, target, turn, views }
  from '../../../src/celestial-observers/sir4-i/world.mjs';
import { STAR_SYSTEMS_CATALOG } from '../../../src/data/star-systems-catalog.js';

test('one stable identifier and route in both host registry and queue', () => {
  const system = STAR_SYSTEMS_CATALOG.find(s=>s.id===target.systemId);
  const body = system.planets.find(p=>p.id===target.bodyId);
  assert.equal(body.moons.find(m=>m.id===target.id)?.name,'Frostbite');
  const queue = JSON.parse(readFileSync(new URL('../../../coordination/targets.json',import.meta.url)));
  assert.deepEqual(queue.targets.find(t=>t.id===target.id).routes,[target.route]);
});
test('phase is an illuminated projected fraction, not stellar flux', () => {
  assert.equal(litFraction(0),1);
  assert.equal(litFraction(90),.5);
  assert.equal(litFraction(180),0);
  for(let i=1;i<=180;i++) assert.ok(litFraction(i)<litFraction(i-1));
});
test('viewpoints are distinct; projection and light vectors are unit length', () => {
  assert.equal(new Set(views.map(v=>[v.lon,v.lat,v.radius].join())).size,8);
  for(const view of views) {
    const normal=surfacePoint(.25,-.62,view);
    assert.ok(Math.abs(Math.hypot(...normal)-1)<1e-12);
    assert.ok(Math.abs(Math.hypot(...light(view))-1)<1e-12);
    assert.equal(surfacePoint(1,.01,view),null);
  }
});
test('rotations wrap at the dateline and saturate at the poles; presets are immutable', () => {
  const a=camera(0);
  assert.equal(turn(a,360,720).lon,a.lon);
  assert.equal(turn(a,360,720).lat,90);
  assert.equal(turn(a,0,-720).lat,-90);
  a.phase=0;
  assert.notEqual(camera(0).phase,a.phase);
  assert.throws(()=>camera(8),RangeError);
});
