import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { exact, ID, SYSTEM, optics, pose, basis } from '../../../src/celestial-observers/car-desert-far/model.mjs';
import { buildIronBasin } from '../../../src/celestial-observers/car-desert-far/globe.mjs';
import { STAR_SYSTEMS } from '../../../src/explore/explore-systems-catalog.js';
const system=STAR_SYSTEMS.find(s=>s.id===SYSTEM);
const body=system.wonders.find(x=>x.id===ID);
test('exact Explore-only authored natural identity; negatives do not pass',()=>{
 assert.equal(exact(SYSTEM,body),true);
 for(const b of [{...body,id:'car-lava'},{...body,parentId:'parent'},{...body,planetType:'lava'},{...body,procedural:true}, {...body,isComet:true}])assert.equal(exact(SYSTEM,b),false);
 assert.equal(exact('imperial-core',body),false);
});
test('the same ray and base are kept as the channel changes sign; reflectance does not alter the default relief',()=>{
 assert.deepEqual(optics('low'),{ray:true,amplitude:-.015,flat:false});
 assert.deepEqual(optics('inverted'),{ray:true,amplitude:.019,flat:false});
 assert.deepEqual(optics('pigment'),{ray:false,amplitude:-.015,flat:true});
 assert.equal(optics('undefined'),null);
});
test('native optics can be updated and reset without changing the orbital anchor',()=>{
 const {group,disposables,update}=buildIronBasin(T,body,new T.Vector3(...system.starPos));
 const ctrl=group.userData.ironBasin,u=group.userData.planetBody.material.uniforms;
 assert.deepEqual(group.position.toArray(),body.pos);
 assert.ok(ctrl.setMode('inverted'));assert.equal(u.uAmplitude.value,.019);assert.ok(u.uRay.value);
 assert.ok(ctrl.setMode('natural'));assert.equal(u.uAmplitude.value,-.015);assert.ok(!u.uRay.value&&!u.uFlat.value);
 update(1,new T.Vector3(0,1,0));
 assert.ok(u.uSun.value.equals(new T.Vector3(0,1,0)));
 for(const d of disposables)d.dispose();
 assert.equal(ctrl.setMode('pigment'),false);
});
test('native flyby position really changes and stays outside the exaggerated terrain shell',()=>{
 const c=new T.Vector3(...body.pos),sun=new T.Vector3(...system.starPos).sub(c);
 const {x,y,z}=basis(T,sun);
 assert.ok(Math.abs(x.dot(y))+Math.abs(y.dot(z))+Math.abs(z.dot(x))<1e-10);
 assert.ok(pose(T,c,sun,0).shipWorld.distanceTo(pose(T,c,sun,.145).shipWorld)>15);
 for(const ratio of [.49,1.51]){
  for(let i=0;i<=200;i++){
   const q=pose(T,c,sun,i/200,ratio);
   assert.ok(q.camWorld.distanceTo(c)>body.radius*1.53);
   assert.ok(q.shipWorld.distanceTo(c)>body.radius*1.27);
  }
 }
});
