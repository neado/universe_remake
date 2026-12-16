import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { identity, observerId, routes } from '../../../src/celestial-observers/carc-i/index.mjs';
import { views, shadowRatio, angles, basis, radians, wrap } from '../../../src/celestial-observers/carc-i/model.mjs';
import { makeTerrain } from '../../../src/celestial-observers/carc-i/terrain.mjs';
import { createDestinations, searchDestinations } from '../../../src/atlas-destinations.js';

test('one queue route, one physical satellite, correct host, no Keel Ice collision',async()=>{
  const list=JSON.parse(await readFile('coordination/targets.json','utf8')).targets;
  const tasks=list.filter(t=>t.id===observerId);
  assert.equal(tasks.length,1);
  assert.deepEqual(tasks[0].routes,routes);
  assert.equal(tasks[0].system,identity.systemId);
  const atlas=createDestinations();
  const matches=atlas.filter(x=>x.moonId===observerId);
  assert.equal(matches.length,1);
  for(const [k,v] of Object.entries(identity)) assert.equal(matches[0][k],v);
  assert.equal(searchDestinations(atlas,'carc-i')[0].key,identity.key);
});
test('unit sun vectors, orthonormal disk bases, distinct orientations',()=>{
  assert.equal(views.length,8);
  assert.equal(new Set(views.map(v=>v.lon+','+v.lat)).size,8);
  for(const view of views){
    const l=angles(view);
    assert.ok(Math.abs(Math.hypot(...l)-1)<1e-12);
    assert.ok(Math.abs(l[2]-Math.sin(view.alt*radians))<1e-12);
    const m=basis(view.lon,view.lat);
    for(let c=0;c<3;c++)for(let d=0;d<3;d++){
      const dot=m.slice(c*3,c*3+3).reduce((sum,x,i)=>sum+x*m[d*3+i],0);
      assert.ok(Math.abs(dot-Number(c===d))<1e-12);
    }
  }
  assert.equal(wrap(-181),179);
  assert.equal(wrap(180),-180);
});
test('reference-plane night, grazing, mid-angle, zenith',()=>{
  for(const x of [0,-1,91,NaN]) assert.equal(shadowRatio(x),null);
  assert.ok(shadowRatio(1)>50);
  assert.ok(Math.abs(shadowRatio(45)-1)<1e-9);
  assert.equal(shadowRatio(90),0);
  for(let i=2;i<=90;i++) assert.ok(shadowRatio(i)<shadowRatio(i-1));
});
test('seeded compact relief texture repeats and contains relief',()=>{
  const a=makeTerrain(256),b=makeTerrain(256);
  assert.deepEqual(a.pixels,b.pixels);
  const heights=a.pixels.filter((_,i)=>i%4===0);
  assert.ok(Math.max(...heights)-Math.min(...heights)>85);
});
