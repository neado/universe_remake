import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { STAR_SYSTEMS_CATALOG } from '../../../src/data/star-systems-catalog.js';
import { target, stops, measure, mountObserver } from '../../../src/celestial-observers/card-ii/index.js';
import { geometry, dot, pick, depthAt, transmission } from '../../../src/celestial-observers/card-ii/model.js';

test('one exact catalogue satellite and one registered route, never Argos I or III',()=>{
  const moon = STAR_SYSTEMS_CATALOG.find(s=>s.id==='carina').planets.find(p=>p.id==='carina-d').moons.find(m=>m.id===target.id);
  assert.equal(target.id,'card-ii');
  assert.deepEqual(moon,{id:'card-ii',name:'Argos II',color:target.color,radius:target.displayRadius,phase:target.catalogPhase});
  const q=JSON.parse(readFileSync(new URL('../../../coordination/targets.json',import.meta.url)));
  const tasks=q.targets.filter(t=>t.id===target.id);
  assert.equal(tasks.length,1);assert.equal(tasks[0].system,target.systemId);
  assert.deepEqual(tasks[0].routes,[target.route]);assert.equal(target.provenance,'fictional');
  for(const id of ['card-i','card-iii',null])
    assert.throws(()=>mountObserver(null,{id,route:target.route}),RangeError);
  assert.throws(()=>mountObserver(null,{id:target.id,route:'atlas-orbit:card-i'}),RangeError);
  assert.throws(()=>mountObserver(null,{id:target.id,route:target.route}),TypeError);
});
test('opening, depth and independent optical-path inverse',()=>{
  assert.equal(depthAt(-2),0); assert.equal(depthAt(1),0);assert.equal(depthAt(.37),0);
  assert(depthAt(0)>1);assert(depthAt(.134)<depthAt(.105));
  assert.equal(transmission(0,5),1);
  for(const a of [0,91,NaN,Infinity]) assert.throws(()=>transmission(1,a),RangeError);
  for(const tau of [-1,NaN,Infinity]) assert.throws(()=>transmission(tau,10),RangeError);
  for(const tau of [.001,.1,.5,2]) {
    let prev=0;
    for(const B of [5,10,17,45,80,90]) {
      const T=transmission(tau,B);
      assert(T>prev && T<=1);
      assert(Math.abs(-Math.log(T)*Math.sin(B*Math.PI/180)-tau)<1e-12);
      prev=T;
    }
  }
});
test('normalised projection with no depth drift along the ray',()=>{
  assert.equal(stops.length,8);assert.equal(new Set(stops.map(x=>x.title)).size,8);
  for(const s of stops){
    const {light,axis}=geometry(s);
    assert(Math.abs(dot(light,light)-1)<1e-12);
    assert(Math.abs(dot(axis,axis)-1)<1e-12);assert(Math.abs(dot(light,axis))<1e-12);
    for(let i=-9;i<=9;i++)for(let j=-9;j<=9;j++){
      if(i*i+j*j>=100)continue;
      const m=measure(s,[i/10,j/10]);
      assert(m.tau>=0 && m.tau<=2);assert(m.T>=0 && m.T<=1);
      assert(m.flux>=0 && m.flux<=m.T+1e-12);
    }
  }
  assert.equal(measure(stops[4]).flux,0);assert(measure(stops[4]).T>.8);
  assert.equal(measure(stops[3]).T,1);assert.equal(measure(stops[7]).T,1);
  assert(measure(stops[0]).T<.15);
});
test('orthographic picking on multiple viewports, off-disk rejection',()=>{
  for(const scene of stops) for(const [w,h] of [[1066,738],[412,378],[290,442]]){
    const r=scene.radius*Math.min(w,h);
    const left=w*scene.centre[0]+r*scene.point[0], top=h*(1-scene.centre[1])-r*scene.point[1];
    assert(left>0 && left<w && top>0 && top<h);
    const p=pick(scene,w,h,left,top);
    assert(p.every((v,i)=>Math.abs(v-scene.point[i])<1e-12));
    assert.equal(pick(scene,w,h,w*scene.centre[0]+1.1*r,top),null);
  }
});
