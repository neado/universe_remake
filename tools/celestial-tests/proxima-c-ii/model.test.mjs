import test from 'node:test';
import assert from 'node:assert/strict';
import { PROFILE, VIEWS, ROUTE, createObserverState, isNotusRoute, stepState, viewById } from '../../../src/celestial-observers/proxima-c-ii/model.mjs';

test('only the exact fictional Notus route is accepted', () => {
  assert.ok(isNotusRoute(ROUTE));
  for (const id of ['proxima-c-ii', 'atlas-orbit:proxima-c-i', 'atlas-orbit:proxima-c', 'atlas-orbit:proxima-c-II', null]) assert.equal(isNotusRoute(id), false);
  assert.equal(PROFILE.classification, 'fictional');
  assert.match(PROFILE.truth, /游戏虚构.*尚未确认/);
  assert.match(PROFILE.approach, /未按实际尺度/);
});
test('five distinct modes initialize without shared mutable state', () => {
  for (const view of VIEWS) {
    assert.equal(viewById(view.id), view);
    assert.equal(createObserverState(view.id).id, view.id);
    assert.equal(view.parameters.length, 8);
    assert.ok(Object.isFrozen(view.parameters));
  }
  assert.equal(new Set(VIEWS.map((v) => JSON.stringify(v.parameters))).size, 5);
  assert.throws(() => createObserverState('unknown'), RangeError);
});
test('interactive state clamps and returns calibrated defaults', () => {
  const start = createObserverState();
  const panned = stepState(start, { type: 'pan', x: 7, y: -4 });
  assert.deepEqual([panned.longitude,panned.latitude], [1.3,-.75]);
  assert.equal(start.longitude, 0);
  assert.equal(stepState(panned, { type: 'pan', x: .2, y: -.4 }), panned);
  assert.equal(stepState(panned, { type: 'pan', x: .2, y: 0 }), panned);
  assert.deepEqual(stepState(panned, { type: 'pan', x: .2, y: .25 }),
    { ...panned, latitude: -.5 });
  assert.deepEqual(stepState(panned, { type: 'pan', x: -.3, y: -.4 }),
    { ...panned, longitude: 1 });
  assert.equal(stepState(panned, { type: 'pan', x: Infinity, y: 3 }), panned);
  assert.equal(stepState(panned, { type: 'gain', value: 0 }).exposure, .6);
  assert.equal(stepState(panned, { type: 'gain', value: 4 }).exposure, 2.4);
  assert.equal(stepState(panned, { type: 'gain', value: NaN }), panned);
  const eclipse = stepState(stepState(panned, { type: 'guides' }), { type: 'view', id: 'eclipse' });
  assert.deepEqual(eclipse, { ...createObserverState('eclipse'), guides: false });
  assert.deepEqual(stepState(eclipse, { type: 'reset' }), createObserverState('eclipse'));
});

test('signed ring angle and foreground traverse are bounded, stateful, and reversible',()=>{
  const base=createObserverState('plane');
  assert.equal(base.ringDeg,1.2);
  assert.equal(stepState(base,{type:'plane',value:0}).ringDeg,0);
  assert.equal(stepState(base,{type:'plane',value:-100}).ringDeg,-18);
  assert.equal(stepState(base,{type:'plane',value:90}).ringDeg,18);
  assert.equal(stepState(base,{type:'transit',value:0}),base);
  const transit=createObserverState('eclipse');
  assert.equal(stepState(transit,{type:'transit',value:-3}).transit,0);
  assert.equal(stepState(transit,{type:'transit',value:3}).transit,1);
  assert.equal(stepState(transit,{type:'plane',value:-3}),transit);
  assert.deepEqual(stepState(stepState(transit,{type:'transit',value:0}),{type:'reset'}),transit);
});
