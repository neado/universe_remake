import assert from 'node:assert/strict';
import { BELT, FIELDS, project, transect, triangulate } from '../../../src/celestial-observers/car-belt/model.js';
import { targetId, route } from '../../../src/celestial-observers/car-belt/index.js';
import { STAR_SYSTEMS } from '../../../src/explore/explore-systems-catalog.js';

const target = STAR_SYSTEMS.find(s => s.id === 'carina-pillars').wonders.find(w => w.id === targetId);
assert.deepEqual([route, targetId, target.isAsteroidBelt, target.innerR, target.outerR, target.count],
  ['deep-approach:car-belt','car-belt',true,BELT.inner,BELT.outer,BELT.fragments]);
assert.deepEqual(transect(0),[1380,1425]);
assert.deepEqual(transect(7),[1695,1740]);
assert.equal(new Set(FIELDS.map(f => f.seed)).size, 8);
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-8);
for (const { d } of FIELDS) {
  for (let baseline=4; baseline<=18; baseline++) {
    for (const focal of [240, 840, 1500]) {
      const x = side => project(d,baseline,focal,side);
      near(x(-1),-x(1));
      near(x(0),0);
      near(x(.5),x(1)*.5);
      const m = triangulate(x(-1),x(1),baseline,focal);
      near(m.km,d);
      near(m.degrees,Math.atan2(baseline/2,d)*360/Math.PI);
      near(m.gap,baseline*focal/d);
      assert.ok(m.gap>project(d*2,baseline,focal,-1)*2);
    }
  }
}
for (const bad of [0,-1,NaN,Infinity]) {
  assert.throws(() => project(bad,12,600,-1),RangeError);
  assert.throws(() => triangulate(bad,0,8,600),RangeError);
}
assert.throws(() => project(20,4,80,-2),RangeError);
console.log('PASS: identity, native belt parameters, 360 stereo geometries, degenerate inputs');
const {isBeltEntry} = await import('../../../src/celestial-observers/car-belt/explore.js');
const row = {id:'car-belt',category:'phenomena'};
assert.equal(isBeltEntry('carina-pillars',row),true);
assert.equal(isBeltEntry('carina-pillars',{...row,id:'car-comet'}),false);
assert.equal(isBeltEntry('carina-pillars',{...row,category:'stars'}),false);
assert.equal(isBeltEntry('gargantua-bh',row),false);
