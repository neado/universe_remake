import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {STAR_SYSTEMS} from '../src/explore/explore-systems-catalog.js';
import {ID,ROUTE,SYSTEM,VIEWS,MODES,MARK,OUTER,density,pose,reading,light,exact} from '../src/celestial-observers/dys-gas/model.js';
import {buildHeliosSpokes} from '../src/celestial-observers/dys-gas/globe.js';
const sys=STAR_SYSTEMS.find(s=>s.id===SYSTEM), spec=sys.wonders.find(w=>w.id===ID);
const center=new T.Vector3(...spec.pos),q=new T.Quaternion().setFromEuler(new T.Euler(...spec.ringTilt));
test('only the fixed ring planet, never its named moon',()=>{
 assert.deepEqual(STAR_SYSTEMS.flatMap(s=>s.wonders.filter(w=>exact(s.id,w)).map(w=>w.id)),[ID]);
 assert.ok(exact(SYSTEM,{...spec,route:ROUTE}));
 for(const field of [{procedural:true},{route:'atlas-orbit:dys-gas'},{isStation:true},{isStarAnchor:true},{ring:false},{parentId:'dys-gas'}])assert.ok(!exact(SYSTEM,{...spec,...field}));
 assert.ok(!exact('cygnus-binary',spec));
});
test('measure the lamp-eye angle at the fixed patch, not at the globe centre',()=>{
 for(const aspect of [.48,1,1.5,2.5]){
  const pic=pose(T,center,spec,VIEWS.trace[0],aspect);
  const ray=pic.camWorld.clone().sub(center).applyQuaternion(q.clone().invert()).sub(new T.Vector3(MARK*spec.radius,0,0)).normalize();
  assert.ok(Math.abs(Math.asin(ray.z)*180/Math.PI-18)<1e-6);
  for(const [key,[deg]] of Object.entries(MODES)){
   const lamp=new T.Vector3(...light(key));
   assert.ok(Math.abs(Math.asin(lamp.z)*180/Math.PI-7)<1e-6);
   assert.ok(Math.abs(ray.angleTo(lamp)*180/Math.PI-deg)<1e-6);
   assert.ok(reading(key,true,'trace').includes(deg+'°'));assert.notEqual(reading(key,true,'trace'),reading(key,false,'trace'));
  }
 }
});
test('all camera and ship samples clear the equatorial disk and oblate globe',()=>{
 for(const aspect of [.48,1.5,2.5])for(let i=0;i<=500;i++){
  const poseNow=pose(T,center,spec,i/500,aspect);
  assert.ok(Math.abs(poseNow.fwdWorld.dot(poseNow.camUpWorld))<1e-7);
  for(const point of [poseNow.camWorld,poseNow.shipWorld]){
   const v=point.clone().sub(center).applyQuaternion(q.clone().invert()).divideScalar(spec.radius);
   assert.ok(v.length()>1.35 && (Math.hypot(v.x,v.y)>OUTER || Math.abs(v.z)>.1));
  }
 }
});
test('one shared radial profile, dust is independent of phase, exit restores live illumination',()=>{
 const out=buildHeliosSpokes(T,spec,new T.Vector3(...sys.starPos));
 const api=out.group.userData.heliosSpokes,ring=out.ring.material.uniforms,globe=out.body.material.uniforms;
 assert.equal(globe.uRingTau,ring.uRingTau);assert.equal(globe.uSpokePhase,ring.uSpokePhase);
 assert.equal(density(1.635),0);assert.equal(density(1.96),0);assert.ok(density(MARK)>.23);
 assert.equal(ring.uSpokePhase.value,-1);
 api.setMode('near');assert.equal(ring.uSpokePhase.value,20);
 api.setDust(false);assert.equal(ring.uSpokeDust.value,0);assert.equal(ring.uSpokePhase.value,20);
 assert.equal(api.setMode('constructor'),false);assert.equal(api.mode,'near');
 api.setMode('far');assert.equal(ring.uSpokePhase.value,151);assert.equal(ring.uSpokeDust.value,0);
 api.reset();assert.equal(ring.uSpokePhase.value,-1);assert.equal(ring.uSpokeDust.value,1);
 out.update(45,new T.Vector3(1,0,0));assert.ok(ring.uPrimary.value.clone().applyQuaternion(q).distanceTo(new T.Vector3(1,0,0))<1e-6);
 for(const item of out.disposables)item.dispose();
});
