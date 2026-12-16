import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
import {belt,views,gradient,cameraParallax} from '../../../src/celestial-observers/bh-belt/model.js';

test('one deep-approach target and matching catalog radii, identity and count',async()=>{
  const {targets}=JSON.parse(await readFile('coordination/targets.json','utf8'));
  const rows=targets.filter(row=>row.id===belt.id);
  assert.equal(rows.length,1);
  assert.equal(rows[0].system,'gargantua-bh');
  assert.deepEqual(rows[0].routes,['deep-approach:bh-belt']);
  const target=STAR_SYSTEMS.find(s=>s.id===rows[0].system).wonders.find(w=>w.id===belt.id);
  assert(target.isAsteroidBelt);
  assert.deepEqual(belt,{id:target.id,name:target.name,inner:target.innerR,outer:target.outerR,count:target.count});
});

test('trace-free Newtonian tidal tensor over the entire sample interval',()=>{
  assert.deepEqual(gradient(920),{radial:1,transverse:-.5});
  assert.equal(gradient(680).radial.toFixed(2),'2.48');
  for(let r=680;r<=920;r++){
    const {radial,transverse}=gradient(r);
    assert.equal(radial+2*transverse,0);
    if(r>680)assert(gradient(r-1).radial>radial);
    const step=.01;
    const central=(1/(r-step)**2-1/(r+step)**2)/(2*step);
    assert(Math.abs(central*920**3/2-radial)<2e-9);
  }
  for(const value of [679,921,'743',NaN,null,Infinity])assert.throws(()=>gradient(value),RangeError);
});

test('eight independent optical plates, both endpoints and unique terrain seeds',()=>{
  assert.equal(views.length,8);
  assert.equal(views[0].r,belt.outer);
  assert.equal(views.at(-1).r,belt.inner);
  for (const fn of [v=>v.title,v=>v.rock[3],v=>v.shadow.join(),v=>v.lane.join()]) {
    assert.equal(new Set(views.map(fn)).size,views.length);
  }
  for (const [i,v] of views.entries()) {
    if(i)assert(v.r<views[i-1].r);
    assert([v.r,...v.shadow,...v.lane,...v.rock].every(Number.isFinite));
  }
});

test('parallax recedes by depth, a flyby does not change the model reading',()=>{
  for(const view of views) {
    const rest=cameraParallax(view.r,view.r);
    assert.equal(rest.far,0);
    assert.equal(rest.middle,0);
    assert.equal(rest.near,0);
    assert.equal(rest.depth,1);
    const pass=cameraParallax(view.r,view.r,.82);
    assert(pass.near>pass.middle*3 && pass.middle>pass.far*4 && pass.far>0 && pass.depth>1);
    const low=cameraParallax(view.r,680);
    assert(low.near<=0 && low.depth>=.72);
  }
});
