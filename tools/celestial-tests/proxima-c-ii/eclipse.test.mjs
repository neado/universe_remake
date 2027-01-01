import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ELEVATION, parentAt, ringTransmission, scan, sightline, transmissionAt,
} from '../../../src/celestial-observers/proxima-c-ii/eclipse.mjs';
import {createObserverState, stepState, viewById} from '../../../src/celestial-observers/proxima-c-ii/model.mjs';

test('the near side dims the aperture, the far side and central gap do not', () => {
  assert.equal(ringTransmission.length, 2048);
  const parent = [0,0,1];
  for (const r of [1.9,2.1,2.5]) {
    const y = r * Math.sin(ELEVATION);
    // Inverse projection of (0, ±r sin B) into the instrument plane.
    const near = transmissionAt(parent,.09*y,-.996*y);
    const far = transmissionAt(parent,-.09*y,.996*y);
    assert.equal(far,1);
    if (r === 2.1) assert.equal(near,1);
    else assert.ok(near < .5);
  }
});

test('the chart samples a resolved aperture and tracks the parent', () => {
  const g = sightline(...viewById('eclipse').parameters.slice(0,3), 0);
  const p = scan(g);
  assert.equal(p.length,101);
  assert.equal(p[0],1);
  assert.ok(p[58] > .1 && p[58] < .25);
  assert.ok(p[70] > 2*p[58]);
  assert.ok(p[99] > .85);
  assert.ok(p.every(v => v >= 0 && v <= 1));
  assert.deepEqual(p, scan(g));
  assert.deepEqual(parentAt(g,.5),[-.70,-.20,.56]);
  const narrow = sightline(.09,.014,.56,1);
  assert.notDeepEqual(scan(narrow),p);
});

test('no-ring control preserves pointing, is isolated to occultation and resets', () => {
  const start = createObserverState();
  assert.equal(stepState(start,{type:'reference'}), start);
  const live = stepState(createObserverState('eclipse'),{type:'transit',value:.46});
  const control = stepState(live,{type:'reference'});
  assert.deepEqual(control,{...live,reference:true});
  assert.deepEqual(stepState(control,{type:'reference'}),live);
  assert.equal(stepState(control,{type:'view',id:'plane'}).reference,false);
  assert.equal(stepState(control,{type:'reset'}).reference,false);
});
