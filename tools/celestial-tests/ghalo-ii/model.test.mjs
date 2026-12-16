import test from 'node:test';
import assert from 'node:assert/strict';
import { camera, makeLattice, MOTION_BUDGET, PROFILE, ROUTE, PIXEL_BUDGET, VIEWS, isHorizonIiRoute, createState, reduce, viewport, lookupView } from '../../../src/celestial-observers/ghalo-ii/model.mjs';
import { mountGhaloIiObserver } from '../../../src/celestial-observers/ghalo-ii/observer.mjs';

test('only the exact fixed Horizon II route dispatches, no neighbor hijack', () => {
  assert.equal(ROUTE,'atlas-orbit:ghalo-ii');
  assert.equal(isHorizonIiRoute(ROUTE),true);
  for(const route of ['atlas-orbit:ghalo-i','atlas-orbit:gargantua-halo','atlas-orbit:GHALO-II','ghalo-ii',null]){
    assert.equal(isHorizonIiRoute(route),false);
    assert.throws(()=>mountGhaloIiObserver(null,{route}),RangeError);
  }
  assert.throws(()=>mountGhaloIiObserver(null,{route:ROUTE}),TypeError);
  assert.equal(PROFILE.parentId,'gargantua-halo');
  assert.match(PROFILE.boundary,/虚构.*不是望远镜实拍/);
});
test('mode and state contract keeps identities, clamps and resets consistently',()=>{
  const s=createState();
  assert.throws(()=>createState('unknown'),RangeError);
  assert.equal(VIEWS.length,5);
  assert.equal(new Set(VIEWS.map(x=>x.id)).size,5);
  assert.equal(lookupView('rings').coords.length,12);
  assert.equal(reduce(s,{type:'view',id:'invalid'}),s);
  assert.equal(reduce(s,{type:'view',id:'alignment'}),s);
  assert.equal(reduce(s,{type:'pan',dx:NaN,dy:1}),s);
  const stop=reduce(s,{type:'pan',dx:3,dy:-3});
  assert.deepEqual([stop.yaw,stop.pitch],[1.25,-.72]);
  assert.equal(reduce(stop,{type:'pan',dx:.3,dy:-.2}),stop);
  assert.equal(reduce(stop,{type:'pan',dx:0,dy:.1}).pitch,-.62);
  assert.equal(reduce(stop,{type:'gain',value:4}).gain,2.4);
  assert.equal(reduce(stop,{type:'gain',value:0}).gain,.6);
  assert.equal(reduce(stop,{type:'gain',value:Infinity}),stop);
  const v=reduce(reduce(stop,{type:'lens'}),{type:'view',id:'lensing'});
  assert.deepEqual([v.yaw,v.pitch,v.lensing],[0,0,false]);
  assert.deepEqual(reduce(v,{type:'reset'}),createState('lensing'));
  assert.ok(Object.isFrozen(VIEWS[0].coords));
});
test('canvas buffer stays under pixel budget without forcing oversampling',()=>{
  assert.deepEqual(viewport(410,350,1),[410,350]);
  assert.equal(viewport(0,350,1),null);
  assert.equal(viewport(410,350,0),null);
  for(const spec of [[3840,2160,2],[3000,4200,3],[830,540,2],[3840,900,2],[1080,400,1]]){
    const [w,h]=viewport(...spec);
    assert.ok(w*h<=PIXEL_BUDGET);
    assert.ok(w<=1440&&h<=1050);
    assert.ok(Math.abs(w/h-spec[0]/spec[1])<.04);
  }
});

test('camera eases, stays finite and keeps the authored frame at rest',()=>{
  for(const v of VIEWS){
    for(const p of [-1,0,NaN,Infinity]) assert.equal(camera(v.id,p),v.coords);
    assert.deepEqual(camera(v.id,2),camera(v.id,1));
    const at=camera(v.id,.5);
    assert.ok(at.every(Number.isFinite));
    for(let i=0;i<at.length;i++)assert.ok(Math.abs(at[i]-(v.coords[i]+camera(v.id,1)[i])*.5)<1e-12);
  }
  assert.throws(()=>camera('unknown',.5),RangeError);
  const [x,y]=viewport(1280,825,1,true);
  assert.ok(x*y<=MOTION_BUDGET && x*y>300000);
});
test('filtered noise lattice is deterministic and wraps Z into adjacent RG slices',()=>{
  const data=makeLattice();
  assert.deepEqual(data,makeLattice());
  assert.equal(data.length,256*256*4);
  for(let i=0;i<65536;i++){
    const next=(((i>>8)+17)&255)*256+(((i&255)+37)&255);
    assert.equal(data[4*i+1],data[4*next]);
  }
});
